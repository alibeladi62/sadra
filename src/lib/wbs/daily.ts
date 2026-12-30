import { db } from '@/lib/prisma'
import { faToNum } from '@/lib/jalali'
import type { BlockType } from './weights'

/**
 * منبعِ درصدِ پیشرفت، گزارش روزانه است: هر کارتِ «فعالیت» درصدِ تجمعیِ یک ریزفعالیت را
 * در یک قلمرو (بلوک + طبقه) ثبت می‌کند. این ماژول کارت‌ها با نامِ فاز/زیرفاز/تسک به گرهِ
 * وزن‌دارِ WBS نگاشت می‌کند و درصدِ فاز را از وزنِ زیرفاز × تسک بیرون می‌کشد؛ تسکِ
 * گزارش‌نشده صفر حساب می‌شود تا عددِ نهایی واقعی بماند. کارت‌های «کالا» پیشرفت نمی‌آورند.
 */

export type Origin = { date: string; cardId: string; taskCode: string; taskTitle: string }
export type Derived = { pct: number; origin: Origin }
export type SkippedCard = { date: string; cardId: string; reason: string }

export type DailyDerivation = {
  /** کلید: `mode|blockCode|floorCode|phaseCode` — همان کلیدی که تختهٔ پیشرفت می‌خواند */
  values: Map<string, Derived>
  reports: number
  activityCards: number
  mappedCards: number
  skipped: SkippedCard[]
  lastDate: string | null
}

type TaskLeaf = { code: string; title: string; weight: number; subCode: string; subTitle: string; subWeight: number }
type PhaseNode = { code: string; title: string; phase: string; type: BlockType; scope: 'floor' | 'block'; leaves: TaskLeaf[] }

export const progressKey = (mode: string, blockCode: string, floorCode: string, leafCode: string) =>
  `${mode}|${blockCode}|${floorCode}|${leafCode}`

const asText = (v: unknown): string => (typeof v === 'string' ? v : v == null ? '' : String(v))

const asNumber = (v: unknown): number | null => {
  if (v == null || v === '') return null
  const n = Number(typeof v === 'string' ? faToNum(v).replace(/[^\d.-]/g, '') : v)
  return Number.isFinite(n) ? n : null
}

const norm = (s: string) =>
  faToNum(s)
    .replace(/[‌‏]/g, ' ')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()
    .toLowerCase()

/** «۲) دیوارچینی، والپست…» → '2' و «Z14) …» → 'Z14' */
function phaseIdFromTitle(title: string): string | null {
  const m = norm(title).match(/^(\d+)\s*\)?\s/)
  if (m) return String(Number(m[1]))
  const z = title.match(/Z\s*0?(\d{1,2})/i)
  return z ? `Z${Number(z[1])}` : null
}

/** راهنمای `taskValue` مثل «fl2.s1.t1» یا «2-1-3» → اجزای کد */
function taskTriple(value: unknown): string | null {
  const raw = faToNum(asText(value)).replace(/\s/g, '')
  const m = raw.match(/(?:fl)?(\d+)\.(?:s)?(\d+)\.(?:t)?(\d+)/i) || raw.match(/^(\d+)-(\d+)-(\d+)$/)
  return m ? `${m[1]}-${m[2]}-${m[3]}` : null
}

/** ریزفعالیت را با نامِ تسک (و در ابهام، نامِ زیرفاز یا راهنمای `taskValue`) پیدا می‌کند */
function matchLeaf(phase: PhaseNode, card: Record<string, unknown>): TaskLeaf | null {
  const path = Array.isArray(card.path) ? (card.path as unknown[]).map(asText) : []
  const subName = norm(path[1] || '')
  const taskName = norm(path[2] || '')
  if (phase.leaves.length === 1) return phase.leaves[0]

  const byTask = taskName ? phase.leaves.filter((l) => norm(l.title) === taskName) : []
  if (byTask.length === 1) return byTask[0]
  if (byTask.length > 1) {
    const inSub = subName ? byTask.filter((l) => norm(l.subTitle) === subName || norm(l.subTitle).includes(subName)) : []
    if (inSub.length === 1) return inSub[0]
    return null
  }

  const triple = taskTriple(card.taskValue)
  if (triple && triple.startsWith(`${Number(phase.phase)}-`)) {
    const byCode = phase.leaves.find((l) => l.code === triple)
    if (byCode) return byCode
  }
  if (taskName) {
    const partial = phase.leaves.find((l) => norm(l.title).startsWith(taskName) || taskName.startsWith(norm(l.title)))
    if (partial) return partial
  }
  return null
}

