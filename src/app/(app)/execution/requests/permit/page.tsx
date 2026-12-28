import { auth } from '@/lib/auth'
import { redirect } from 'next/navigation'
import { db } from '@/lib/prisma'
import { faDate, toFa } from '@/lib/jalali'
import { ListShell, type FilterOption } from '@/components/ui/list-shell'
import type { Row } from '@/components/ui/data-table'
import { DISCIPLINE_FA, PERMIT_STATUS, stateColor } from '@/lib/labels'

export const dynamic = 'force-dynamic'

const OPTIONS: FilterOption[] = [
  { label: 'همه', value: 'ALL' },
  { label: 'در انتظار ناظر', value: 'PENDING' },
  { label: 'بازبینی ناظر', value: 'SUP_REVIEW' },
  { label: 'تأییدشده', value: 'APPROVED' },
  { label: 'ردشده', value: 'REJECTED' },
]

export default async function PermitRequestsPage({ searchParams }: { searchParams: Promise<{ f?: string }> }) {
  const session = await auth()
  if (!session?.user?.id) redirect('/login')
  const { f } = await searchParams

  const rows = await db.permit_requests.findMany({ orderBy: { submittedAt: 'desc' }, take: 300 })
  const active = OPTIONS.some((o) => o.value === f) ? (f as string) : 'ALL'
  const shown = active === 'ALL' ? rows : rows.filter((r) => r.status === active)

  const data: Row[] = shown.map((r) => ({
    id: r.id,
    cells: {
      code: r.code,
      permitName: r.permitName,
      subject: r.subject,
      place: [r.blockCode, r.floorCode].filter(Boolean).join(' / ') || r.scopeLabel,
      discipline: DISCIPLINE_FA[r.discipline] ?? r.discipline,
      contractor: r.contractor,
      created: r.createdByName,
      status: { text: PERMIT_STATUS[r.status] ?? r.status, tone: stateColor(r.status) },
      date: faDate(r.submittedAt),
    },
  }))

  const open = rows.filter((r) => r.status === 'PENDING' || r.status === 'SUP_REVIEW').length

  return (
    <>
      <div className="page-head">
        <h1>درخواست پرمیت</h1>
        <p>
          {toFa(rows.length)} پرمیت ثبت‌شده — {toFa(open)} مورد در انتظار تصمیم ناظر
        </p>
      </div>

      <ListShell
        baseUrl="/execution/requests/permit"
        options={OPTIONS}
        active={active}
        searchPlaceholder="جست‌وجوی کد، موضوع یا پیمانکار"
        scrollX={1250}
        empty="هنوز پرمیتی ثبت نشده است"
        columns={[
          { title: 'کد', key: 'code', width: 130, mono: true },
          { title: 'نوع پرمیت', key: 'permitName', width: 170 },
          { title: 'موضوع', key: 'subject' },
          { title: 'محل', key: 'place', width: 140, mono: true },
          { title: 'رشته', key: 'discipline', width: 140 },
          { title: 'پیمانکار', key: 'contractor', width: 160 },
          { title: 'ثبت‌کننده', key: 'created', width: 140 },
          { title: 'وضعیت', key: 'status', width: 140 },
          { title: 'تاریخ', key: 'date', width: 120, mono: true },
        ]}
        rows={data}
      />
    </>
  )
}
