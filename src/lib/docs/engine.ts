import { Prisma } from '@prisma/client'
import { db } from '@/lib/prisma'
import { can, type SessionUser } from '@/lib/auth'
import { clockNow, jalaliLatin } from '@/lib/jalali'
import { DOCS, type DocKey } from './registry'
import { codeFields, isUniqueViolation } from './numbering'
import { FLOWS, renderEvent, stageFa, stepsAt, type Flow, type Row, type Step } from './transitions'
import { auditId, cardCount, closeCards, findMyCard, newId, openCards, type CardContext } from './taskcard'

/**
 * موتور مشترک مدارک: ثبتِ مدرک و اقدام روی کارت.
 *
 * ترتیبِ کار در هر اقدام همان چیزی است که از ردیف‌های `taskbox`، `task_actions` و
 * `events`ِ دیتابیسِ بازیابی‌شده خوانده شد: نگهبانِ مجوز و مالکیت → بستنِ کارتِ
 * اقدام‌کننده → نوشتنِ مرحلهٔ جدید و JSON تصمیم → رویدادِ فارسی → کارتِ مرحلهٔ بعد →
 * `audit_logs`. تا وقتی کارتِ خواهرِ همان مرحله باز است (بررسی موازیِ نامه، رأی ناظرین
 * تحویل) مدرک در همان مرحله می‌ماند.
 */

export type Decision = 'approve' | 'reject'

export type Result<T = Row> = { ok: true; data: T } | { ok: false; error: string }

type Delegate = {
  findUnique(args: { where: { id: string } }): Promise<Row | null>
  create(args: { data: Row }): Promise<Row>
  update(args: { where: { id: string }; data: Row }): Promise<Row>
}

const at = (table: string) => (db as unknown as Record<string, Delegate>)[table]

const OPEN: Prisma.taskboxWhereInput['status'] = { in: ['PENDING', 'IN_PROGRESS', 'CHANGES_REQUESTED', 'REDIRECTED'] }

/** جدول‌هایی که ستونِ سازنده ندارند و `createdById` نمی‌گیرند */
const NO_AUTHOR: DocKey[] = ['goods-exit']

export const fullName = (u: SessionUser) => `${u.firstName} ${u.lastName}`.trim() || u.username

const fail = <T = never>(error: string): Result<T> => ({ ok: false, error })

/** قالبِ رویداد و JSON تصمیم، عیناً همان کلیدهایی که در `events`ِ بازیابی‌شده دیده شد */
function stamp(by: string, text: string, extra: Row = {}): Row {
  return { at: jalaliLatin().replace(/-/g, '/'), time: clockNow(), by, text, ...extra }
}

/** ناحیه و رشتهٔ فنیِ مدرک از خودِ ردیف، و ناحیه از بلوک اگر ردیف آن را نداشت */
async function cardContext(flow: Flow, row: Row, creatorId: string | null): Promise<CardContext> {
  const ctx: CardContext = { creatorId }
  const code = typeof row.blockCode === 'string' ? row.blockCode : ''
  if (typeof row.zone === 'string') ctx.zone = row.zone
  if (typeof row.discipline === 'string') ctx.discipline = row.discipline
  if (!ctx.zone && code) {
    const block = await db.blocks.findUnique({ where: { code }, select: { zone: true } })
    if (block) ctx.zone = block.zone
  }
  return ctx
}

function flowGuard(flow: Flow): string | null {
  if (flow.none) return null
  if (!flow.steps.length) return `جریانِ «${flow.titleFa}» هنوز تعریف نشده است`
  if (!flow.steps.some((s) => s.value === flow.entry)) return `مرحلهٔ ورودِ «${flow.titleFa}» در جدولِ جریان نیست`
  return null
}

/**
 * ثبتِ مدرک: شمارهٔ جدید، مرحلهٔ ورود، رویدادِ اول و کارت‌های اولین مرحله.
 * `data` را فرمِ همان مدرک می‌سازد؛ موتور فقط ستون‌های مشترک را اضافه می‌کند.
 */
