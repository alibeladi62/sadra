import { auth, can } from '@/lib/auth'
import { redirect } from 'next/navigation'
import { db } from '@/lib/prisma'
import { faDate, toFa } from '@/lib/jalali'
import { ListShell, type FilterOption } from '@/components/ui/list-shell'
import type { Row } from '@/components/ui/data-table'
import { CONTRACT_END_DECISION, CONTRACT_END_KIND, CONTRACT_END_STAGE, stateColor } from '@/lib/labels'

export const dynamic = 'force-dynamic'

const OPTIONS: FilterOption[] = [
  { label: 'همه', value: 'ALL' },
  ...Object.entries(CONTRACT_END_STAGE).map(([value, label]) => ({ label, value })),
]

export default async function ContractEndRequestsPage({ searchParams }: { searchParams: Promise<{ f?: string }> }) {
  const session = await auth()
  if (!session?.user?.id) redirect('/login')
  const user = session.user
  if (!can(user, 'P1', 'P31')) redirect('/taskbox')
  const { f } = await searchParams

  const rows = await db.contract_end_requests.findMany({
    orderBy: { createdAt: 'desc' },
    take: 300,
    include: {
      _count: { select: { contract_end_reviews: true, contract_end_files: true } },
      contract_end_reviews: { orderBy: { round: 'desc' }, take: 1, select: { decision: true, actorName: true } },
    },
  })
  const active = OPTIONS.some((o) => o.value === f) ? (f as string) : 'ALL'
  const shown = active === 'ALL' ? rows : rows.filter((r) => r.stage === active)

  const data: Row[] = shown.map((r) => {
    const last = r.contract_end_reviews[0]
    return {
      id: r.id,
      cells: {
        code: r.code,
        kind: { text: CONTRACT_END_KIND[r.kind] ?? r.kind, tone: stateColor(r.kind) },
        subject: r.subject,
        contract: r.contractNo,
        contractor: r.contractor,
        place: [r.block, r.scopeLabel].filter(Boolean).join(' / '),
        stage: { text: CONTRACT_END_STAGE[r.stage] ?? r.stage, tone: stateColor(r.stage) },
        lastReview: last ? `${CONTRACT_END_DECISION[last.decision] ?? last.decision} — ${last.actorName}` : '',
        reviews: toFa(r._count.contract_end_reviews),
        files: toFa(r._count.contract_end_files),
        created: r.createdByName,
        date: faDate(r.date),
      },
    }
  })

  const open = rows.filter((r) => r.stage !== 'CLOSED' && r.stage !== 'RETURNED').length

  return (
    <>
      <div className="page-head">
        <h1>درخواست اتمام پیمان</h1>
        <p>
          {toFa(rows.length)} درخواست خاتمه/فسخ ثبت‌شده — {toFa(open)} مورد در جریان رسیدگی
        </p>
      </div>

      <ListShell
        baseUrl="/execution/requests/contract-end"
        options={OPTIONS}
        active={active}
        searchPlaceholder="جست‌وجوی کد، قرارداد یا پیمانکار"
        scrollX={1500}
        empty="هنوز درخواست اتمام پیمانی ثبت نشده است"
        columns={[
          { title: 'کد', key: 'code', width: 130, mono: true },
          { title: 'نوع', key: 'kind', width: 110 },
          { title: 'موضوع', key: 'subject' },
          { title: 'قرارداد', key: 'contract', width: 130, mono: true },
          { title: 'پیمانکار', key: 'contractor', width: 160 },
          { title: 'محل', key: 'place', width: 140 },
          { title: 'مرحله', key: 'stage', width: 150 },
          { title: 'آخرین تصمیم', key: 'lastReview', width: 180 },
          { title: 'بررسی‌ها', key: 'reviews', width: 90, align: 'center' },
          { title: 'مدارک', key: 'files', width: 90, align: 'center' },
          { title: 'ثبت‌کننده', key: 'created', width: 140 },
          { title: 'تاریخ', key: 'date', width: 120, mono: true },
        ]}
        rows={data}
      />
    </>
  )
}
