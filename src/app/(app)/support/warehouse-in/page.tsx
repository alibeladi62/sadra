import { auth, can } from '@/lib/auth'
import { redirect } from 'next/navigation'
import { db } from '@/lib/prisma'
import { faDate, faMoney, faNumber, toFa } from '@/lib/jalali'
import { ListShell, type FilterOption } from '@/components/ui/list-shell'
import type { Row } from '@/components/ui/data-table'
import { ITEM_CLASS, MATERIAL_KIND, stateColor, fa } from '@/lib/labels'

export const dynamic = 'force-dynamic'

const OPTIONS: FilterOption[] = [
  { label: 'همه', value: 'ALL' },
  { label: fa(MATERIAL_KIND, 'GENERAL'), value: 'GENERAL' },
  { label: fa(MATERIAL_KIND, 'SPECIAL'), value: 'SPECIAL' },
  { label: fa(ITEM_CLASS, 'MATERIAL'), value: 'MATERIAL' },
  { label: fa(ITEM_CLASS, 'EQUIPMENT'), value: 'EQUIPMENT' },
]

export default async function WarehouseInPage({ searchParams }: { searchParams: Promise<{ f?: string }> }) {
  const session = await auth()
  const user = session?.user
  if (!user?.id) redirect('/login')
  if (!can(user, 'P1', 'P20')) redirect('/taskbox')
  const { f } = await searchParams

  const [receipts, entries, bank, settings, stockCount] = await Promise.all([
    db.warehouse_receipts.findMany({ orderBy: [{ date: 'desc' }, { time: 'desc' }], take: 300 }),
    db.warehouse_entries.findMany({
      orderBy: { createdAt: 'desc' },
      take: 200,
      include: { warehouse_stock: { include: { materials: { include: { units: true } } } } },
    }),
    db.material_bank_items.findMany({ orderBy: { order: 'asc' } }),
    db.warehouse_settings.findFirst(),
    db.warehouse_stock.count({ where: { quantity: { gt: 0 } } }),
  ])

  const active = OPTIONS.some((o) => o.value === f) ? (f as string) : 'ALL'
  const shown =
    active === 'ALL'
      ? receipts
      : active === 'MATERIAL' || active === 'EQUIPMENT'
        ? receipts.filter((r) => r.cls === active)
        : receipts.filter((r) => r.kind === active)

  const rows: Row[] = shown.map((r) => ({
    id: r.id,
    cells: {
      code: r.code,
      title: r.title,
      cls: { text: fa(ITEM_CLASS, r.cls), tone: r.cls === 'EQUIPMENT' ? 'purple' : 'blue' },
      kind: { text: fa(MATERIAL_KIND, r.kind), tone: stateColor(r.kind) },
      unit: r.unit,
      qty: faNumber(r.qty.toString(), 2),
      supplier: r.supplier,
      receiver: r.receiver,
      location: r.location,
      purchaseCode: r.purchaseCode ?? '',
      price: r.purchasePrice ? faMoney(r.purchasePrice.toString()) : '',
      note: r.note,
      created: r.createdByName,
      date: `${faDate(r.date)}${r.time ? ` · ${toFa(r.time)}` : ''}`,
    },
  }))

  const bankRows: Row[] = bank
    .filter((b) => (active === 'ALL' ? true : active === 'MATERIAL' || active === 'EQUIPMENT' ? b.cls === active : b.kind === active))
    .map((b) => ({
      id: b.id,
      cells: {
        title: b.title,
        cls: { text: fa(ITEM_CLASS, b.cls), tone: b.cls === 'EQUIPMENT' ? 'purple' : 'blue' },
        kind: { text: fa(MATERIAL_KIND, b.kind), tone: stateColor(b.kind) },
        unit: b.unit,
        order: toFa(b.order),
      },
    }))

  const entryRows: Row[] = entries.map((e) => ({
    id: e.id,
    cells: {
      material: e.warehouse_stock?.materials?.title ?? '',
      unit: e.warehouse_stock?.materials?.units?.name ?? '',
      kind: { text: fa(MATERIAL_KIND, e.kind), tone: stateColor(e.kind) },
      qty: faNumber(e.quantity.toString(), 2),
      process: e.processId ? 'از فرایند خرید' : 'ورود دستی',
      created: faDate(e.createdAt),
    },
  }))

  const totalQty = receipts.reduce((s, r) => s + Number(r.qty), 0)
  const head =
    receipts.length === 0
      ? `هیچ رسید ورودی ثبت نشده — ${toFa(bank.length)} قلم در بانک کالای انبار و ${toFa(stockCount)} قلم موجودی فعلی`
      : `${toFa(receipts.length)} رسید ورود — ${faNumber(totalQty, 2)} واحد کالای وارده`

  return (
    <>
      <div className="page-head">
        <h1>ورود کالا به انبار</h1>
        <p>
          {head}
          {settings ? ` — کنترل موجودی ${settings.stockControl ? 'فعال' : 'غیرفعال'} است` : ''}
        </p>
      </div>

      <ListShell
        baseUrl="/support/warehouse-in"
        options={OPTIONS}
        active={active}
        searchPlaceholder="جست‌وجوی کد رسید، کالا، تأمین‌کننده یا تحویل‌گیرنده"
        scrollX={1600}
        empty={receipts.length === 0 ? 'هنوز کالایی به انبار وارد نشده است' : 'رسیدی در این دسته وجود ندارد'}
        columns={[
          { title: 'کد رسید', key: 'code', width: 130, mono: true },
          { title: 'عنوان کالا', key: 'title', width: 220 },
          { title: 'طبقه', key: 'cls', width: 110 },
          { title: 'نوع', key: 'kind', width: 100 },
          { title: 'واحد', key: 'unit', width: 110 },
          { title: 'مقدار', key: 'qty', width: 110, align: 'center' },
          { title: 'تأمین‌کننده', key: 'supplier', width: 170 },
          { title: 'تحویل‌گیرنده', key: 'receiver', width: 150 },
          { title: 'محل انبار', key: 'location', width: 130 },
          { title: 'کد خرید', key: 'purchaseCode', width: 130, mono: true },
          { title: 'قیمت', key: 'price', width: 150 },
          { title: 'یادداشت', key: 'note', width: 200 },
          { title: 'ثبت‌کننده', key: 'created', width: 140 },
          { title: 'تاریخ', key: 'date', width: 150, mono: true },
        ]}
        rows={rows}
      />

      <div className="page-head" style={{ marginTop: 26 }}>
        <h1 style={{ fontSize: 17 }}>ورودهای سیستمی از فرایند خرید</h1>
        <p>
          {toFa(entries.length)} ورود ثبت‌شده در موجودی — هر ردیف به یک فرایند خرید یا ورود دستی متصل است
        </p>
      </div>
      <ListShell
        baseUrl="/support/warehouse-in"
        searchPlaceholder="جست‌وجوی نام کالا یا واحد"
        scrollX={850}
        empty="هنوز ورود سیستمی به موجودی انبار انجام نشده است"
        columns={[
          { title: 'کالا', key: 'material', width: 240 },
          { title: 'واحد', key: 'unit', width: 130 },
          { title: 'نوع', key: 'kind', width: 110 },
          { title: 'مقدار', key: 'qty', width: 120, align: 'center' },
          { title: 'منبع', key: 'process', width: 160 },
          { title: 'تاریخ', key: 'created', width: 150, mono: true },
        ]}
        rows={entryRows}
      />

      <div className="page-head" style={{ marginTop: 26 }}>
        <h1 style={{ fontSize: 17 }}>بانک کالاهای انبار</h1>
        <p>
          {toFa(bank.length)} قلم کالا با واحد تعریف‌شده — منبع پر کردن رسید ورود و حوالهٔ خروج
        </p>
      </div>
      <ListShell
        baseUrl="/support/warehouse-in"
        options={OPTIONS}
        active={active}
        searchPlaceholder="جست‌وجوی نام کالا یا واحد"
        scrollX={700}
        empty="بانک کالای انبار خالی است"
        columns={[
          { title: 'عنوان قلم', key: 'title', width: 280 },
          { title: 'طبقه', key: 'cls', width: 120 },
          { title: 'نوع', key: 'kind', width: 110 },
          { title: 'واحد', key: 'unit', width: 150 },
          { title: 'ترتیب', key: 'order', width: 90, align: 'center' },
        ]}
        rows={bankRows}
      />
    </>
  )
}
