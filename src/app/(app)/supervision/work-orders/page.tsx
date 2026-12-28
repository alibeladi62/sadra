import { auth, can } from '@/lib/auth'
import { redirect } from 'next/navigation'
import { db } from '@/lib/prisma'
import { faDate, toFa } from '@/lib/jalali'
import { ListShell, type FilterOption } from '@/components/ui/list-shell'
import type { Row } from '@/components/ui/data-table'
import { stateColor } from '@/lib/labels'

export const dynamic = 'force-dynamic'

/** `work_orders.stage` رشته آزاد است (پیش‌فرض "issued")؛ enum در schema تعریف نشده */
const WO_STAGE: Record<string, string> = {
  issued: 'ابلاغ‌شده',
  ack: 'اخذ توسط پیمانکار',
  fixing: 'در حال رفع نقص',
  returned: 'عودت',
  closed: 'بسته‌شده',
}

/** `work_orders.status` رشته آزاد است (پیش‌فرض "PENDING") */
const WO_STATE: Record<string, string> = {
  PENDING: 'باز',
  IN_PROGRESS: 'در حال رفع',
  DONE: 'رفع‌شده',
  REJECTED: 'ردشده',
  CLOSED: 'بسته‌شده',
}

const OPTIONS: FilterOption[] = [
  { label: 'همه', value: 'ALL' },
  { label: 'ابلاغ‌شده', value: 'issued' },
  { label: 'اخذشده توسط پیمانکار', value: 'ack' },
  { label: 'در حال رفع', value: 'fixing' },
  { label: 'از موعد گذشته', value: 'OVERDUE' },
  { label: 'بسته‌شده', value: 'closed' },
]

const CLOSED = new Set(['closed', 'CLOSED', 'DONE'])

function place(blockCode: string | null, floorCode: string | null, leafCode: string | null): string {
  const p = [blockCode, floorCode].filter(Boolean).join(' / ')
  return p || (leafCode ? `برگهٔ ${leafCode}` : 'کل پروژه')
}

