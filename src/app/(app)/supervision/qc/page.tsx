import { auth, can } from '@/lib/auth'
import { redirect } from 'next/navigation'
import { db } from '@/lib/prisma'
import { faDate, faNumber, toFa } from '@/lib/jalali'
import { ListShell, type FilterOption } from '@/components/ui/list-shell'
import type { Row } from '@/components/ui/data-table'
import { GOODS_CARD_STATE, GOODS_SLIP, GOODS_STAGE, MATERIAL_KIND, fa, stateColor } from '@/lib/labels'

export const dynamic = 'force-dynamic'

/** مقادیر `mode` در متن دیتابیس ذخیره می‌شوند؛ enum در schema ندارد — حدس از `LocationKind` */
const MODE_FA: Record<string, string> = {
  WHOLE_PROJECT: 'کل پروژه',
  PROJECT: 'کل پروژه',
  WHOLE_BLOCK: 'کل بلوک',
  BLOCK: 'کل بلوک',
  FLOOR_IN_BLOCK: 'طبقه در بلوک',
  FLOOR: 'طبقه در بلوک',
}

/** `purchase_requests.status` و `purchase_processes.step` در schema رشته‌اند، نه enum */
const PURCHASE_STATE: Record<string, string> = {
  PENDING: 'در انتظار تأمین',
  APPROVED: 'تأییدشده',
  IN_PROGRESS: 'در حال تأمین',
  PURCHASED: 'خریداری‌شده',
  DELIVERED: 'تحویل داده‌شده',
  REJECTED: 'ردشده',
  CANCELLED: 'لغوشده',
}

const PROCESS_STEP: Record<string, string> = {
  RECEIVED: 'دریافت درخواست',
  VENDOR: 'استعلام و انتخاب فروشنده',
  ORDERED: 'سفارش‌گذاری',
  SHIPPED: 'ارسال‌شده',
  DELIVERED: 'تحویل به کارگاه',
  DONE: 'بسته‌شده',
}

const OPTIONS: FilterOption[] = [
  { label: 'همه', value: 'ALL' },
  ...Object.entries(GOODS_STAGE).map(([value, label]) => ({ value, label })),
]

/** رشته‌های Json آزاد (کارت‌های کالا) را بی‌خطر به متن تبدیل می‌کند */
function asList(v: unknown): Record<string, unknown>[] {
  if (!Array.isArray(v)) return []
  return v.filter((x): x is Record<string, unknown> => !!x && typeof x === 'object' && !Array.isArray(x))
}

function txt(v: unknown): string {
  if (typeof v === 'string') return v
  if (typeof v === 'number') return toFa(v)
  return ''
}

function placeOf(mode: string, blockCode: string, floorCode: string, scopeLabel: string): string {
  const place = [blockCode, floorCode].filter(Boolean).join(' / ')
  return place || scopeLabel || fa(MODE_FA, mode)
}

