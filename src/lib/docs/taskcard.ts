import { db } from '@/lib/prisma'
import type { TaskActionType, TaskPriority, TaskStatus } from '@prisma/client'
import { str, type Flow, type Row, type Step } from './transitions'

/**
 * ساخت و بستنِ کارت‌های `taskbox`.
 *
 * شاهدِ زنده: ۹۲ کارتِ بازیابی‌شده. قاعدهٔ `dedupeKey` همان‌جا روشن است —
 * `domain:شناسه‌مدرک:کلیدمرحله:دور` — و قیدِ یکتاییِ `(dedupeKey, toUserId)`
 * اجازه می‌دهد یک مرحله برای چند نفر همزمان کارت باز کند (نامهٔ وارده برای سه
 * سرپرست، رأی چهار ناظر) بی‌آنکه دورِ دوبارهٔ همان مرحله با دورِ اول برخورد کند.
 */

const C = '0123456789abcdefghijklmnopqrstuvwxyz'

/** شناسهٔ هم‌شکلِ cuid ردیف‌های اصلی (بیست‌وپنج نویگی) */
export function newId(): string {
  let tail = ''
  for (let i = 0; i < 13; i += 1) tail += C[Math.floor(Math.random() * C.length)]
  return `c${Date.now().toString(36).padStart(8, '0')}000${tail}`
}

export const auditId = () => `audit-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`

type Recipient = { id: string; name: string; roleCode: string; zone: string | null; discipline: string | null }

export type CardContext = {
  /** سازندهٔ مدرک — گیرندهٔ کارت‌های `creator` */
  creatorId?: string | null
  /** ناحیهٔ بلوکِ مدرک، برای محدودکردن سرپرستان */
  zone?: string | null
  /** رشتهٔ فنی پرمیت */
  discipline?: string | null
}

/** دارندگانِ نقشِ مرحله، با همان قاعدهٔ کارت‌های اصلی */
async function resolveRecipients(step: Step, ctx: CardContext): Promise<Recipient[]> {
  const pick = { id: true, firstName: true, lastName: true, zone: true, discipline: true, roles: { select: { code: true } } } as const
  if (step.fanout === 'creator' && ctx.creatorId) {
    const u = await db.users.findUnique({ where: { id: ctx.creatorId }, select: { ...pick, isActive: true } })
    if (u?.isActive) return [{ id: u.id, name: `${u.firstName} ${u.lastName}`, roleCode: u.roles.code, zone: u.zone, discipline: u.discipline }]
  }
  if (!step.role) return []
  const rows = await db.users.findMany({
    where: { roles: { code: step.role }, isActive: true },
    select: pick,
    orderBy: { id: 'asc' },
  })
  let list: Recipient[] = rows.map((u) => ({ id: u.id, name: `${u.firstName} ${u.lastName}`, roleCode: u.roles.code, zone: u.zone, discipline: u.discipline }))
  if (step.fanout === 'discipline' && ctx.discipline) {
    const picked = list.filter((u) => u.discipline === ctx.discipline)
    if (picked.length) return picked
  }
  if (step.fanout === 'zone' && ctx.zone) {
    const picked = list.filter((u) => u.zone === ctx.zone)
    if (picked.length) return picked
  }
  return list
}

const roundOf = async (base: string) => {
  const seen = await db.taskbox.findMany({ where: { dedupeKey: { startsWith: `${base}:` } }, select: { dedupeKey: true } })
  const rounds = seen.map((s) => Number(s.dedupeKey?.split(':').pop() ?? 1)).filter(Number.isFinite)
  return Math.max(1, ...rounds)
}

export type OpenCardInput = {
  flow: Flow
  row: Row
  step: Step
  fromUserId: string
  ctx?: CardContext
  priority?: TaskPriority
  /** توضیحِ جایگزین برای `description` (مثلاً علتِ رد) */
  note?: string
}

/**
 * کارتِ یک مرحله را برای گیرنده‌هایش باز می‌کند.
 * اگر همان کارتِ بسته‌شده پیش‌تر وجود داشته باشد، دورِ جدید می‌گیرد (نه حذفِ رکوردِ قدیمی)
 * تا تاریخچهٔ کارتابلِ واقعی از بین نرود.
 */
