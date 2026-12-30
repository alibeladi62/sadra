import { db } from '@/lib/prisma'
import { todayLatin, faDate } from '@/lib/jalali'
import { deriveDailyProgress, progressKey, type SkippedCard } from './daily'
import { SKELETON_CODE, SKELETON_WEIGHT, WBS_WEIGHT, type BlockType } from './weights'
import type { SessionUser } from '@/lib/auth'

export type Source = 'daily' | 'manual' | 'baseline'
export type FloorCell = { code: string; name: string; level: number; area: number; pct: number; from: Source | null; origin: string }
export type PhaseCell = {
  phase: string
  title: string
  weight: number
  scope: 'floor' | 'block'
  pct: number
  contribution: number
  from: Source | null
  origin: string
  floors: FloorCell[]
}
export type BlockRow = {
  code: string
  name: string
  type: BlockType
  share: number
  skeletonPct: number
  skeletonOrigin: string
  skeletonFrom: Source | null
  phases: PhaseCell[]
  total: number
}
export type Board = {
  blocks: BlockRow[]
  project: number
  scale: Record<BlockType, number>
  lastUpdate: string | null
  entries: number
  daily: { reports: number; activityCards: number; mappedCards: number; lastDate: string | null; skipped: SkippedCard[] }
}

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

/** تختهٔ پیشرفت: درصد از گزارش‌های روزانه، با اصلاحِ دستی/پایهٔ ثبت‌شده روی آن */
export async function buildBoard(): Promise<Board> {
  const [nodes, blockRows, floorRows, progressRows, daily] = await Promise.all([
    db.wbs_nodes.findMany({ where: { mode: { not: null }, level: 1 }, orderBy: { id: 'asc' } }),
    db.blocks.findMany({ where: { area: { not: null } }, orderBy: { code: 'asc' } }),
    db.floors.findMany({ orderBy: { level: 'asc' } }),
    db.wbs_task_progress.findMany(),
    deriveDailyProgress(),
  ])

  const merged = new Map<string, { pct: number; from: Source; origin: string }>()
  for (const [k, v] of daily.values) {
    merged.set(k, { pct: v.pct, from: 'daily', origin: `گزارش ${faDate(v.origin.date)} — کارت ${v.origin.cardId}` })
  }
  for (const p of progressRows) {
    const from: Source = p.source === 'daily' ? 'daily' : p.source === 'baseline' ? 'baseline' : 'manual'
    merged.set(progressKey(p.mode, p.blockCode, p.floorCode, p.leafCode), {
      pct: Number(p.progress),
      from,
      origin: p.note || (from === 'baseline' ? 'پایهٔ اعلامی مالک' : `ثبتِ ${p.updatedByName}`),
    })
  }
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
      from: null,
      origin: '',
    }))

    const phases: PhaseCell[] = nodes
      .filter((n) => n.mode === type && n.phase !== SKELETON_CODE)
      .sort((x, y) => phaseOrder(x.phase!, y.phase!))
      .map((n) => {
        const scope = n.scope === 'block' ? 'block' : 'floor'
        const read = (floorCode: string) => {
          const hit = merged.get(progressKey(type, b.code, floorCode, n.code!))
          return { pct: hit?.pct ?? 0, from: hit?.from ?? null, origin: hit?.origin ?? '' }
        }
        const list: FloorCell[] =
          scope === 'block' ? [{ code: '', name: n.title, level: 0, area: 1, ...read('') }] : cells.map((c) => ({ ...c, ...read(c.code) }))
        const denom = scope === 'block' ? 1 : floorArea || list.length
        const num = list.reduce((a, c) => a + (floorArea ? c.area * c.pct : c.pct), 0)
        const pct = denom ? num / denom : 0
        const lead = list.filter((c) => c.pct > 0).sort((x, y) => y.pct - x.pct)[0]
        const weight = Number(n.weight ?? 0)
        return {
          phase: n.phase!,
          title: n.title,
          weight,
          scope,
          pct,
          contribution: weight * scale[type] * (pct / 100),
          from: lead?.from ?? null,
          origin: lead?.origin ?? '',
          floors: list,
        }
      })

    const sk = merged.get(progressKey(type, b.code, '', `${type}:${SKELETON_CODE}`))
    const skeletonPct = sk?.pct ?? 0
    const skeleton = SKELETON_WEIGHT * (skeletonPct / 100)
    return {
      code: b.code,
      name: b.name,
      type,
      share: totalArea ? (Number(b.area) / totalArea) * 100 : 0,
      skeletonPct,
      skeletonOrigin: sk?.origin ?? '',
      skeletonFrom: sk?.from ?? null,
      phases,
      total: skeleton + phases.reduce((a, p) => a + p.contribution, 0),
    }
  })

  const shareSum = blocks.reduce((a, b) => a + b.share, 0)
  const stamps = [progressRows.reduce<string | null>((a, p) => (!a || p.updatedAt > a ? p.updatedAt : a), null), daily.lastDate].filter(
    (x): x is string => !!x,
  )
  return {
    blocks,
    project: shareSum ? blocks.reduce((a, b) => a + b.share * b.total, 0) / shareSum : 0,
    scale,
    lastUpdate: stamps.sort().reverse()[0] ?? null,
    entries: merged.size,
    daily: {
      reports: daily.reports,
      activityCards: daily.activityCards,
      mappedCards: daily.mappedCards,
      lastDate: daily.lastDate,
      skipped: daily.skipped,
    },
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

/** حذفِ اصلاحِ دستی یک سلول (یا همهٔ طبقاتِ آن فاز در بلوک) تا عددِ گزارش روزانه دوباره جلوه کند */
export async function clearProgress(input: { mode: BlockType; blockCode: string; leafCode: string; floorCode?: string }, user: SessionUser): Promise<SaveResult> {
  if (!input.blockCode || !input.leafCode) return { ok: false, error: 'بلوک و فاز مشخص نیست' }
  const where = {
    mode: input.mode,
    blockCode: input.blockCode,
    leafCode: input.leafCode,
    source: 'manual',
    ...(input.floorCode === undefined ? {} : { floorCode: input.floorCode }),
  }
  const gone = await db.wbs_task_progress.findMany({ where, select: { id: true } })
  if (gone.length === 0) return { ok: false, error: 'این سلول اصلاحِ دستی ندارد تا حذف شود' }
  await db.$transaction([
    db.wbs_task_progress.deleteMany({ where }),
    db.audit_logs.create({
      data: {
        id: `audit-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`,
        userId: user.id,
        action: 'PROGRESS_CLEAR',
        entityType: 'WbsProgress',
        entityId: gone.map((g) => g.id).join(','),
        newData: { block: input.blockCode, leaf: input.leafCode, removed: gone.length },
      },
    }),
  ])
  return { ok: true }
}
