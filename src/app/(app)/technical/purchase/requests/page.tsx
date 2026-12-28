import { auth, can } from '@/lib/auth'
import { redirect } from 'next/navigation'
import { db } from '@/lib/prisma'
import { faDate, faNumber, toFa } from '@/lib/jalali'
import { ListShell, type FilterOption } from '@/components/ui/list-shell'
import { fa, ITEM_CLASS, LOCATION_KIND, MATERIAL_KIND, PURCHASE_STAGE, stateColor } from '@/lib/labels'

export const dynamic = 'force-dynamic'

/** `special_purchase_requests.mode` و `purchase_requests.status` رشتهٔ آزادند (enum ندارند) */
const MODE_FA: Record<string, string> = {
  BLOCK: 'پایهٔ بلوک',
  FLOOR: 'پایهٔ طبقه',
  PROJECT: 'کل پروژه',
  WHOLE_BLOCK: 'کل بلوک',
  WHOLE_PROJECT: 'کل پروژه',
}

const REQ_STATUS_FA: Record<string, string> = {
  PENDING: 'در انتظار',
  APPROVED: 'تأییدشده',
  REJECTED: 'ردشده',
  DONE: 'تحویل‌شده',
  CANCELLED: 'لغوشده',
  RETURNED: 'عودت',
}

/** `purchase_processes.step` — مقدار پیش‌فرض schema برابر RECEIVED */
const STEP_FA: Record<string, string> = {
  RECEIVED: 'دریافت درخواست',
  ORDERED: 'سفارش ثبت‌شده',
  SHIPPED: 'ارسال‌شده',
  DELIVERED: 'تحویل انبار',
  CLOSED: 'بسته‌شده',
  CANCELLED: 'لغوشده',
}

const STAGE_OPTIONS: FilterOption[] = [
  { label: 'همهٔ مراحل', value: 'ALL' },
  { label: fa(PURCHASE_STAGE, 'EMERGENCY'), value: 'EMERGENCY' },
  { label: fa(PURCHASE_STAGE, 'TECH_EXPERT'), value: 'TECH_EXPERT' },
  { label: fa(PURCHASE_STAGE, 'TECH_MANAGER'), value: 'TECH_MANAGER' },
  { label: fa(PURCHASE_STAGE, 'DEPUTY'), value: 'DEPUTY' },
  { label: fa(PURCHASE_STAGE, 'SUPPORT'), value: 'SUPPORT' },
  { label: fa(PURCHASE_STAGE, 'RETURNED'), value: 'RETURNED' },
]

type Built = { id: string; stageKey: string; cells: Record<string, string | { text: string; tone?: string }> }