export async function createDoc(
  input: { doc: DocKey; data: Row; eventText?: string; eventTexts?: string[] },
  user: SessionUser,
): Promise<Result<Row>> {
  const spec = DOCS[input.doc]
  const flow = FLOWS[input.doc]
  const bad = flowGuard(flow)
  if (bad) return fail(bad)
  if (!can(user, flow.createPerm)) return fail(`شما مجوز ثبت «${flow.titleFa}» را ندارید`)

  const data: Row = { ...input.data }
  if (!flow.none) data[flow.stageField] = flow.entry
  if (!NO_AUTHOR.includes(input.doc)) {
    data.createdById = data.createdById ?? user.id
    data.createdByName = data.createdByName ?? fullName(user)
  }
  const entryEvents = (input.eventTexts ?? flow.entryEvent ?? [`${flow.titleFa} ثبت و جریانِ کار آغاز شد`]).map((t) => stamp(fullName(user), renderEvent(t, data), { state: flow.entry }))
  data.events = input.eventText ? [stamp(fullName(user), input.eventText, { state: flow.entry })] : entryEvents

  let row: Row
  const numbered = await codeFields(spec, data)
  // نامه در کارتابلِ اصلی شناسه‌اش همان شماره‌اش است (LTR-1405-0001)؛ بقیهٔ مدارک شناسهٔ cuid‌شکل دارند
  if (!data.id) data.id = spec.table === 'letters' ? String(numbered.code) : newId()
  try {
    row = await at(spec.table).create({ data: { ...numbered, ...data } })
  } catch (e) {
    if (isUniqueViolation(e)) return fail('شمارهٔ مدرک تکراری شد؛ دوباره تلاش کنید')
    throw e
  }

  if (!flow.none) await openStageCards(flow, row, flow.entry, user.id, input.eventText)

  await db.audit_logs.create({
    data: { id: auditId(), userId: user.id, action: 'DOC_CREATE', entityType: spec.table, entityId: String(row.id), newData: { code: (row.code as string) ?? null, stage: flow.entry, domain: flow.domain } },
  })
  return { ok: true, data: row }
}

export type TransitionInput = {
  doc: DocKey
  id: string
  /** کلیدِ کارت، برای مرحله‌هایی که چند کارتِ موازی دارند */
  card?: string
  decision: Decision
  note?: string
  /** فیلدهای همین مرحله (شمارهٔ ارجاع، تاریخ ارسال، نواقص…) که در متنِ رویداد می‌نشینند */
  extra?: Row
}

export async function applyTransition(input: TransitionInput, user: SessionUser): Promise<Result<{ stage: string; cards: number }>> {
  const spec = DOCS[input.doc]
  const flow = FLOWS[input.doc]
  const bad = flowGuard(flow)
  if (bad) return fail(bad)
  if (flow.none) return fail(`«${flow.titleFa}» جریانِ تایید ندارد و یک‌جا ثبت می‌شود`)

  const row = await at(spec.table).findUnique({ where: { id: input.id } })
  if (!row) return fail('مدرک پیدا نشد')

  const current = String(row[flow.stageField] ?? '')
  const step = pickStep(flow, current, input.card)
  if (!step) return fail(`برای مرحلهٔ «${stageFa(flow, current)}» باید مشخص شود کدام کارت اقدام می‌شود`)
  if (step.notify) return fail(`«${step.fa}» کارتِ اطلاع است و اقدامی روی آن ثبت نمی‌شود`)

  const approve = input.decision === 'approve'
  const target = approve ? step.next ?? flow.final : step.back
  if (!target) return fail(approve ? `«${step.fa}» مقصدِ پس از تایید ندارد` : `«${step.fa}» قابل رد نیست`)

  // نگهبانِ مالکیت: کارتِ بازِ همین مرحله در کارتابلِ کاربر، یا نقشِ همان مرحله
  const card = step.card ? await findMyCard(flow, String(row.id), step.card, user.id) : null
  if (!card && !(step.perm && can(user, step.perm))) return fail('این مرحله به کارتابلِ شما واگذار نشده است')

  const actor = fullName(user)
  const extra = input.extra ?? {}
  const tpl = approve ? step.event : step.backEvent ?? step.event
  const text = tpl ? renderEvent(tpl, row, { ...extra, note: input.note ?? '' }) : approve ? `اقدام در مرحلهٔ «${step.fa}» ثبت شد` : `بازگشت از مرحلهٔ «${step.fa}»`

  // ورودی‌های همان مرحله که ستونِ خودش را در جدول دارد، نوشته می‌شود (refNo، sentAt، defects…)
  const writable = new Set(Object.keys(row))
  const update: Row = {}
  for (const [k, v] of Object.entries(extra)) if (writable.has(k) && !(k in update)) update[k] = v

  update.events = [...asEvents(row.events), stamp(actor, text, approve ? {} : { rejected: true })]
  if (step.decision) update[step.decision] = stamp(actor, '', { state: approve ? 'APPROVED' : 'REJECTED', note: input.note ?? '' })
  if (spec.table === 'letters' && target === 'ARCHIVED') update.circulatedBy = actor

  if (approve) {
    // کارتِ خودِ اقدام‌کننده بسته می‌شود؛ اگر کارتِ خواهری باز باشد (رأی ناظرین، بررسی موازیِ نامه) مدرک در همان مرحله می‌ماند.
    // اگر اقدام‌کننده کارتِ شخصیِ این مرحله را نداشت و فقط با مجوز اقدام کرد، همهٔ گیرندگانِ همان کارت بسته می‌شود.
    await closeCards({ flow, rowId: String(row.id), card: step.card, actorId: user.id, action: 'APPROVE', status: 'APPROVED', note: input.note, everyone: !card })
    const siblings = step.card ? await openSiblings(flow, String(row.id), step) : 0
    if (siblings > 0) {
      const saved = await at(spec.table).update({ where: { id: String(row.id) }, data: update })
      await audit(user, spec.table, current, saved, step, input, text, current)
      return { ok: true, data: { stage: current, cards: siblings } }
    }
  } else {
    // رد یعنی مرحله تمام شده: کارت‌های همهٔ گیرندگانِ این مرحله بسته می‌شود
    await closeCards({ flow, rowId: String(row.id), card: step.card, actorId: user.id, action: 'REJECT', status: 'REJECTED', note: input.note, everyone: true })
  }

  update[flow.stageField] = target
  const saved = await at(spec.table).update({ where: { id: String(row.id) }, data: update })

  const cards = await openStageCards(flow, saved, target, user.id, input.note, approve ? 'APPROVE' : 'REDIRECT')
  // کارت‌های مرحله‌هایِ پیش که هنوز باز مانده‌اند (مثلاً دورِ برگشت) بسته می‌شود
  const keep = stepsAt(flow, target).map((s) => s.card).filter(Boolean) as string[]
  if (keep.length) await closeCards({ flow, rowId: String(saved.id), actorId: user.id, action: 'REDIRECT', status: 'REDIRECTED', notCards: keep, everyone: true })

  await audit(user, spec.table, current, saved, step, input, text, target)
  return { ok: true, data: { stage: target, cards } }
}

