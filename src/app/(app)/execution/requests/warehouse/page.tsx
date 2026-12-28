import { auth, can } from '@/lib/auth'
import { redirect } from 'next/navigation'
import { db } from '@/lib/prisma'
import { faDate, faNumber, toFa } from '@/lib/jalali'
import { ListShell, type FilterOption } from '@/components/ui/list-shell'
import type { Row } from '@/components/ui/data-table'
import { GOODS_STAGE, fa, stateColor } from '@/lib/labels'

export const dynamic = 'force-dynamic'

/**
 * `warehouse_requests.status` در schema یک ستون متنی است (بدون enum)؛ تنها مقدار `PENDING`
 * (پیش‌فرض DDL) قطعی است و بقیه از واژگان جریان خروج کالا گرفته شده‌اند.
 */
const STAGE_FA: Record<string, string> = { PENDING: 'در انتظار تأیید', ...GOODS_STAGE }

const OPTIONS: FilterOption[] = [
  { label: 'همه', value: 'ALL' },
  ...Object.entries(STAGE_FA).map(([value, label]) => ({ label, value })),
]

export default async function WarehouseRequestsPage({ searchParams }: { searchParams: Promise<{ f?: string }> }) {
  const session = await auth()
  const user = session?.user
  if (!user?.id) redirect('/login')
  if (!can(user, 'P1', 'P26')) redirect('/taskbox')
  const { f } = await searchParams

  const rows = await db.warehouse_requests.findMany({
    orderBy: { createdAt: 'desc' },
    take: 300,
    include: {
      work_locations: { select: { label: true } },
      warehouse_exits: { select: { deliveryPlace: true, actualQty: true } },
      contracts: { select: { contractNo: true } },
      warehouse_request_items: {
        select: {
          qty: true,
          material_measures: { select: { materials: { select: { title: true } }, units: { select: { name: true } } } },
        },
      },
    },
  })

  const active = OPTIONS.some((o) => o.value === f) ? (f as string) : 'ALL'
  const shown = active === 'ALL' ? rows : rows.filter((r) => r.status === active)

  const data: Row[] = shown.map((r) => {
    const items = r.warehouse_request_items
    const titles = items.map((i) => i.material_measures.materials.title).filter(Boolean)
    const units = [...new Set(items.map((i) => i.material_measures.units.name).filter(Boolean))]
    const totalQty = items.reduce((sum, i) => sum + Number(i.qty), 0)
    return {
      id: r.id,
      cells: {
        code: r.id,
        goods: titles.join('، '),
        qty: faNumber(totalQty, 2),
        unit: units.join('، '),
        place: r.warehouse_exits?.deliveryPlace || r.work_locations.label,
        contract: r.contracts?.contractNo ?? '',
        note: r.note ?? '',
        urgent: r.emergency ? { text: 'فوری', tone: 'orange' } : '',
        status: { text: fa(STAGE_FA, r.status), tone: stateColor(r.status) },
        date: faDate(r.createdAt),
      },
    }
  })

  const pending = rows.filter((r) => r.status === 'PENDING').length
  const delivered = rows.filter((r) => !!r.warehouse_exits).length
  const urgent = rows.filter((r) => r.emergency).length

  return (
    <>
      <div className="page-head">
        <h1>درخواست کالا از انبار</h1>
        <p>
          {toFa(rows.length)} درخواست کالا ثبت‌شده — {toFa(pending)} مورد در انتظار تأیید، {toFa(delivered)} مورد خروج
          انبار خورد ({toFa(urgent)} مورد فوری)
        </p>
      </div>

      <ListShell
        baseUrl="/execution/requests/warehouse"
        options={OPTIONS}
        active={active}
        searchPlaceholder="جست‌وجوی کد، کالا یا محل تحویل"
        scrollX={1300}
        empty="هنوز درخواست کالایی از انبار ثبت نشده است"
        columns={[
          { title: 'شناسه', key: 'code', width: 170, mono: true },
          { title: 'کالا / شرح', key: 'goods' },
          { title: 'مقدار', key: 'qty', width: 110, align: 'center', mono: true },
          { title: 'واحد', key: 'unit', width: 120 },
          { title: 'محل تحویل', key: 'place', width: 170 },
          { title: 'عقد', key: 'contract', width: 140, mono: true },
          { title: 'یادداشت', key: 'note', width: 180 },
          { title: 'اولویت', key: 'urgent', width: 90 },
          { title: 'مرحله', key: 'status', width: 140 },
          { title: 'تاریخ', key: 'date', width: 130, mono: true },
        ]}
        rows={data}
      />
    </>
  )
}
