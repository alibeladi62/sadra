import { auth, can } from '@/lib/auth'
import { redirect } from 'next/navigation'
import { db } from '@/lib/prisma'
import { faDate, faMoney, faNumber, toFa } from '@/lib/jalali'
import { ListShell, type FilterOption } from '@/components/ui/list-shell'
import { fa } from '@/lib/labels'

export const dynamic = 'force-dynamic'

const CURRENCY_FA: Record<string, string> = { IRR: 'ریال', IRT: 'تومان', USD: 'دلار', EUR: 'یورو' }

const OPTIONS: FilterOption[] = [
  { label: 'همهٔ اقلام', value: 'ALL' },
  { label: 'دارای برآورد', value: 'ESTIMATED' },
  { label: 'بدون برآورد', value: 'OPEN' },
]

export default async function ExecutionEstimatesPage({ searchParams }: { searchParams: Promise<{ f?: string }> }) {
  const session = await auth()
  const user = session?.user
  if (!user?.id) redirect('/login')
  if (!can(user, 'P1', 'P10')) redirect('/taskbox')

  const { f } = await searchParams
  const active = OPTIONS.some((o) => o.value === f) ? (f as string) : 'ALL'

  const [measures, estimateCount, quarterCount, locationCount, unitCount] = await Promise.all([
    db.execution_measures.findMany({
      orderBy: { createdAt: 'desc' },
      take: 300,
      include: {
        units: true,
        users: { select: { firstName: true, lastName: true } },
        work_locations: { include: { blocks: { select: { code: true } }, floors: { select: { name: true } } } },
        execution_estimates: { include: { execution_estimate_quarters: true } },
      },
    }),
    db.execution_estimates.count(),
    db.execution_estimate_quarters.count(),
    db.work_locations.count(),
    db.units.count(),
  ])

  const data = measures.map((m) => {
    const est = m.execution_estimates
    const qs = est?.execution_estimate_quarters ?? []
    const amount = qs.reduce((a, q) => a + Number(q.amount ?? 0), 0)
    const qty = qs.reduce((a, q) => a + Number(q.qty ?? 0), 0)
    const loc = m.work_locations
    return {
      id: m.id,
      cells: {
        title: m.title,
        place: [loc?.blocks?.code, loc?.floors?.name].filter(Boolean).join(' / ') || loc?.label || '',
        unit: m.units.name,
        measureQty: faNumber(Number(m.quantity), 2),
        state: est ? { text: 'دارای برآورد', tone: 'green' } : { text: 'بدون برآورد', tone: 'orange' },
        estTitle: est?.title ?? '',
        currency: est ? fa(CURRENCY_FA, est.currency) : '',
        filled: est ? toFa(qs.length) : '',
        sumQty: est ? faNumber(qty, 2) : '',
        amount: est ? faMoney(amount) : '',
        person: `${m.users.firstName} ${m.users.lastName}`,
        date: faDate(m.createdAt),
      },
    }
  })

  const covered = data.filter((r) => r.cells.state.text === 'دارای برآورد').length
  const shown = active === 'ALL' ? data : data.filter((r) => r.cells.state.text === (active === 'ESTIMATED' ? 'دارای برآورد' : 'بدون برآورد'))

  return (
    <>
      <div className="page-head">
        <h1>برآورد اجرا</h1>
        <p>
          {toFa(measures.length)} اندازهٔ اجرا از {toFa(locationCount)} مکان کاری تعریف‌شده — {toFa(estimateCount)} برآورد ({toFa(covered)} قلم پوشش‌داده‌شده،{' '}
          {toFa(quarterCount)} فصل پرشده) — {toFa(unitCount)} واحد اندازه‌گیری
        </p>
      </div>

      <ListShell
        baseUrl="/technical/estimates/execution"
        options={OPTIONS}
        active={active}
        searchPlaceholder="جست‌وجوی عنوان قلم یا مکان"
        scrollX={1620}
        empty="هنوز هیچ اندازهٔ اجرایی ثبت نشده است؛ برای برآورد فصلی نخست مترهٔ اجرا را وارد کنید"
        columns={[
          { title: 'عنوان قلم', key: 'title', width: 230 },
          { title: 'محل', key: 'place', width: 160, mono: true },
          { title: 'واحد', key: 'unit', width: 120 },
          { title: 'مقدار اندازه‌گیری', key: 'measureQty', width: 130, align: 'center', mono: true },
          { title: 'وضعیت برآورد', key: 'state', width: 130 },
          { title: 'عنوان در برآورد', key: 'estTitle', width: 200 },
          { title: 'واحد پول', key: 'currency', width: 100 },
          { title: 'فصل‌های پرشده', key: 'filled', width: 110, align: 'center' },
          { title: 'جمع مقدار فصلی', key: 'sumQty', width: 130, align: 'center', mono: true },
          { title: 'جمع مبلغ برآورد', key: 'amount', width: 170, align: 'center', mono: true },
          { title: 'ثبت‌کننده', key: 'person', width: 150 },
          { title: 'تاریخ اندازه‌گیری', key: 'date', width: 140, mono: true },
        ]}
        rows={shown}
      />
    </>
  )
}
