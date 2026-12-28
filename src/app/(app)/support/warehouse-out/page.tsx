import { auth, can } from '@/lib/auth'
import { redirect } from 'next/navigation'
import { db } from '@/lib/prisma'
import { faDate, faNumber, toFa } from '@/lib/jalali'
import { ListShell, type FilterOption } from '@/components/ui/list-shell'
import type { Row } from '@/components/ui/data-table'
import { MATERIAL_KIND, stateColor, fa } from '@/lib/labels'

export const dynamic = 'force-dynamic'

/** `warehouse_requests.status` رشتهٔ آزاد است (پیش‌فرض "PENDING")؛ enum در schema ندارد */
const REQ_STATE: Record<string, string> = {
  PENDING: 'در انتظار تأیید',
  APPROVED: 'تأییدشده',
  REJECTED: 'ردشده',
  ISSUED: 'حواله شد',
  DONE: 'تکمیل‌شده',
  CANCELLED: 'لغوشده',
}

const OPTIONS: FilterOption[] = [
  { label: 'همه', value: 'ALL' },
  { label: 'در انتظار تأیید', value: 'PENDING' },
  { label: 'تأییدشده', value: 'APPROVED' },
  { label: 'حواله‌شده از انبار', value: 'ISSUED' },
  { label: 'ردشده', value: 'REJECTED' },
  { label: 'فوری', value: 'EMERGENCY' },
]

function shortRef(id: string): string {
  return `#${id.slice(-6)}`
}