export default async function TechnicalPurchaseRequestsPage({ searchParams }: { searchParams: Promise<{ f?: string }> }) {
  const session = await auth()
  const user = session?.user
  if (!user?.id) redirect('/login')
  if (!can(user, 'P1', 'P13')) redirect('/taskbox')

  const { f } = await searchParams

  const [special, general, materials, processCount, stageCounts] = await Promise.all([
    db.special_purchase_requests.findMany({
      orderBy: [{ createdAt: 'desc' }, { createdTime: 'desc' }],
      take: 300,
      include: { users: { select: { firstName: true, lastName: true } } },
    }),
    db.purchase_requests.findMany({
      orderBy: { createdAt: 'desc' },
      take: 300,
      include: { work_locations: true, purchase_processes: true },
    }),
    db.materials.findMany({ select: { id: true, title: true, units: { select: { name: true } } } }),
    db.purchase_processes.count(),
    db.special_purchase_requests.groupBy({ by: ['stage'], _count: { _all: true } }),
  ])

  const materialOf = new Map(materials.map((m) => [m.id, { title: m.title, unit: m.units.name }]))

  const specialRows: Built[] = special.map((r) => ({
    id: r.id,
    stageKey: r.stage,
    cells: {
      code: r.code,
      flow: { text: 'خرید خاص', tone: 'purple' },
      title: r.title,
      place: [r.blockCode, r.floorCode].filter(Boolean).join(' / ') || r.scopeLabel,
      leaf: r.leafCode,
      cls: fa(ITEM_CLASS, r.cls),
      kind: fa(MATERIAL_KIND, r.kind),
      mode: fa(MODE_FA, r.mode),
      unit: r.unit,
      metrehQty: faNumber(Number(r.metrehQty), 2),
      orderedBefore: faNumber(Number(r.orderedBefore), 2),
      allowedQty: faNumber(Number(r.allowedQty), 2),
      requestedQty: faNumber(Number(r.requestedQty), 2),
      emergency: r.emergency ? { text: r.emergencyReason || 'فوری', tone: 'red' } : { text: 'عادی', tone: 'default' },
      stage: { text: fa(PURCHASE_STAGE, r.stage), tone: stateColor(r.stage) },
      step: '',
      revision: toFa(r.revision),
      person: r.createdByName || `${r.users.firstName} ${r.users.lastName}`,
      vendor: '',
      ship: '',
      note: '',
      reject: r.rejectText,
      when: `${faDate(r.createdAt)}${r.createdTime ? ` · ${toFa(r.createdTime)}` : ''}`,
    },
  }))

  const generalRows: Built[] = general.map((r) => {
    const mat = r.materialId ? materialOf.get(r.materialId) : undefined
    const proc = r.purchase_processes
    return {
      id: r.id,
      stageKey: r.status,
      cells: {
        code: r.id,
        flow: { text: 'خرید عمومی', tone: 'blue' },
        title: mat?.title ?? (r.materialId ? `شناسهٔ کالای ${r.materialId}` : '—'),
        place: r.work_locations.label,
        leaf: '',
        cls: '',
        kind: '',
        mode: fa(LOCATION_KIND, r.work_locations.kind),
        unit: mat?.unit ?? '',
        metrehQty: '',
        orderedBefore: '',
        allowedQty: '',
        requestedQty: faNumber(Number(r.quantity), 2),
        emergency: '',
        stage: { text: fa(REQ_STATUS_FA, r.status), tone: stateColor(r.status) },
        step: proc ? { text: fa(STEP_FA, proc.step), tone: stateColor(proc.step) } : '',
        revision: '',
        person: '',
        vendor: proc?.vendor ?? '',
        ship: proc?.shipDate ? faDate(proc.shipDate) : '',
        note: proc?.notes ?? '',
        reject: '',
        when: faDate(r.createdAt),
      },
    }
  })

  const all = [...specialRows, ...generalRows]
  // مرحله‌های درخواست عمومی از خود داده‌ها ساخته می‌شود (فیلد رشتهٔ آزاد است)
  const options: FilterOption[] = [
    ...STAGE_OPTIONS,
    ...[...new Set(generalRows.map((r) => r.stageKey))].filter((k) => !STAGE_OPTIONS.some((o) => o.value === k)).map((k) => ({
      label: `عمومی: ${fa(REQ_STATUS_FA, k)}`,
      value: k,
    })),
  ]
  const active = options.some((o) => o.value === f) ? (f as string) : 'ALL'
  const shown = active === 'ALL' ? all : all.filter((r) => r.stageKey === active)

  const atExpert = stageCounts.find((s) => s.stage === 'TECH_EXPERT')?._count._all ?? 0
  const atManager = stageCounts.find((s) => s.stage === 'TECH_MANAGER')?._count._all ?? 0
  const returned = stageCounts.find((s) => s.stage === 'RETURNED')?._count._all ?? 0
  const emergencies = special.filter((r) => r.emergency).length

  return (
    <>
      <div className="page-head">
        <h1>درخواست‌های خرید</h1>
        <p>
          رسیدگی دفتر فنی — {toFa(special.length)} درخواست خرید خاص ({toFa(atExpert)} در صف کارشناس فنی، {toFa(atManager)} نزد مدیر فنی،{' '}
          {toFa(returned)} عودت‌شده، {toFa(emergencies)} فوری) و {toFa(general.length)} درخواست عمومی با {toFa(processCount)} فرایند تأمین
        </p>
      </div>

      <ListShell
        baseUrl="/technical/purchase/requests"
        options={options}
        active={active}
        searchPlaceholder="جست‌وجوی کد، عنوان قلم یا محل"
        scrollX={2900}
        empty={
          all.length === 0
            ? `هنوز درخواست خریدی ثبت نشده است — بانک مصالح با ${toFa(materials.length)} قلم آمادهٔ ارجاع است`
            : 'موردی با این مرحله یافت نشد'
        }
        columns={[
          { title: 'کد', key: 'code', width: 150, mono: true },
          { title: 'جریان', key: 'flow', width: 120 },
          { title: 'عنوان قلم', key: 'title', width: 210 },
          { title: 'محل', key: 'place', width: 160, mono: true },
          { title: 'کد برگ', key: 'leaf', width: 120, mono: true },
          { title: 'طبقه', key: 'cls', width: 100 },
          { title: 'نوع', key: 'kind', width: 90 },
          { title: 'پایه', key: 'mode', width: 120 },
          { title: 'واحد', key: 'unit', width: 110 },
          { title: 'متره', key: 'metrehQty', width: 100, align: 'center', mono: true },
          { title: 'خرید قبلی', key: 'orderedBefore', width: 110, align: 'center', mono: true },
          { title: 'سقف مجاز', key: 'allowedQty', width: 110, align: 'center', mono: true },
          { title: 'مقدار درخواستی', key: 'requestedQty', width: 130, align: 'center', mono: true },
          { title: 'اولویت', key: 'emergency', width: 130 },
          { title: 'مرحلهٔ رسیدگی', key: 'stage', width: 140 },
          { title: 'مرحلهٔ فرایند تأمین', key: 'step', width: 150 },
          { title: 'نسخه', key: 'revision', width: 80, align: 'center' },
          { title: 'ثبت‌کننده', key: 'person', width: 150 },
          { title: 'تأمین‌کننده', key: 'vendor', width: 150 },
          { title: 'تاریخ ارسال', key: 'ship', width: 140, mono: true },
          { title: 'یادداشت تأمین', key: 'note', width: 180 },
          { title: 'متن عودت', key: 'reject', width: 180 },
          { title: 'زمان ثبت', key: 'when', width: 170, mono: true },
        ]}
        rows={shown.map((r) => ({ id: r.id, cells: r.cells }))}
      />
    </>
  )
}
