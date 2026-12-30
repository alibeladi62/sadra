import { db } from '@/lib/prisma'
import { toFa } from '@/lib/jalali'

/**
 * انجمادِ دامنهٔ فعالیت روی ردیفِ مدرک.
 *
 * در کارتابلِ اصلی، مدرک (پرمیت، درخواست کالا، گزارش روزانه…) وقتی ساخته می‌شود دیگر
 * به WBS وصل نیست: هشت ستون `taskCode/taskKind/taskName/taskPhase/taskPhaseId/taskSub/
 * scopeLabel/scopeMode` در همان لحظهٔ ثبت کپی می‌شوند. شواهدِ مستقیم از
 * `permit_requests` خوانده شده (PRM-1405-A1-0002 → taskCode 3-1-1، taskPhase
 * «3) تأسیسات مکانیکی»، scopeLabel «بلوک A1 — طبقه ۳»).
 *
 * رابط کاربری فقط شناسهٔ گره و انتخاب‌ها را می‌فرستد؛ مقدارِ این ستون‌ها همین‌جا
 * از دیتابیس ساخته می‌شود تا متنِ جعلی وارد مدرک نشود.
 */

export type FrozenScope = {
  taskCode: string
  taskKind: string
  taskName: string
  taskPhase: string
  taskPhaseId: string
  taskSub: string | null
  scopeLabel: string
  scopeMode: 'floor' | 'block'
  blockCode: string
  floorCode: string
  stateKey: string
  wbsNodeId: string | null
}

export type TreeNode = { value: string; label: string; children?: TreeNode[] }

const phaseLabel = (n: { phase?: string | null; title: string }) =>
  n.phase && /^\d+$/.test(String(n.phase)) ? `${n.phase}) ${n.title}` : `فاز ${toFa(String(n.phase ?? ''))} — ${n.title}`

/** درختِ انتخابِ فعالیت: فاز ← زیرفاز ← تسک، فقط گره‌های وزن‌دارِ همان پروژه */
export async function wbsTree(projectId?: string): Promise<TreeNode[]> {
  const where = projectId ? { projectId } : {}
  const nodes = await db.wbs_nodes.findMany({ where: { ...where, weight: { not: null } }, orderBy: { code: 'asc' } })
  const byId = new Map(nodes.map((n) => [n.id, n]))
  const roots = nodes.filter((n) => n.level === 1)
  return roots.map((r) => ({
    value: r.id,
    label: phaseLabel(r),
    children: nodes
      .filter((s) => s.parentId === r.id)
      .sort((a, b) => a.code.localeCompare(b.code))
      .map((s) => ({
        value: s.id,
        label: s.title,
        children: nodes
          .filter((l) => l.parentId === s.id)
          .sort((a, b) => a.code.localeCompare(b.code))
          .map((l) => ({ value: l.id, label: l.title })),
      })),
  }))
}

/** کدِ تسک همان انتهای کدِ گره است، بی‌پیشوندِ نوعِ بلوک (main:3-1-1 → 3-1-1) */
const leafCode = (code: string) => (code.includes(':') ? code.slice(code.indexOf(':') + 1) : code)

/**
 * هشت ستونِ منجمد + کلیدِ وضعیت، از روی گرهٔ انتخاب‌شده.
 * nodeId می‌تواند گرهٔ سطح ۲ (زیرفاز) هم باشد؛ در این صورت تسکی وجود ندارد.
 */
export async function freezeScope(input: {
  nodeId: string
  blockCode: string
  floorCode?: string | null
  scopeMode?: 'floor' | 'block'
}): Promise<FrozenScope | null> {
  const node = await db.wbs_nodes.findUnique({ where: { id: input.nodeId } })
  if (!node) return null
  const parent = node.parentId ? await db.wbs_nodes.findUnique({ where: { id: node.parentId } }) : null
  const root = parent?.parentId ? await db.wbs_nodes.findUnique({ where: { id: parent.parentId } }) : parent
  const sub = node.level === 3 ? parent : node.level === 2 ? node : null
  const phase = node.level === 1 ? node : root

  const floor = input.floorCode ?? ''
  const mode: 'floor' | 'block' = input.scopeMode ?? (node.scope === 'block' ? 'block' : floor ? 'floor' : 'block')
  const kind = input.blockCode === 'SITE' ? 'land' : node.scope === 'floor' ? 'fl' : 'nf'
  const scopeLabel =
    input.blockCode === 'SITE'
      ? 'محوطه‌سازی'
      : mode === 'floor' && floor
        ? `بلوک ${input.blockCode} — ${floorLabel(floor)}`
        : `بلوک ${input.blockCode}`

  return {
    taskCode: phase?.phase === '0' || leafCode(node.code) === 'S0' ? 'skeleton' : leafCode(node.code),
    taskKind: kind,
    taskName: node.title,
    taskPhase: phase ? phaseLabel(phase) : node.title,
    taskPhaseId: phase ? (phase.phase ?? leafCode(phase.code)) : leafCode(node.code),
    taskSub: sub ? sub.title : null,
    scopeLabel,
    scopeMode: mode,
    blockCode: input.blockCode,
    floorCode: mode === 'floor' ? floor : '',
    stateKey: mode,
    wbsNodeId: node.id,
  }
}

/** «طبقه ۵»، «زیرزمین ۱» و… — همان قالبِ scopeLabelِ کارتابل اصلی */
function floorLabel(level: string | number): string {
  const n = Number(level)
  if (!Number.isFinite(n)) return String(level)
  return n < 0 ? `زیرزمین ${toFa(Math.abs(n))}` : `طبقه ${toFa(n)}`
}

/** نامِ طبقاتِ یک بلوک برای انتخاب‌گر */
export async function blockFloors(blockCode: string): Promise<{ level: number; name: string }[]> {
  const block = await db.blocks.findUnique({ where: { code: blockCode }, include: { floors: { orderBy: { level: 'asc' } } } })
  if (!block) return []
  return block.floors.map((f) => ({ level: f.level, name: f.name || floorLabel(f.level) }))
}

/** همهٔ طبقات، گروه‌شده بر اساس کدِ بلوک (یک کوئری برای انتخاب‌گر) */
export async function floorsByBlock(): Promise<Record<string, { level: number; name: string }[]>> {
  const rows = await db.floors.findMany({ include: { blocks: { select: { code: true } } }, orderBy: [{ blockId: 'asc' }, { level: 'asc' }] })
  const out: Record<string, { level: number; name: string }[]> = {}
  for (const f of rows) {
    const code = f.blocks.code
    ;(out[code] ??= []).push({ level: f.level, name: f.name || floorLabel(f.level) })
  }
  return out
}

export const blockList = () => db.blocks.findMany({ select: { code: true, name: true, zone: true }, orderBy: { code: 'asc' } })
