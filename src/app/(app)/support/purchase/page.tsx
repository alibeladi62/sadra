import { auth, can } from '@/lib/auth'
import { redirect } from 'next/navigation'
import { db } from '@/lib/prisma'
import { faDate, faNumber, toFa } from '@/lib/jalali'
import { ListShell, type FilterOption } from '@/components/ui/list-shell'
import type { Row } from '@/components/ui/data-table'
import { ITEM_CLASS, MATERIAL_KIND, PURCHASE_STAGE, stateColor, fa } from '@/lib/labels'

export const dynamic = 'force-dynamic'

/** `special_purchase_requests.mode` رشتهٔ آزاد است؛ مقادیر از `LocationKind` گرفته شده */
const MODE_FA: Record<string, string> = {
  WHOLE_PROJECT: 'کل پروژه',
  PROJECT: 'کل پروژه',
  WHOLE_BLOCK: 'کل بلوک',
  BLOCK: 'کل بلوک',
  FLOOR_IN_BLOCK: 'طبقه در بلوک',
  FLOOR: 'طبقه در بلوک',
}

const OPTIONS: FilterOption[] = [
  { label: 'همه', value: 'ALL' },
  ...Object.entries(PURCHASE_STAGE).map(([value, label]) => ({ value, label })),
]

function placeOf(mode: string, blockCode: string, floorCode: string, scopeLabel: string): string {
  const p = [blockCode, floorCode].filter(Boolean).join(' / ')
  return p || scopeLabel || fa(MODE_FA, mode)
}