export async function openCards(input: OpenCardInput): Promise<string[]> {
  const { flow, row, step, fromUserId, ctx = {}, priority = 'NORMAL' } = input
  const recipients = await resolveRecipients(step, ctx)
  if (recipients.length === 0) return []

  const entityKey = str(row, 'id') || str(row, 'code')
  const base = `${flow.domain.toLowerCase()}:${entityKey}:${step.card}`
  const round = await roundOf(base)
  const dedupeKey = `${base}:${round}`
  const title = flow.cardTitle
    ? flow.cardTitle(row, step)
    : `${flow.titleFa} ${str(row, 'code') || entityKey} — ${step.fa}`
  const description = [flow.summary(row, ctx as Row), input.note].filter(Boolean).join(' — ')
  const ownerIds = recipients.map((r) => r.id)
  const now = new Date()
  const ids: string[] = []

  for (const r of recipients) {
    const id = newId()
    ids.push(id)
    await db.taskbox.upsert({
      where: { dedupeKey_toUserId: { dedupeKey, toUserId: r.id } },
      create: {
        id,
        title,
        description,
        refType: 'TASK',
        refId: entityKey,
        fromUserId,
        toUserId: r.id,
        priority,
        status: 'PENDING',
        isRead: false,
        createdAt: now,
        updatedAt: now,
        href: step.href ?? flow.home,
        dedupeKey,
        discipline: ctx.discipline ?? null,
        domain: flow.domain,
        entityCode: str(row, 'code') || null,
        entityId: entityKey,
        ownerIds,
        ownerRole: step.role ?? '',
        requiresAction: !step.notify,
        stage: step.card ?? '',
        zone: ctx.zone ?? null,
      },
      update: {
        title,
        description,
        status: 'PENDING',
        isRead: false,
        closedAt: null,
        closedBy: null,
        updatedAt: now,
        ownerIds,
        href: step.href ?? flow.home,
      },
    })
  }
  return ids
}

/** بستنِ کارت‌های بازِ یک کلیدِ مرحله (معمولاً کارتِ خودِ اقدام‌کننده) */
export async function closeCards(args: {
  flow: Flow
  rowId: string
  card?: string
  actorId: string
  action: TaskActionType
  status: TaskStatus
  note?: string
  /** بستنِ کارت‌های همهٔ گیرنده‌ها، نه فقط اقدام‌کننده */
  everyone?: boolean
  /** بستنِ همهٔ کارت‌های باز به‌جز این کلیدها (مرحله‌های موازی مثل بررسیِ نامه) */
  notCards?: string[]
}): Promise<number> {
  const entityKey = args.rowId
  const where = {
    domain: args.flow.domain,
    ...(args.notCards?.length ? { stage: { notIn: args.notCards } } : args.card ? { stage: args.card } : {}),
    status: { in: ['PENDING', 'IN_PROGRESS', 'CHANGES_REQUESTED', 'REDIRECTED'] as TaskStatus[] },
    entityId: entityKey,
    ...(args.everyone ? {} : { toUserId: args.actorId }),
  }
  const open = await db.taskbox.findMany({ where, select: { id: true } })
  if (open.length === 0) return 0

  const now = new Date()
  await db.$transaction([
    db.taskbox.updateMany({ where: { id: { in: open.map((o) => o.id) } }, data: { status: args.status, closedAt: now, closedBy: args.actorId, updatedAt: now } }),
    db.task_actions.createMany({
      data: open.map((o) => ({ id: newId(), taskId: o.id, userId: args.actorId, type: args.action, note: args.note ?? '', createdAt: now })),
    }),
  ])
  return open.length
}

/** بستنِ همهٔ کارت‌های بازِ یک مدرک (پس‌گرفتن یا انصراف) */
export async function closeAllCards(flow: Flow, rowId: string, actorId: string, status: TaskStatus = 'ARCHIVED'): Promise<number> {
  const open = await db.taskbox.findMany({
    where: { domain: flow.domain, entityId: rowId, status: { in: ['PENDING', 'IN_PROGRESS', 'CHANGES_REQUESTED', 'REDIRECTED'] } },
    select: { id: true },
  })
  if (open.length === 0) return 0
  const now = new Date()
  await db.$transaction([
    db.taskbox.updateMany({ where: { id: { in: open.map((o) => o.id) } }, data: { status, closedAt: now, closedBy: actorId, updatedAt: now } }),
    db.task_actions.createMany({ data: open.map((o) => ({ id: newId(), taskId: o.id, userId: actorId, type: 'ARCHIVE' as TaskActionType, createdAt: now })) }),
  ])
  return open.length
}

/** کارتِ بازِ اقدام‌کننده برای یک مرحله — همان چیزی که نگهبانِ مالکیت می‌بیند */
export async function findMyCard(flow: Flow, rowId: string, card: string, userId: string) {
  return db.taskbox.findFirst({
    where: { domain: flow.domain, entityId: rowId, stage: card, toUserId: userId, status: { in: ['PENDING', 'IN_PROGRESS', 'CHANGES_REQUESTED', 'REDIRECTED'] } },
    select: { id: true, dedupeKey: true, status: true },
  })
}

export const cardCount = (flow: Flow, rowId: string) => db.taskbox.count({ where: { domain: flow.domain, entityId: rowId } })