export default async function QcPurchasesPage({ searchParams }: { searchParams: Promise<{ f?: string }> }) {
  const session = await auth()
  const user = session?.user
  if (!user?.id) redirect('/login')
  if (!can(user, 'P1', 'P16')) redirect('/taskbox')
  const { f } = await searchParams

  const [goods, purchases, materials, readsCount, pendingSlips] = await Promise.all([
    db.goods_requests.findMany({
      orderBy: [{ date: 'desc' }, { time: 'desc' }],
      take: 300,
      include: { goods_exits: true, _count: { select: { goods_reads: true } } },
    }),
    db.purchase_requests.findMany({
      orderBy: { createdAt: 'desc' },
      take: 200,
      include: { work_locations: true, purchase_processes: true },
    }),
    db.materials.findMany({ select: { id: true, title: true } }),
    db.goods_reads.count(),
    db.goods_exits.count({ where: { slip: 'PENDING' } }),
  ])

  const materialTitle = new Map(materials.map((m) => [m.id, m.title]))

  const active = OPTIONS.some((o) => o.value === f) ? (f as string) : 'ALL'
  const shownGoods = active === 'ALL' ? goods : goods.filter((g) => g.stage === active)

  const goodsRows: Row[] = shownGoods.map((g) => {
    const cards = asList(g.cards)
    const cardTitles = cards.map((c) => txt(c.title) || txt(c.name)).filter(Boolean).join('، ')
    return {
      id: g.id,
      cells: {
        code: g.code,
        place: placeOf(g.mode, g.blockCode, g.floorCode, g.scopeLabel),
        items: cards.length ? `${toFa(cards.length)} قلم${cardTitles ? ` — ${cardTitles}` : ''}` : '',
        reason: g.reason,
        emergency: g.emergency ? { text: 'فوری', tone: 'red' } : { text: 'عادی', tone: 'default' },
        delivered: g.deliveredQty ? faNumber(g.deliveredQty.toString(), 2) : '',
        handover: g.handover,
        slip: g.goods_exits ? { text: fa(GOODS_SLIP, g.goods_exits.slip), tone: stateColor(g.goods_exits.slip) } : { text: 'بدون حواله', tone: 'default' },
        card: g.goods_exits ? fa(GOODS_CARD_STATE, g.goods_exits.cardState) : '',
        reads: toFa(g._count.goods_reads),
        stage: { text: fa(GOODS_STAGE, g.stage), tone: stateColor(g.stage) },
        created: g.createdByName,
        date: `${faDate(g.date)}${g.time ? ` · ${toFa(g.time)}` : ''}`,
      },
    }
  })

  const purchaseRows: Row[] = purchases.map((p) => ({
    id: p.id,
    cells: {
      place: p.work_locations.label,
      material: p.materialId ? materialTitle.get(p.materialId) ?? p.materialId : '',
      qty: faNumber(p.quantity.toString(), 2),
      status: { text: fa(PURCHASE_STATE, p.status) || p.status, tone: stateColor(p.status) },
      step: p.purchase_processes ? fa(PROCESS_STEP, p.purchase_processes.step) || p.purchase_processes.step : '',
      vendor: p.purchase_processes?.vendor ?? '',
      created: faDate(p.createdAt),
    },
  }))

  const inFlow = goods.filter((g) => g.stage === 'EXPERT' || g.stage === 'SUPERVISOR' || g.stage === 'SUPPORT').length
  const returned = goods.filter((g) => g.stage === 'RETURNED').length

  const head =
    goods.length === 0
      ? `هنوز کارت کنترل کیفیتی ثبت نشده — ${toFa(purchases.length)} درخواست خرید و ${toFa(materials.length)} قلم کالای ثبت‌شده در سامانه`
      : `${toFa(goods.length)} کارت کنترل کیفیت — ${toFa(inFlow)} در جریان بررسی، ${toFa(returned)} عودت‌شده`

  return (
    <>
      <div className="page-head">
        <h1>کنترل کیفیت خرید</h1>
        <p>{head}</p>
      </div>

      <ListShell
        baseUrl="/supervision/qc"
        options={OPTIONS}
        active={active}
        searchPlaceholder="جست‌وجوی کد، محل، علت یا ثبت‌کننده"
        scrollX={1620}
        empty={
          goods.length === 0
            ? 'هیچ کارت کنترل کیفیت کالایی صادر نشده است'
            : 'کارتی در این وضعیت وجود ندارد'
        }
        columns={[
          { title: 'کد کارت', key: 'code', width: 130, mono: true },
          { title: 'محل', key: 'place', width: 150 },
          { title: 'اقلام کالا', key: 'items', width: 240 },
          { title: 'موضوع / علت', key: 'reason', width: 200 },
          { title: 'فوریت', key: 'emergency', width: 90 },
          { title: 'مقدار تحویلی', key: 'delivered', width: 110, align: 'center' },
          { title: 'تحویل‌گیرنده', key: 'handover', width: 130 },
          { title: 'رسید تحویل', key: 'slip', width: 120 },
          { title: 'وضعیت کارت', key: 'card', width: 120 },
          { title: 'بازدید', key: 'reads', width: 80, align: 'center' },
          { title: 'مرحله', key: 'stage', width: 120 },
          { title: 'ثبت‌کننده', key: 'created', width: 140 },
          { title: 'تاریخ', key: 'date', width: 150, mono: true },
        ]}
        rows={goodsRows}
      />

      <div className="page-head" style={{ marginTop: 26 }}>
        <h1 style={{ fontSize: 17 }}>درخواست‌های خرید در جریان</h1>
        <p>
          {toFa(purchases.length)} درخواست خرید دفتر فنی — {toFa(pendingSlips)} رسید تحویل کالا در انتظار تأیید
          {readsCount ? ` — ${toFa(readsCount)} بازدید ثبت‌شده از کارت‌ها` : ''}
        </p>
      </div>
      <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'center', marginBottom: 12 }}>
        <span className="muted">
          نوع کالاها بر پایهٔ بانک مصالح: {fa(MATERIAL_KIND, 'GENERAL')} و {fa(MATERIAL_KIND, 'SPECIAL')}
        </span>
      </div>
      <ListShell
        baseUrl="/supervision/qc"
        searchPlaceholder="جست‌وجوی کالا، محل یا تأمین‌کننده"
        scrollX={1050}
        empty="درخواست خریدی برای کنترل کیفیت ثبت نشده است"
        columns={[
          { title: 'محل کار', key: 'place', width: 190 },
          { title: 'کالا', key: 'material', width: 220 },
          { title: 'مقدار', key: 'qty', width: 110, align: 'center' },
          { title: 'وضعیت', key: 'status', width: 140 },
          { title: 'گام فرایند', key: 'step', width: 180 },
          { title: 'تأمین‌کننده', key: 'vendor', width: 170 },
          { title: 'تاریخ', key: 'created', width: 140, mono: true },
        ]}
        rows={purchaseRows}
      />
    </>
  )
}
