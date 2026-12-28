import { auth, can } from '@/lib/auth'
import { redirect } from 'next/navigation'
import { db } from '@/lib/prisma'
import { faDate, toFa } from '@/lib/jalali'
import { ListShell, type FilterOption } from '@/components/ui/list-shell'
import type { Row } from '@/components/ui/data-table'
import { stateColor } from '@/lib/labels'

export const dynamic = 'force-dynamic'

/** stage در این مدل String است؛ ترتیب گردش سند و برچسب‌های محلی */
const STAGE_ORDER = ['draft', 'issued', 'ack', 'in_progress', 'done', 'closed', 'returned', 'cancelled']

const WORK_ORDER_STAGE: Record<string, string> = {
  draft: 'پیش‌نویس',
  issued: 'ابلاغ‌شده',
  ack: 'وصول پیمانکار',
  in_progress: 'در حال اجرا',
  done: 'انجام‌شده',
  closed: 'بسته‌شده',
  returned: 'عودت',
  cancelled: 'لغوشده',
}

const WORK_ORDER_STATUS: Record<string, string> = {
  PENDING: 'در انتظار اقدام',
  IN_PROGRESS: 'در حال اجرا',
  DONE: 'انجام‌شده',
  CLOSED: 'بسته‌شده',
  REJECTED: 'ردشده',
}


export default async function WorkOrderRequestsPage({ searchParams }: { searchParams: Promise<{ f?: string }> }) {
  const session = await auth()
  if (!session?.user?.id) redirect('/login')
  const user = session.user
  if (!can(user, 'P1', 'P36')) redirect('/taskbox')
  const { f } = await searchParams

  const rows = await db.work_orders.findMany({
    orderBy: { createdAt: 'desc' },
    take: 300,
    include: { contracts: { select: { contractNo: true, subject: true } } },
  })

  const present = Array.from(new Set(rows.map((r) => r.stage)))
  const ordered = [...STAGE_ORDER.filter((k) => present.includes(k)), ...present.filter((k) => !STAGE_ORDER.includes(k))]
  const OPTIONS: FilterOption[] = [
    { label: 'همه', value: 'ALL' },
    ...ordered.map((value) => ({ label: WORK_ORDER_STAGE[value] ?? value, value })),
  ]

  const active = OPTIONS.some((o) => o.value === f) ? (f as string) : 'ALL'
  const shown = active === 'ALL' ? rows : rows.filter((r) => r.stage === active)

  const data: Row[] = shown.map((r) => ({
    id: r.id,
    cells: {
      code: r.code,
      title: r.title,
      description: r.description ?? '',
      place: [r.blockCode, r.floorCode].filter(Boolean).join(' / '),
      contract: r.contracts?.contractNo ?? '',
      issued: r.issuedByName ?? r.requestedByName ?? '',
      due: faDate(r.dueDate),
      ack: r.ackByName ? `${r.ackByName}` : '',
      revision: toFa(r.revision),
      stage: { text: WORK_ORDER_STAGE[r.stage] ?? r.stage, tone: stateColor(r.stage.toUpperCase()) },
      status: { text: WORK_ORDER_STATUS[r.status] ?? r.status, tone: stateColor(r.status) },
      date: faDate(r.issuedAt ?? r.createdAt),
    },
  }))

  const open = rows.filter((r) => r.stage !== 'closed' && r.stage !== 'cancelled').length

  return (
    <>
      <div className="page-head">
        <h1>دستور کار</h1>
        <p>
          {toFa(rows.length)} دستور کار صادرشده — {toFa(open)} مورد باز
        </p>
      </div>

      <ListShell
        baseUrl="/execution/requests/work-order"
        options={OPTIONS}
        active={active}
        searchPlaceholder="جست‌وجوی کد، عنوان یا شرح دستور کار"
        scrollX={1450}
        empty="هنوز دستور کاری صادر نشده است"
        columns={[
          { title: 'کد', key: 'code', width: 130, mono: true },
          { title: 'موضوع', key: 'title' },
          { title: 'شرح', key: 'description', width: 220 },
          { title: 'محل', key: 'place', width: 130, mono: true },
          { title: 'قرارداد', key: 'contract', width: 130, mono: true },
          { title: 'صادرکننده', key: 'issued', width: 140 },
          { title: 'مهلت', key: 'due', width: 120, mono: true },
          { title: 'وصول', key: 'ack', width: 130 },
          { title: 'ویرایش', key: 'revision', width: 80, align: 'center' },
          { title: 'مرحله', key: 'stage', width: 140 },
          { title: 'وضعیت', key: 'status', width: 150 },
          { title: 'تاریخ', key: 'date', width: 120, mono: true },
        ]}
        rows={data}
      />
    </>
  )
}