export default async function SpecialPurchasePage({ searchParams }: { searchParams: Promise<{ f?: string }> }) {
  const session = await auth()
  const user = session?.user
  if (!user?.id) redirect('/login')
  if (!can(user, 'P1', 'P19')) redirect('/taskbox')
  const { f } = await searchParams

  const [requests, specialMaterials, overSetting] = await Promise.all([
    db.special_purchase_requests.findMany({ orderBy: [{ createdAt: 'desc' }, { createdTime: 'desc' }], take: 300 }),
    db.materials.findMany({ where: { kind: 'SPECIAL' }, orderBy: { title: 'asc' }, include: { units: true } }),
    db.app_settings.findUnique({ where: { key: 'warehouse.overRequestPct' } }),
  ])

  const overPct = Number(overSetting?.value ?? 0)
  const overLabel = Number.isFinite(overPct) && overPct > 0 ? toFa(overPct) : ''

  const active = OPTIONS.some((o) => o.value === f) ? (f as string) : 'ALL'
  const shown = active === 'ALL' ? requests : requests.filter((r) => r.stage === active)

  const rows: Row[] = shown.map((r) => {
    const metreh = Number(r.metrehQty)
    const allowed = Number(r.allowedQty)
    const requested = Number(r.requestedQty)
    const ordered = Number(r.orderedBefore)
    const over = allowed > 0 && requested > allowed
    return {
      id: r.id,
      cells: {
        code: r.code,
        title: r.title,
        place: placeOf(r.mode, r.blockCode, r.floorCode, r.scopeLabel),
        leaf: r.leafCode,
        cls: { text: fa(ITEM_CLASS, r.cls), tone: r.cls === 'EQUIPMENT' ? 'purple' : 'blue' },
        kind: { text: fa(MATERIAL_KIND, r.kind), tone: stateColor(r.kind) },
        unit: r.unit,
        metreh: faNumber(metreh, 2),
        ordered: faNumber(ordered, 2),
        allowed: faNumber(allowed, 2),
        requested: faNumber(requested, 2),
        over: over ? { text: `بیش از سقف ${toFa(Math.round((requested / allowed - 1) * 100))}٪`, tone: 'red' } : { text: 'مطابق سقف', tone: 'green' },
        emergency: r.emergency ? { text: `فوری${r.emergencyReason ? ` — ${r.emergencyReason}` : ''}`, tone: 'red' } : { text: 'عادی', tone: 'default' },
        stage: { text: fa(PURCHASE_STAGE, r.stage), tone: stateColor(r.stage) },
        reject: r.rejectText,
        created: `${r.createdByName} — ${faDate(r.createdAt)}${r.createdTime ? ` · ${toFa(r.createdTime)}` : ''}`,
      },
    }
  })

  const materialRows: Row[] = specialMaterials.map((m) => ({
    id: m.id,
    cells: {
      title: m.title,
      kind: { text: fa(MATERIAL_KIND, m.kind), tone: stateColor(m.kind) },
      unit: m.units.name,
    },
  }))

  const inFlow = requests.filter((r) => r.stage !== 'SUPPORT' && r.stage !== 'RETURNED').length
  const returned = requests.filter((r) => r.stage === 'RETURNED').length

  const head =
    requests.length === 0
      ? `هنوز درخواست خرید کالای خاصی ثبت نشده — ${toFa(specialMaterials.length)} کالای خاص در فهرست مصالح پروژه تعریف شده`
      : `${toFa(requests.length)} درخواست خرید کالای خاص — ${toFa(inFlow)} در جریان تأیید، ${toFa(returned)} عودت‌شده`

  return (
    <>
      <div className="page-head">
        <h1>خرید کالای خاص</h1>
        <p>
          {head}
          {overLabel
            ? ` — سقف درخواست، ${overLabel}٪ بیشتر از مقدار مترهٔ مجاز هر برگه است (تنظیم سامانه: warehouse.overRequestPct)`
            : ''}
        </p>
      </div>

      <ListShell
        baseUrl="/support/purchase"
        options={OPTIONS}
        active={active}
        searchPlaceholder="جست‌وجوی کد، عنوان کالا، بلوک یا برگهٔ متره"
        scrollX={1800}
        empty={
          requests.length === 0
            ? 'هنوز درخواست خرید کالای خاصی ثبت نشده است'
            : 'درخواستی در این مرحله وجود ندارد'
        }
        columns={[
          { title: 'کد', key: 'code', width: 130, mono: true },
          { title: 'عنوان کالا', key: 'title', width: 220 },
          { title: 'محل', key: 'place', width: 150 },
          { title: 'برگهٔ متره', key: 'leaf', width: 120, mono: true },
          { title: 'طبقه', key: 'cls', width: 110 },
          { title: 'نوع', key: 'kind', width: 100 },
          { title: 'واحد', key: 'unit', width: 110 },
          { title: 'متره', key: 'metreh', width: 110, align: 'center' },
          { title: 'خرید قبلی', key: 'ordered', width: 120, align: 'center' },
          { title: 'مجاز', key: 'allowed', width: 110, align: 'center' },
          { title: 'درخواستی', key: 'requested', width: 120, align: 'center' },
          { title: 'سقف', key: 'over', width: 140 },
          { title: 'فوریت', key: 'emergency', width: 150 },
          { title: 'مرحله', key: 'stage', width: 130 },
          { title: 'عودت', key: 'reject', width: 180 },
          { title: 'ثبت', key: 'created', width: 220 },
        ]}
        rows={rows}
      />

      <div className="page-head" style={{ marginTop: 26 }}>
        <h1 style={{ fontSize: 17 }}>کالاهای خاص پروژه</h1>
        <p>
          {toFa(specialMaterials.length)} قلم با نوع «{fa(MATERIAL_KIND, 'SPECIAL')}» — این‌ها از مسیر مترهٔ مصالح به
          درخواست خرید خاص تبدیل می‌شوند
        </p>
      </div>
      <ListShell
        baseUrl="/support/purchase"
        searchPlaceholder="جست‌وجوی نام کالا یا واحد"
        scrollX={600}
        empty="هیچ کالای خاصی در فهرست مصالح ثبت نشده است"
        columns={[
          { title: 'کالا', key: 'title', width: 280 },
          { title: 'نوع', key: 'kind', width: 120 },
          { title: 'واحد', key: 'unit', width: 160 },
        ]}
        rows={materialRows}
      />
    </>
  )
}