export async function deriveDailyProgress(): Promise<DailyDerivation> {
  const [nodeRows, blockRows, reports] = await Promise.all([
    db.wbs_nodes.findMany({ where: { mode: { not: null }, level: { in: [1, 2, 3] } } }),
    db.blocks.findMany({ where: { area: { not: null } }, include: { floors: { select: { level: true } } } }),
    db.daily_reports.findMany({ orderBy: { date: 'asc' } }),
  ])

  const subs = new Map<string, { code: string; title: string; weight: number }>()
  const phases = new Map<string, PhaseNode>()
  const leafIndex = new Map<string, { phase: PhaseNode; leaf: TaskLeaf }>()
  for (const n of nodeRows) {
    if (!n.mode || !n.phase || !n.code) continue
    if (n.level === 1) {
      phases.set(`${n.mode}|${n.phase}`, {
        code: n.code,
        title: n.title,
        phase: n.phase,
        type: n.mode as BlockType,
        scope: n.scope === 'block' ? 'block' : 'floor',
        leaves: [],
      })
    } else if (n.level === 2) {
      subs.set(`${n.mode}|${n.subphase ?? n.code}`, { code: n.subphase ?? n.code, title: n.title, weight: Number(n.weight ?? 0) })
    }
  }
  for (const n of nodeRows) {
    if (n.level !== 3 || !n.mode || !n.phase || !n.code) continue
    const phase = phases.get(`${n.mode}|${n.phase}`)
    if (!phase) continue
    const sub = subs.get(`${n.mode}|${n.subphase ?? ''}`)
    phase.leaves.push({
      code: n.code,
      title: n.title,
      weight: Number(n.weight ?? 0),
      subCode: sub?.code ?? n.subphase ?? '',
      subTitle: sub?.title ?? '',
      subWeight: sub?.weight ?? 0,
    })
    const leaf = phase.leaves[phase.leaves.length - 1]
    leafIndex.set(`${n.mode}|${n.code}`, { phase, leaf })
  }

  const blockByCode = new Map(blockRows.map((b) => [b.code.toUpperCase(), b]))

  // درصدِ هر برگ — اگر دو گزارش یک برگ را پوشش دهند، تاریخِ تازه‌تر معتبر است
  const leafPct = new Map<string, Derived>()
  const direct = new Map<string, Derived>()
  const skipped: SkippedCard[] = []
  let activityCards = 0
  let mappedCards = 0

  for (const report of reports) {
    const cards = Array.isArray(report.cards) ? (report.cards as Record<string, unknown>[]) : []
    for (const card of cards) {
      const kind = norm(asText(card.kind))
      if (kind !== 'activity' && kind !== 'فعالیت') continue
      activityCards += 1
      const cardId = asText(card.id) || '—'

      const pct = asNumber(card.pct)
      if (pct == null) {
        skipped.push({ date: report.date, cardId, reason: 'کارتِ فعالیت بدون درصد' })
        continue
      }

      const scope = (card.scope && typeof card.scope === 'object' ? card.scope : {}) as Record<string, unknown>
      const blockCode = asText(scope.blockCode || card.block || card.blockCode).trim().toUpperCase()
      const block = blockByCode.get(blockCode)
      if (!block) {
        skipped.push({ date: report.date, cardId, reason: 'بلوکِ کارت در فهرست بلوک‌های وزن‌دار نیست' })
        continue
      }
      const type: BlockType = block.code.startsWith('Z') ? 'z' : 'main'
      const rawFloor = asText(scope.floorCode ?? scope.floor ?? card.floorCode ?? '').trim()
      const floorCode = rawFloor ? String(Number(faToNum(rawFloor))) : ''
      const mode = `${asText(scope.mode || card.scopeMode)} ${asText(card.scopeLabel)}`.toLowerCase()
      const across = /across|all.?blocks|پیوسته/.test(mode)
      const whole = /whole|block_level|کل بلوک|پای بلوک/.test(mode)

      const path = Array.isArray(card.path) ? (card.path as unknown[]).map(asText) : []
      const head = path[0] || asText(card.taskPhase)
      let phase = head ? phases.get(`${type}|${phaseIdFromTitle(head) ?? ''}`) : undefined
      if (!phase && head) {
        const target = norm(head)
        for (const p of phases.values()) {
          if (p.type !== type) continue
          if (norm(p.title) === target || target.includes(norm(p.title))) {
            phase = p
            break
          }
        }
      }
      if (!phase) {
        skipped.push({ date: report.date, cardId, reason: 'فازِ کارت به WBS نگاشت نشد' })
        continue
      }

      // دامنهٔ اعمال کارت: بلوک‌ها (یکی، همه، یا یک طبقه در همه) و طبقاتِ آن بلوک‌ها
      const scopeBlocks = across ? blockRows.filter((b) => b.code.startsWith('Z') === (type === 'z')) : [block]
      const targets: { blockCode: string; floorCode: string }[] = []
      let dropReason = ''
      for (const b of scopeBlocks) {
        const levels = b.floors.map((f) => String(f.level))
        if (phase.scope === 'block') targets.push({ blockCode: b.code, floorCode: '' })
        else if (whole && !floorCode) for (const lv of levels) targets.push({ blockCode: b.code, floorCode: lv })
        else if (!floorCode) dropReason = 'قلمروِ طبقاتی بدون شمارهٔ طبقه'
        else if (levels.includes(floorCode)) targets.push({ blockCode: b.code, floorCode })
        else if (!across) dropReason = `طبقهٔ ${floorCode} در بلوک ${b.code} ثبت نشده`
      }
      if (targets.length === 0) {
        skipped.push({ date: report.date, cardId, reason: dropReason || 'قلمروِ کارت با ساختار بلوک نمی‌خواند' })
        continue
      }

      if (phase.leaves.length === 0) {
        // فازِ بی‌ریزفعالیت (اسکلت S0): همان درصد، مستقیم در سطح بلوک
        for (const t of targets) {
          const k = progressKey(type, t.blockCode, t.floorCode, phase.code)
          const prev = direct.get(k)
          if (!prev || report.date >= prev.origin.date) {
            direct.set(k, {
              pct: Math.max(0, Math.min(100, pct)),
              origin: { date: report.date, cardId, taskCode: phase.code, taskTitle: phase.title },
            })
          }
        }
        mappedCards += 1
        continue
      }

      const leaf = matchLeaf(phase, card)
      if (!leaf) {
        skipped.push({ date: report.date, cardId, reason: `ریزفعالیت در فازِ ${phase.phase} پیدا نشد` })
        continue
      }
      for (const t of targets) {
        const k = progressKey(type, t.blockCode, t.floorCode, leaf.code)
        const prev = leafPct.get(k)
        if (!prev || report.date >= prev.origin.date) {
          leafPct.set(k, {
            pct: Math.max(0, Math.min(100, pct)),
            origin: { date: report.date, cardId, taskCode: leaf.code, taskTitle: leaf.title },
          })
        }
      }
      mappedCards += 1
    }
  }

  // تسک → فاز با وزنِ (زیرفاز × تسک)؛ تسکِ گزارش‌نشده صفر می‌ماند
  const weightOf = (l: TaskLeaf) => (l.subWeight * l.weight) / 10000
  const values = new Map<string, Derived>(direct)

  const agg = new Map<string, { sum: number; best: Origin }>()
  for (const [k, d] of leafPct) {
    const [type, blockCode, floorCode, leafCode] = k.split('|')
    const hit = leafIndex.get(`${type}|${leafCode}`)
    if (!hit) continue
    const bk = `${type}|${blockCode}|${floorCode}|${hit.phase.code}`
    const cur = agg.get(bk) ?? { sum: 0, best: d.origin }
    cur.sum += weightOf(hit.leaf) * d.pct
    agg.set(bk, cur)
  }

  const totalWeightOf = new Map<string, number>()
  for (const p of phases.values()) {
    const sum = p.leaves.reduce((a, l) => a + weightOf(l), 0)
    totalWeightOf.set(`${p.type}|${p.code}`, sum || 1)
  }
  for (const [bk, cur] of agg) {
    const [type, blockCode, floorCode, phaseCode] = bk.split('|')
    const total = totalWeightOf.get(`${type}|${phaseCode}`) ?? 1
    values.set(progressKey(type, blockCode, floorCode, phaseCode), { pct: cur.sum / total, origin: cur.best })
  }

  return {
    values,
    reports: reports.length,
    activityCards,
    mappedCards,
    skipped,
    lastDate: reports.length ? reports[reports.length - 1].date : null,
  }
}
