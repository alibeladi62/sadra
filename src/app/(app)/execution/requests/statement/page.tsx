import { auth, can } from '@/lib/auth'
import { redirect } from 'next/navigation'
import { db } from '@/lib/prisma'
import { toFa } from '@/lib/jalali'
import { ListShell, type FilterOption } from '@/components/ui/list-shell'
import type { Row } from '@/components/ui/data-table'
import { STATEMENT_REJECT, STATEMENT_STAGE, fa, stateColor } from '@/lib/labels'

export const dynamic = 'force-dynamic'

const OPTIONS: FilterOption[] = [
  { label: 'همه', value: 'ALL' },
  ...Object.entries(STATEMENT_STAGE).map(([value, label]) => ({ label, value })),
]

export default async function StatementRequestsPage({ searchParams }: { searchParams: Promise<{ f?: string }> }) {
  const session = await auth()
  const user = session?.user
  if (!user?.id) redirect('/login')
  if (!can(user, 'P1', 'P27')) redirect('/taskbox')
  const { f } = await searchParams

  const rows = await db.statement_requests.findMany({ orderBy: { createdAt: 'desc' }, take: 300 })

  const active = OPTIONS.some((o) => o.value === f) ? (f as string) : 'ALL'
  const shown = active === 'ALL' ? rows : rows.filter((r) => r.stage === active)

  const data: Row[] = shown.map((r) => ({
    id: r.id,
    cells: {
      code: r.code,
      no: toFa(r.no),
      revision: toFa(r.revision),
      contract: r.contractNo,
      contractor: r.contractor,
      subject: r.subject,
      place: [r.block, r.scopeLabel].filter(Boolean).join(' / '),
      amount: toFa(Math.round(Number(r.initialAmount))),
      pct: `${toFa(Number(r.increasePct))}٪`,
      stage: { text: fa(STATEMENT_STAGE, r.stage), tone: stateColor(r.stage) },
      reject: r.rejectKind ? fa(STATEMENT_REJECT, r.rejectKind) : '',
      created: r.createdByName,
      date: toFa(r.date),
    },
  }))

  const returned = rows.filter((r) => r.stage === 'RETURNED').length
  const closed = rows.filter((r) => r.stage === 'CLOSED').length

  return (
    <>
      <div className="page-head">
        <h1>درخواست صورت‌وضعیت</h1>
        <p>
          {toFa(rows.length)} صورت‌وضعیت ثبت‌شده — {toFa(returned)} مورد عودت‌شده، {toFa(closed)} مورد بسته‌شده
        </p>
      </div>

      <ListShell
        baseUrl="/execution/requests/statement"
        options={OPTIONS}
        active={active}
        searchPlaceholder="جست‌وجوی کد، عقد، پیمانکار یا موضوع"
        scrollX={1550}
        empty="هنوز صورت‌وضعیتی ثبت نشده است"
        columns={[
          { title: 'کد', key: 'code', width: 140, mono: true },
          { title: 'شماره', key: 'no', width: 90, align: 'center', mono: true },
          { title: 'ویرایش', key: 'revision', width: 90, align: 'center', mono: true },
          { title: 'عقد', key: 'contract', width: 140, mono: true },
          { title: 'پیمانکار', key: 'contractor', width: 180 },
          { title: 'موضوع', key: 'subject' },
          { title: 'بلوک / دامنه', key: 'place', width: 160 },
          { title: 'مبلغ اولیه (ریال)', key: 'amount', width: 160, align: 'center', mono: true },
          { title: 'ضریب', key: 'pct', width: 90, align: 'center', mono: true },
          { title: 'مرحله', key: 'stage', width: 150 },
          { title: 'نوع عودت', key: 'reject', width: 130 },
          { title: 'ثبت‌کننده', key: 'created', width: 140 },
          { title: 'تاریخ', key: 'date', width: 130, mono: true },
        ]}
        rows={data}
      />
    </>
  )
}
