import { auth } from '@/lib/auth'
import { redirect } from 'next/navigation'
import { db } from '@/lib/prisma'
import { toFa } from '@/lib/jalali'
import { DataTable, type Row } from '@/components/ui/data-table'

export const dynamic = 'force-dynamic'

const STATE_FA: Record<string, string> = {
  PENDING: 'در انتظار ناظر',
  SUP_REVIEW: 'بازبینی ناظر',
  APPROVED: 'تأییدشده',
  REJECTED: 'ردشده',
  CLOSED: 'بسته‌شده',
}

export default async function SupervisionPermitsPage() {
  const session = await auth()
  if (!session?.user?.id) redirect('/login')

  const [requests, types] = await Promise.all([
    db.permit_requests.findMany({ orderBy: { submittedAt: 'desc' }, take: 200 }),
    db.permit_types.findMany({ orderBy: { name: 'asc' } }),
  ])

  const reqRows: Row[] = requests.map((r) => ({
    id: r.id,
    cells: {
      code: r.code,
      permitName: r.permitName,
      contractor: r.contractor,
      place: [r.blockCode, r.floorCode].filter(Boolean).join(' / '),
      subject: r.subject,
      status: STATE_FA[r.status] ?? r.status,
      inspector: r.inspectorName ?? '',
      submitted: toFa(r.submittedAt.toISOString().slice(0, 10)),
    },
  }))

  const typeRows: Row[] = types.map((t) => ({
    id: t.id,
    cells: {
      name: t.name,
      observer: t.observerRole ?? '',
      checks: Array.isArray(t.checklist) ? t.checklist.map((c) => String(c)).join(' · ') : String(t.checklist ?? ''),
    },
  }))

  return (
    <>
      <div className="page-head">
        <h1>بررسی پرمیت‌ها</h1>
        <p>
          {toFa(requests.length)} پرمیت ثبت‌شده — {toFa(types.length)} نوع پرمیت با چک‌لیست در بانک سامانه
        </p>
      </div>

      <DataTable
        scrollX={1100}
        columns={[
          { title: 'کد', key: 'code', width: 130, mono: true },
          { title: 'نوع پرمیت', key: 'permitName', width: 170 },
          { title: 'پیمانکار', key: 'contractor', width: 160 },
          { title: 'محل', key: 'place', width: 120, mono: true },
          { title: 'موضوع', key: 'subject' },
          { title: 'وضعیت', key: 'status', width: 130 },
          { title: 'بازرس', key: 'inspector', width: 140 },
        ]}
        rows={reqRows}
        empty="هنوز پرمیتی ثبت نشده است"
      />

      <div className="page-head" style={{ marginTop: 26 }}>
        <h1 style={{ fontSize: 17 }}>چک‌لیست انواع پرمیت</h1>
        <p>این موارد هنگام ثبت پرمیت به‌صورت خودکار تیک‌خورده می‌شوند</p>
      </div>
      <DataTable
        columns={[
          { title: 'نوع پرمیت', key: 'name', width: 220 },
          { title: 'ناظر مسئول', key: 'observer', width: 220 },
          { title: 'چک‌لیست', key: 'checks' },
        ]}
        rows={typeRows}
        empty="بانک پرمیت خالی است"
      />
    </>
  )
}
