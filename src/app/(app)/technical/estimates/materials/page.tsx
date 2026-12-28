import { auth, can } from '@/lib/auth'
import { redirect } from 'next/navigation'
import { db } from '@/lib/prisma'
import { faDate, faMoney, faNumber, toFa } from '@/lib/jalali'
import { ListShell, type FilterOption } from '@/components/ui/list-shell'
import type { Column } from '@/components/ui/data-table'
import { fa, MATERIAL_KIND } from '@/lib/labels'

export const dynamic = 'force-dynamic'

const CURRENCY_FA: Record<string, string> = { IRR: 'ریال', IRT: 'تومان', USD: 'دلار', EUR: 'یورو' }

const OPTIONS: FilterOption[] = [
  { label: 'همهٔ اقلام', value: 'ALL' },
  { label: 'مصالح عمومی', value: 'GENERAL' },
  { label: 'مصالح خاص', value: 'SPECIAL' },
]

type Quarter = { year: number; quarter: number; label: string }

/** بازهٔ فصل‌های برآورد از `app_settings` (کلیدهای estimate.quarterStart / estimate.quarterEnd) */
function quarterRange(start: unknown, end: unknown): Quarter[] {
  const s = (start ?? {}) as { year?: number; quarter?: number }
  const e = (end ?? {}) as { year?: number; quarter?: number }
  const sy = Number(s.year) || 0
  const sq = Number(s.quarter) || 1
  const ey = Number(e.year) || sy
  const eq = Number(e.quarter) || 4
  if (!sy) return []
  const out: Quarter[] = []
  for (let i = 0; i <= (ey * 4 + eq) - (sy * 4 + sq); i++) {
    const flat = sy * 4 + sq + i
    out.push({ year: Math.floor((flat - 1) / 4), quarter: ((flat - 1) % 4) + 1, label: '' })
  }
  return out.map((q) => ({ ...q, label: `${toFa(q.year)}/${toFa(q.quarter)}` }))
}

export default async function MaterialEstimatesPage({ searchParams }: { searchParams: Promise<{ f?: string }> }) {
  const session = await auth()
  const user = session?.user
  if (!user?.id) redirect('/login')
  if (!can(user, 'P1', 'P9')) redirect('/taskbox')

  const { f } = await searchParams
  const active = OPTIONS.some((o) => o.value === f) ? (f as string) : 'ALL'

  const [settings, materials, unitCount, estimateCount] = await Promise.all([
    db.app_settings.findMany({ where: { key: { in: ['estimate.quarterStart', 'estimate.quarterEnd'] } } }),
    db.materials.findMany({
      orderBy: { title: 'asc' },
      include: { units: true, material_estimates: { include: { material_estimate_quarters: true } } },
    }),
    db.units.count(),
    db.material_estimates.count(),
  ])

  const get = (key: string) => settings.find((s) => s.key === key)?.value
  const quarters = quarterRange(get('estimate.quarterStart'), get('estimate.quarterEnd'))
  const rangeText = quarters.length ? `${quarters[0].label} تا ${quarters[quarters.length - 1].label}` : 'تنظیم‌نشده'

  const data = materials.map((m) => {
    const est = m.material_estimates
    const qty = new Map<string, number>()
    for (const q of est?.material_estimate_quarters ?? []) qty.set(`${q.year}/${q.quarter}`, Number(q.qty))
    const total = [...qty.values()].reduce((a, b) => a + b, 0)
    const cells: Record<string, string> = {
      title: m.title,
      kind: fa(MATERIAL_KIND, m.kind),
      unit: m.units.name,
      price: est?.price ? faMoney(Number(est.price), fa(CURRENCY_FA, est.currency)) : '',
      filled: est ? toFa(qty.size) : '',
      total: est ? faNumber(total, 2) : '',
      updated: est ? faDate(est.updatedAt) : '',
    }
    quarters.forEach((q, i) => {
      const v = qty.get(`${q.year}/${q.quarter}`)
      cells[`q${i}`] = v ? faNumber(v, 2) : ''
    })
    return { id: m.id, cells }
  })

  const shown = active === 'ALL' ? data : data.filter((r) => r.cells.kind === fa(MATERIAL_KIND, active))

  const withEstimate = materials.filter((m) => m.material_estimates).length
  const emptyText =
    materials.length === 0
      ? 'بانک مصالح خالی است — نخست اقلام را در بانک مصالح تعریف کنید'
      : 'قلمی با این فیلتر یافت نشد'

  return (
    <>
      <div className="page-head">
        <h1>برآورد مصالح</h1>
        <p>
          {toFa(materials.length)} قلم در بانک مصالح ({toFa(unitCount)} واحد اندازه‌گیری) — {toFa(estimateCount)} برآورد ثبت‌شده ({' '}
          {toFa(withEstimate)} قلم پوشش‌داده‌شده) — بازهٔ فصلی: {rangeText} ({toFa(quarters.length)} فصل)
        </p>
      </div>

      <ListShell
        baseUrl="/technical/estimates/materials"
        options={OPTIONS}
        active={active}
        searchPlaceholder="جست‌وجوی نام مصالح یا واحد"
        scrollX={760 + quarters.length * 92}
        empty={emptyText}
        columns={[
          { title: 'قلم مصالح', key: 'title', width: 240 },
          { title: 'نوع', key: 'kind', width: 110 },
          { title: 'واحد', key: 'unit', width: 130 },
          { title: 'قیمت', key: 'price', width: 140, align: 'left', mono: true },
          { title: 'جمع برآورد', key: 'total', width: 120, align: 'center', mono: true },
          { title: 'فصل‌های پرشده', key: 'filled', width: 100, align: 'center' },
          { title: 'آخرین به‌روزرسانی', key: 'updated', width: 140, mono: true },
          ...quarters.map((q, i): Column => ({ title: q.label, key: `q${i}`, width: 92, align: 'center', mono: true })),
        ]}
        rows={shown}
      />
    </>
  )
}
