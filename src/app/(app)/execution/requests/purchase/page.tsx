import { auth, can } from '@/lib/auth'
import { redirect } from 'next/navigation'
import { db } from '@/lib/prisma'
import { faDate, faNumber, toFa } from '@/lib/jalali'
import { ListShell, type FilterOption } from '@/components/ui/list-shell'
import type { Row } from '@/components/ui/data-table'
import { MATERIAL_KIND, PURCHASE_STAGE, fa, stateColor } from '@/lib/labels'

export const dynamic = 'force-dynamic'

/**
 * در model `purchase_requests` ستون `status` یک متن ساده است (پیش‌فرض `PENDING`) و enum ندارد؛
 * مقادیرش با همان مرحله‌های خرید ترجمه می‌شود، پس `PENDING` به‌صورت محلی افزوده شده است.
 */
const STATUS_FA: Record<string, string> = { PENDING: 'در انتظار تأیید', ...PURCHASE_STAGE }

/** `purchase_processes.step` — متن آزاد، پیش‌فرض `RECEIVED` */
const PROCESS_FA: Record<string, string> = {
  RECEIVED: 'دریافت شد',
  VENDOR: 'استعلام تأمین‌کننده',
  ORDERED: 'سفارش داده شد',
  DELIVERED: 'تحویل انبار شد',
}

const OPTIONS: FilterOption[] = [
  { label: 'همه', value: 'ALL' },
  { label: STATUS_FA.PENDING, value: 'PENDING' },
  ...Object.entries(PURCHASE_STAGE).map(([value, label]) => ({ label, value })),
]

export default async function PurchaseRequestsPage({ searchParams }: { searchParams: Promise<{ f?: string }> }) {
  const session = await auth()
  const user = session?.user
  if (!user?.id) redirect('/login')
  if (!can(user, 'P1', 'P25')) redirect('/taskbox')
  const { f } = await searchParams

  const rows = await db.purchase_requests.findMany({
    orderBy: { createdAt: 'desc' },
    take: 300,
    include: {
      work_locations: { select: { label: true } },
      purchase_processes: { select: { step: true, vendor: true, shipDate: true } },
    },
  })

  // `purchase_requests.materialId` در schema رابطهٔ تعریف‌شده ندارد، پس الحاق دستی انجام می‌شود
  const materialIds = [...new Set(rows.map((r) => r.materialId).filter((v): v is string => !!v))]
  const materials = await db.materials.findMany({
    where: { id: { in: materialIds } },
    select: { id: true, title: true, kind: true, units: { select: { name: true } } },
  })
  const materialById = new Map(materials.map((m) => [m.id, m]))

  const active = OPTIONS.some((o) => o.value === f) ? (f as string) : 'ALL'
  const shown = active === 'ALL' ? rows : rows.filter((r) => r.status === active)

  const data: Row[] = shown.map((r) => {
    const m = r.materialId ? materialById.get(r.materialId) : undefined
    return {
      id: r.id,
      cells: {
        code: r.id,
        title: m?.title ?? '',
        kind: m ? fa(MATERIAL_KIND, m.kind) : '',
        place: r.work_locations.label,
        qty: faNumber(Number(r.quantity), 2),
        unit: m?.units.name ?? '',
        vendor: r.purchase_processes?.vendor ?? '',
        step: r.purchase_processes ? fa(PROCESS_FA, r.purchase_processes.step) : '',
        status: { text: fa(STATUS_FA, r.status), tone: stateColor(r.status) },
        date: faDate(r.createdAt),
      },
    }
  })

  const pending = rows.filter((r) => r.status === 'PENDING').length
  const inProcess = rows.filter((r) => !!r.purchase_processes).length

  return (
    <>
      <div className="page-head">
        <h1>درخواست خرید</h1>
        <p>
          {toFa(rows.length)} درخواست خرید ثبت‌شده — {toFa(pending)} مورد در انتظار تأیید، {toFa(inProcess)} مورد در
          فرآیند تأمین
        </p>
      </div>

      <ListShell
        baseUrl="/execution/requests/purchase"
        options={OPTIONS}
        active={active}
        searchPlaceholder="جست‌وجوی کد، کالا یا محل"
        scrollX={1300}
        empty="هنوز درخواست خریدی ثبت نشده است"
        columns={[
          { title: 'شناسه', key: 'code', width: 170, mono: true },
          { title: 'کالا / شرح', key: 'title' },
          { title: 'نوع کالا', key: 'kind', width: 110 },
          { title: 'محل', key: 'place', width: 160 },
          { title: 'تعداد', key: 'qty', width: 110, align: 'center', mono: true },
          { title: 'واحد', key: 'unit', width: 100 },
          { title: 'تأمین‌کننده', key: 'vendor', width: 150 },
          { title: 'گامِ فرآیند', key: 'step', width: 150 },
          { title: 'مرحله', key: 'status', width: 140 },
          { title: 'تاریخ', key: 'date', width: 130, mono: true },
        ]}
        rows={data}
      />
    </>
  )
}
