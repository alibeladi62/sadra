import { db } from '@/lib/prisma'
import { todayLatin } from '@/lib/jalali'
import { SKELETON_CODE, SKELETON_WEIGHT, WBS_WEIGHT, type BlockType } from './weights'
import type { SessionUser } from '@/lib/auth'

export type FloorCell = { code: string; name: string; level: number; area: number; pct: number }
export type PhaseCell = {
  phase: string
  title: string
  weight: number
  scope: 'floor' | 'block'
  pct: number
  contribution: number
  floors: FloorCell[]
}
export type BlockRow = {
  code: string
  name: string
  type: BlockType
  share: number
  skeletonPct: number
  phases: PhaseCell[]
  total: number
}
export type Board = {
  blocks: BlockRow[]
  project: number
  scale: Record<BlockType, number>
  lastUpdate: string | null
  entries: number
}

const key = (mode: string, blockCode: string, floorCode: string, leafCode: string) =>
  `${mode}|${blockCode}|${floorCode}|${leafCode}`

/** شناسهٔ فازها رشته است (`1…20` و `Z14`)؛ مرتب‌سازیِ لغوی ۱۰ را قبل از ۲ می‌اندازد */
const phaseOrder = (a: string, b: string) => {
  const na = Number(a)
  const nb = Number(b)
  const aNum = Number.isFinite(na)
  const bNum = Number.isFinite(nb)
  if (aNum && bNum) return na - nb
  if (aNum !== bNum) return aNum ? -1 : 1
  return a.localeCompare(b)
}

/** تختهٔ پیشرفت: وزن‌های بازمقیاس‌شده + درصدِ ثبت‌شده، بلوک‌به‌بلوک و پروژه */
export async function buildBoard(): Promise<Board> {
  const [nodes, blockRows, floorRows, progressRows] = await Promise.all([
    db.wbs_nodes.findMany({ where: { mode: { not: null }, level: 1 }, orderBy: { id: 'asc' } }),
    db.blocks.findMany({ where: { area: { not: null } }, orderBy: { code: 'asc' } }),
    db.floors.findMany({ orderBy: { level: 'asc' } }),
    db.wbs_task_progress.findMany(),
  ])

  const entries = new Map(progressRows.map((p) => [key(p.mode, p.blockCode, p.floorCode, p.leafCode), Number(p.progress)]))
  const totalArea = blockRows.reduce((a, b) => a + Number(b.area), 0)

  const scale = { main: 0, z: 0 } as Record<BlockType, number>
  for (const type of ['main', 'z'] as BlockType[]) {
    const sum = nodes
      .filter((n) => n.mode === type && n.phase !== SKELETON_CODE)
      .reduce((a, n) => a + Number(n.weight ?? 0), 0)
    scale[type] = sum === 0 ? 0 : WBS_WEIGHT / sum
  }

  const blocks: BlockRow[] = blockRows.map((b) => {
    const type: BlockType = b.code.startsWith('Z') ? 'z' : 'main'
    const floors = floorRows.filter((f) => f.blockId === b.id)
    const floorArea = floors.reduce((a, f) => a + Number(f.area ?? 0), 0)
    const cells: FloorCell[] = floors.map((f) => ({
      code: String(f.level),
      name: f.name,
      level: f.level,
      area: Number(f.area ?? 0),
      pct: 0,
    }))

    const phases: PhaseCell[] = nodes
      .filter((n) => n.mode === type && n.phase !== SKELETON_CODE)
      .sort((x, y) => phaseOrder(x.phase!, y.phase!))
      .map((n) => {
        const scope = n.scope === 'block' ? 'block' : 'floor'
        const list =
          scope === 'block'
            ? [{ code: '', name: n.title, level: 0, area: 1, pct: entries.get(key(type, b.code, '', n.code!)) ?? 0 }]
            : cells.map((c) => ({ ...c, pct: entries.get(key(type, b.code, c.code, n.code!)) ?? 0 }))
        const denom = scope === 'block' ? 1 : floorArea || list.length
        const num = list.reduce((a, c) => a + (floorArea ? c.area * c.pct : c.pct), 0)
        const pct = denom ? num / denom : 0
        const weight = Number(n.weight ?? 0)
        return {
          phase: n.phase!,
          title: n.title,
          weight,
          scope,
          pct,
          contribution: weight * scale[type] * (pct / 100),
          floors: list,
        }
      })

    const skeletonPct = entries.get(key(type, b.code, '', `${type}:${SKELETON_CODE}`)) ?? 0
    const skeleton = SKELETON_WEIGHT * (skeletonPct / 100)
    return {
      code: b.code,
      name: b.name,
      type,
      share: totalArea ? (Number(b.area) / totalArea) * 100 : 0,
      skeletonPct,
      phases,
      total: skeleton + phases.reduce((a, p) => a + p.contribution, 0),
    }
  })

  const shareSum = blocks.reduce((a, b) => a + b.share, 0)
  return {
    blocks,
    project: shareSum ? blocks.reduce((a, b) => a + b.share * b.total, 0) / shareSum : 0,
    scale,
    lastUpdate: progressRows.reduce<string | null>((a, p) => (!a || p.updatedAt > a ? p.updatedAt : a), null),
    entries: progressRows.length,
  }
}

export type SaveInput = {
  mode: BlockType
  blockCode: string
  floorCode: string
  leafCode: string
  pct: number
  note?: string
}

export type SaveResult = { ok: true } | { ok: false; error: string }

/** ثبتِ یک درصد — تنها مسیرِ نوشتن؛ کلیدش همان کلید جدول زمان‌بندی است */
export async function saveProgress(input: SaveInput, user: SessionUser): Promise<SaveResult> {
  const pct = Number(input.pct)
  if (!Number.isFinite(pct) || pct < 0 || pct > 100) return { ok: false, error: 'درصد باید بین ۰ تا ۱۰۰ باشد' }
  if (!input.blockCode || !input.leafCode) return { ok: false, error: 'بلوک و فاز مشخص نیست' }

  const node = await db.wbs_nodes.findFirst({
    where: { mode: input.mode, code: input.leafCode },
    select: { id: true, title: true },
  })
  if (!node) return { ok: false, error: 'گرهٔ کاری پیدا نشد' }

  const id = `wbp-${input.mode}-${input.blockCode}-${input.floorCode || 'all'}-${input.leafCode}`
  await db.$transaction([
    db.wbs_task_progress.upsert({
      where: { mode_blockCode_floorCode_leafCode: { mode: input.mode, blockCode: input.blockCode, floorCode: input.floorCode, leafCode: input.leafCode } },
      create: {
        id,
        mode: input.mode,
        blockCode: input.blockCode,
        floorCode: input.floorCode,
        leafCode: input.leafCode,
        progress: pct,
        note: input.note ?? '',
        updatedById: user.id,
        updatedByName: `${user.firstName} ${user.lastName}`,
        updatedAt: todayLatin(),
      },
      update: { progress: pct, note: input.note ?? '', updatedById: user.id, updatedByName: `${user.firstName} ${user.lastName}`, updatedAt: todayLatin() },
    }),
    db.audit_logs.create({
      data: {
        id: `audit-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`,
        userId: user.id,
        action: 'PROGRESS_SET',
        entityType: 'WbsProgress',
        entityId: id,
        newData: { block: input.blockCode, floor: input.floorCode || '—', leaf: input.leafCode, pct },
      },
    }),
  ])
  return { ok: true }
}