async function audit(
  user: SessionUser,
  table: string,
  from: string,
  after: Row,
  step: Step,
  input: TransitionInput,
  text: string,
  to: string,
) {
  await db.audit_logs.create({
    data: {
      id: auditId(),
      userId: user.id,
      action: 'DOC_TRANSITION',
      entityType: table,
      entityId: String(after.id),
      oldData: { stage: from, card: step.card ?? null },
      newData: { stage: to, card: step.card ?? null, decision: input.decision, note: input.note ?? '', text },
    },
  })
}

/** مرحله‌های موازیِ یک مقدارِ مرحله: با کلیدِ کارت انتخاب می‌شوند */
function pickStep(flow: Flow, value: string, card?: string): Step | undefined {
  const here = stepsAt(flow, value).filter((s) => !s.notify)
  if (card) return here.find((s) => s.card === card)
  if (here.length === 1) return here[0]
  if (here.length > 1) return undefined
  return here[0] ?? flow.steps.find((s) => s.value === value)
}

/** کارت‌های بازِ خواهر در همان مرحله، بی‌شمولِ کارتِ اقدام‌شده */
async function openSiblings(flow: Flow, rowId: string, step: Step): Promise<number> {
  const keys = stepsAt(flow, step.value).map((s) => s.card).filter(Boolean) as string[]
  if (keys.length < 2) return 0
  return db.taskbox.count({ where: { domain: flow.domain, entityId: rowId, stage: { in: keys }, status: OPEN } })
}

async function openStageCards(flow: Flow, row: Row, stage: string, actorId: string, note?: string, action?: 'APPROVE' | 'REDIRECT' | 'CREATE'): Promise<number> {
  const ctx = await cardContext(flow, row, (row.createdById as string | undefined) ?? null)
  let n = 0
  for (const s of stepsAt(flow, stage)) {
    const ids = await openCards({ flow, row, step: s, fromUserId: actorId, ctx, note: s.notify ? undefined : note })
    n += ids.length
  }
  return n
}

/** پس‌گرفتن/انصراف: مرحله به حالتِ لغو می‌رود و همهٔ کارت‌های باز بسته می‌شوند */
export async function withdrawDoc(input: { doc: DocKey; id: string; stage: string; note?: string }, user: SessionUser): Promise<Result> {
  const spec = DOCS[input.doc]
  const flow = FLOWS[input.doc]
  if (!can(user, flow.createPerm)) return fail('شما مجوز پس‌گرفتن این مدرک را ندارید')
  const row = await at(spec.table).findUnique({ where: { id: input.id } })
  if (!row) return fail('مدرک پیدا نشد')
  const before = String(row[flow.stageField] ?? '')
  const text = `${flow.titleFa} پس گرفته شد (از «${stageFa(flow, before)}»)${input.note ? ` — ${input.note}` : ''}`
  const update: Row = { [flow.stageField]: input.stage, events: [...asEvents(row.events), stamp(fullName(user), text, { state: input.stage })] }
  const saved = await at(spec.table).update({ where: { id: String(row.id) }, data: update })
  const closed = await closeCards({ flow, rowId: String(row.id), actorId: user.id, action: 'ARCHIVE', status: 'ARCHIVED', note: input.note, everyone: true })
  await db.audit_logs.create({
    data: { id: auditId(), userId: user.id, action: 'DOC_WITHDRAW', entityType: spec.table, entityId: String(row.id), oldData: { stage: before }, newData: { stage: input.stage, closed, text } },
  })
  return { ok: true, data: saved }
}

/** خطِ زمانِ نمایشی: رویدادهای یک مدرک، جدیدترین در ابتدا */
export function eventList(row: Row): Row[] {
  return asEvents(row.events).slice().reverse()
}

export const docCards = (doc: DocKey, rowId: string) => cardCount(FLOWS[doc], rowId)

function asEvents(v: unknown): Row[] {
  return Array.isArray(v) ? (v as Row[]) : []
}