export default async function WorkOrdersPage({ searchParams }: { searchParams: Promise<{ f?: string }> }) {
  const session = await auth()
  const user = session?.user
  if (!user?.id) redirect('/login')
  if (!can(user, 'P1', 'P18', 'P36')) redirect('/taskbox')
  const { f } = await searchParams

  const orders = await db.work_orders.findMany({
    orderBy: [{ createdAt: 'desc' }],
    take: 300,
    include: { contracts: { include: { contractors: true } } },
  })

  // پیوند واقعی در schema نیست؛ `wbsLeafCode` به `wbs_task_permits.leafCode` نگاشت می‌شود
  const leafCodes = [...new Set(orders.map((o) => o.wbsLeafCode).filter((x): x is string => !!x))]
  const taskPermits = leafCodes.length ? await db.wbs_task_permits.findMany({ where: { leafCode: { in: leafCodes } } }) : []
  const permitsByLeaf = new Map<string, string[]>()
  for (const p of taskPermits) {
    if (!p.required) continue
    permitsByLeaf.set(p.leafCode, [...(permitsByLeaf.get(p.leafCode) ?? []), ...p.permitNames])
  }

  const now = Date.now()
  const isClosed = (r: (typeof orders)[number]) => CLOSED.has(r.stage) || CLOSED.has(r.status) || !!r.closeAt
  const isOverdue = (r: (typeof orders)[number]) => !!r.dueDate && !isClosed(r) && r.dueDate.getTime() < now

  const active = OPTIONS.some((o) => o.value === f) ? (f as string) : 'ALL'
  const shown =
    active === 'ALL'
      ? orders
      : active === 'OVERDUE'
        ? orders.filter(isOverdue)
        : active === 'closed'
          ? orders.filter((r) => isClosed(r))
          : orders.filter((r) => r.stage === active && !isClosed(r))

  const rows: Row[] = shown.map((r) => {
    const ct = r.contracts?.contractors
    const contractor = ct ? ct.companyName || [ct.firstName, ct.lastName].filter(Boolean).join(' ') : ''
    const required = r.wbsLeafCode ? permitsByLeaf.get(r.wbsLeafCode) ?? [] : []
    return {
      id: r.id,
      cells: {
        code: r.code,
        serial: toFa(r.serial),
        title: r.title,
        description: r.description ?? '',
        place: place(r.blockCode, r.floorCode, r.wbsLeafCode),
        leaf: r.wbsLeafCode ?? '',
        contractor,
        contract: r.contracts?.contractNo ?? '',
        permits: required.length ? required.join(' · ') : '',
        requested: r.requestedByName ?? '',
        issued: r.issuedByName ?? '',
        ack: r.ackByName ?? '',
        state: { text: WO_STATE[r.status] ?? r.status, tone: stateColor(r.status) },
        stage: { text: WO_STAGE[r.stage] ?? r.stage, tone: stateColor(r.stage) },
        due: r.dueDate ? faDate(r.dueDate) : '',
        closed: r.closeAt ? faDate(r.closeAt) : '',
        late: isOverdue(r) ? { text: 'با تأخیر', tone: 'red' } : { text: '', tone: 'default' },
        created: faDate(r.createdAt),
      },
    }
  })

  const open = orders.filter((r) => !isClosed(r)).length
  const overdue = orders.filter(isOverdue).length

  return (
    <>
      <div className="page-head">
        <h1>ثبت نواقص و دستور کار</h1>
        <p>
          {orders.length === 0
            ? `هیچ دستور کاری ثبت نشده — ${toFa(taskPermits.length)} برگهٔ پرمیت لازم در ساختار تعریف شده`
            : `${toFa(orders.length)} دستور کار صادر شده — ${toFa(open)} باز، ${toFa(overdue)} مورد از موعد گذشته`}
        </p>
      </div>

      <ListShell
        baseUrl="/supervision/work-orders"
        options={OPTIONS}
        active={active}
        searchPlaceholder="جست‌وجوی کد، موضوع، پیمانکار یا بلوک"
        scrollX={1650}
        empty={
          orders.length === 0
            ? 'هنوز نقص یا دستور کاری ثبت نشده است'
            : 'دستور کاری در این وضعیت وجود ندارد'
        }
        columns={[
          { title: 'کد', key: 'code', width: 130, mono: true },
          { title: 'ردیف', key: 'serial', width: 70, align: 'center' },
          { title: 'موضوع', key: 'title', width: 220 },
          { title: 'شرح نقص', key: 'description', width: 260 },
          { title: 'محل', key: 'place', width: 140 },
          { title: 'پرمیت‌های لازم', key: 'permits', width: 220 },
          { title: 'پیمانکار', key: 'contractor', width: 160 },
          { title: 'عقد', key: 'contract', width: 140, mono: true },
          { title: 'درخواست‌کننده', key: 'requested', width: 140 },
          { title: 'ابلاغ‌کننده', key: 'issued', width: 140 },
          { title: 'وضعیت', key: 'state', width: 120 },
          { title: 'مرحله', key: 'stage', width: 150 },
          { title: 'مهلت', key: 'due', width: 130, mono: true },
          { title: 'تأخیر', key: 'late', width: 100 },
          { title: 'تاریخ', key: 'created', width: 130, mono: true },
        ]}
        rows={rows}
      />

      <div className="page-head" style={{ marginTop: 26 }}>
        <h1 style={{ fontSize: 17 }}>پوشهٔ بایگانی دستور کارها</h1>
        <p>
          {toFa(orders.filter((r) => isClosed(r)).length)} دستور کار بسته‌شده با نام بسته‌ندهٔ ثبت‌شده؛
          نسخهٔ بازنگری‌شده هر کارت در فیلد «نوبت» نگه داشته می‌شود
        </p>
      </div>
      <ListShell
        baseUrl="/supervision/work-orders"
        searchPlaceholder="جست‌وجوی کد یا موضوع"
        scrollX={900}
        empty="دستور کار بسته‌شده‌ای برای بایگانی وجود ندارد"
        columns={[
          { title: 'کد', key: 'code', width: 140, mono: true },
          { title: 'موضوع', key: 'title', width: 260 },
          { title: 'رفع توسط', key: 'ack', width: 160 },
          { title: 'بسته‌شده', key: 'closed', width: 150, mono: true },
          { title: 'نوبت', key: 'revision', width: 90, align: 'center' },
        ]}
        rows={orders.filter(isClosed).map((r) => ({
          id: `arch-${r.id}`,
          cells: {
            code: r.code,
            title: r.title,
            ack: r.ackByName ?? '',
            closed: r.closeByName ? `${r.closeByName} — ${faDate(r.closeAt)}` : faDate(r.closeAt),
            revision: toFa(r.revision),
          },
        }))}
      />
    </>
  )
}
