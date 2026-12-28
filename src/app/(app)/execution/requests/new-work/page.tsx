import { auth, can } from '@/lib/auth'
import { redirect } from 'next/navigation'
import { db } from '@/lib/prisma'
import { faDate, faMoney, toFa } from '@/lib/jalali'
import { ListShell, type FilterOption } from '@/components/ui/list-shell'
import type { Row } from '@/components/ui/data-table'
import { NEW_WORK_STAGE, stateColor } from '@/lib/labels'

export const dynamic = 'force-dynamic'

const OPTIONS: FilterOption[] = [
  { label: 'همه', value: 'ALL' },
  ...Object.entries(NEW_WORK_STAGE).map(([value, label]) => ({ label, value })),
]

export default async function NewWorkRequestsPage({ searchParams }: { searchParams: Promise<{ f?: string }> }) {
  const session = await auth()
  if (!session?.user?.id) redirect('/login')
  const user = session.user
  if (!can(user, 'P1', 'P30')) redirect('/taskbox')
  const { f } = await searchParams

  const rows = await db.new_works.findMany({
    orderBy: { createdAt: 'desc' },
    take: 300,
    include: {
      contracts: {
        select: {
          contractNo: true,
          subject: true,
          contractors: { select: { firstName: true, lastName: true, companyName: true } },
        },
      },
    },
  })
  const active = OPTIONS.some((o) => o.value === f) ? (f as string) : 'ALL'
  const shown = active === 'ALL' ? rows : rows.filter((r) => r.stage === active)

  const data: Row[] = shown.map((r) => ({
    id: r.id,
    cells: {
      code: r.code,
      title: r.title,
      description: r.description,
      place: [r.blockCode, r.floorCode].filter(Boolean).join(' / ') || r.scopeMode,
      contract: r.contracts.contractNo,
      contractor:
        r.contracts.contractors.companyName ||
        [r.contracts.contractors.firstName, r.contracts.contractors.lastName].filter(Boolean).join(' '),
      amount: faMoney(Number(r.estimatedAmount)),
      created: r.createdByName,
      stage: { text: NEW_WORK_STAGE[r.stage] ?? r.stage, tone: stateColor(r.stage) },
      date: faDate(r.date),
    },
  }))

  const open = rows.filter((r) => r.stage !== 'CLOSED' && r.stage !== 'RETURNED' && r.stage !== 'CANCELLED').length

  return (
    <>
      <div className="page-head">
        <h1>درخواست کار جدید</h1>
        <p>
          {toFa(rows.length)} کار جدید ثبت‌شده — {toFa(open)} مورد در جریان بررسی
        </p>
      </div>

      <ListShell
        baseUrl="/execution/requests/new-work"
        options={OPTIONS}
        active={active}
        searchPlaceholder="جست‌وجوی کد، عنوان یا شرح کار"
        scrollX={1350}
        empty="هنوز درخواست کار جدی ثبت نشده است"
        columns={[
          { title: 'کد', key: 'code', width: 130, mono: true },
          { title: 'عنوان', key: 'title' },
          { title: 'شرح', key: 'description', width: 220 },
          { title: 'محل', key: 'place', width: 130, mono: true },
          { title: 'قرارداد', key: 'contract', width: 130, mono: true },
          { title: 'پیمانکار', key: 'contractor', width: 160 },
          { title: 'مبلغ برآوردی', key: 'amount', width: 150, mono: true, align: 'right' },
          { title: 'ثبت‌کننده', key: 'created', width: 140 },
          { title: 'مرحله', key: 'stage', width: 150 },
          { title: 'تاریخ', key: 'date', width: 120, mono: true },
        ]}
        rows={data}
      />
    </>
  )
}