export default async function WarehouseOutPage({ searchParams }: { searchParams: Promise<{ f?: string }> }) {
  const session = await auth()
  const user = session?.user
  if (!user?.id) redirect('/login')
  if (!can(user, 'P1', 'P21')) redirect('/taskbox')
  const { f } = await searchParams

  const [requests, materials, settings, exitsCount] = await Promise.all([
    db.warehouse_requests.findMany({
      orderBy: { createdAt: 'desc' },
      take: 300,
      include: {
        contracts: { include: { contractors: true } },
        work_locations: true,
        warehouse_exits: { include: { warehouse_stock: { include: { materials: true } } } },
        warehouse_request_items: { include: { material_measures: { include: { materials: true } } } },
      },
    }),
    db.materials.findMany({ orderBy: { title: 'asc' }, include: { units: true, warehouse_stock: true } }),
    db.warehouse_settings.findFirst(),
    db.warehouse_exits.count(),
  ])

  const stateOf = (r: (typeof requests)[number]) => (r.warehouse_exits ? 'ISSUED' : r.status)

  const active = OPTIONS.some((o) => o.value === f) ? (f as string) : 'ALL'
  const shown =
    active === 'ALL'
      ? requests
      : active === 'EMERGENCY'
        ? requests.filter((r) => r.emergency)
        : requests.filter((r) => stateOf(r) === active)

  const rows: Row[] = shown.map((r) => {
    const items = r.warehouse_request_items
    const totalQty = items.reduce((s, i) => s + Number(i.qty), 0)
    const titles = items
      .map((i) => i.material_measures?.materials?.title)
      .filter((x): x is string => !!x)
      .slice(0, 3)
      .join('، ')
    const ct = r.contracts?.contractors
    return {
      id: r.id,
      cells: {
        ref: shortRef(r.id),
        location: r.work_locations.label,
        contract: r.contracts?.contractNo ?? '',
        contractor: ct ? ct.companyName || [ct.firstName, ct.lastName].filter(Boolean).join(' ') : '',
        items: items.length ? `${toFa(items.length)} قلم${titles ? ` — ${titles}${items.length > 3 ? '…' : ''}` : ''}` : '',
        reqQty: items.length ? faNumber(totalQty, 2) : '',
        exitQty: r.warehouse_exits ? faNumber(r.warehouse_exits.actualQty.toString(), 2) : '',
        exitMaterial: r.warehouse_exits?.warehouse_stock?.materials?.title ?? '',
        deliveryPlace: r.warehouse_exits?.deliveryPlace ?? '',
        note: r.note ?? '',
        emergency: r.emergency ? { text: 'فوری', tone: 'red' } : { text: 'عادی', tone: 'default' },
        status: { text: fa(REQ_STATE, stateOf(r)) || stateOf(r), tone: stateColor(stateOf(r)) },
        created: faDate(r.createdAt),
      },
    }
  })

  const stockRows: Row[] = materials.map((m) => ({
    id: m.id,
    cells: {
      title: m.title,
      cls: { text: fa(MATERIAL_KIND, m.kind), tone: stateColor(m.kind) },
      unit: m.units.name,
      qty: m.warehouse_stock ? faNumber(m.warehouse_stock.quantity.toString(), 2) : '۰',
      unlimited:
        m.warehouse_stock?.unlimited || settings?.unlimited.includes(m.id)
          ? { text: 'موجودی نامحدود', tone: 'green' }
          : { text: '', tone: 'default' },
    },
  }))

  const openReqs = requests.filter((r) => !r.warehouse_exits && r.status === 'PENDING').length
  const head =
    requests.length === 0
      ? `هیچ درخواست خروج کالایی ثبت نشده — ${toFa(exitsCount)} حوالهٔ خروج و ${toFa(materials.length)} قلم کالای تعریف‌شده در سامانه`
      : `${toFa(requests.length)} درخواست کالا از انبار — ${toFa(openReqs)} در انتظار تأیید، ${toFa(exitsCount)} حوالهٔ خروج`

  return (
    <>
      <div className="page-head">
        <h1>خروج کالا از انبار</h1>
        <p>
          {head}
          {settings ? ` — کنترل موجودی ${settings.stockControl ? 'فعال' : 'غیرفعال'}` : ''}
          {settings?.unlimited.length ? ` · ${toFa(settings.unlimited.length)} کالای با موجودی نامحدود` : ''}
        </p>
      </div>

      <ListShell
        baseUrl="/support/warehouse-out"
        options={OPTIONS}
        active={active}
        searchPlaceholder="جست‌وجوی محل کار، عقد، پیمانکار یا کالا"
        scrollX={1650}
        empty={
          requests.length === 0
            ? 'هنوز درخواست خروج کالایی از انبار ثبت نشده است'
            : 'درخواستی در این وضعیت وجود ندارد'
        }
        columns={[
          { title: 'شناسه', key: 'ref', width: 100, mono: true },
          { title: 'محل کار', key: 'location', width: 180 },
          { title: 'اقلام درخواستی', key: 'items', width: 260 },
          { title: 'مقدار درخواستی', key: 'reqQty', width: 120, align: 'center' },
          { title: 'مقدار خروج', key: 'exitQty', width: 120, align: 'center' },
          { title: 'کالای حواله‌شده', key: 'exitMaterial', width: 170 },
          { title: 'محل تحویل', key: 'deliveryPlace', width: 160 },
          { title: 'عقد', key: 'contract', width: 140, mono: true },
          { title: 'پیمانکار', key: 'contractor', width: 170 },
          { title: 'یادداشت', key: 'note', width: 180 },
          { title: 'فوریت', key: 'emergency', width: 90 },
          { title: 'وضعیت', key: 'status', width: 140 },
          { title: 'تاریخ', key: 'created', width: 130, mono: true },
        ]}
        rows={rows}
      />

      <div className="page-head" style={{ marginTop: 26 }}>
        <h1 style={{ fontSize: 17 }}>موجودی قابل خروج</h1>
        <p>
          {toFa(materials.length)} قلم کالا در فهرست مصالح —{' '}
          {toFa(materials.filter((m) => Number(m.warehouse_stock?.quantity ?? 0) > 0).length)} قلم با موجودی مثبت
        </p>
      </div>
      <ListShell
        baseUrl="/support/warehouse-out"
        searchPlaceholder="جست‌وجوی نام کالا یا واحد"
        scrollX={800}
        empty="موجودی انبار خالی است — برای خروج کالا، ابتدا رسید ورود ثبت کنید"
        columns={[
          { title: 'کالا', key: 'title', width: 260 },
          { title: 'نوع', key: 'cls', width: 120 },
          { title: 'واحد', key: 'unit', width: 140 },
          { title: 'موجودی', key: 'qty', width: 130, align: 'center' },
          { title: 'وضعیت کنترل', key: 'unlimited', width: 170 },
        ]}
        rows={stockRows}
      />
    </>
  )
}
