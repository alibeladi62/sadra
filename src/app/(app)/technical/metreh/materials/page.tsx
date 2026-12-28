import { auth, can } from '@/lib/auth'
import { redirect } from 'next/navigation'
import { db } from '@/lib/prisma'
import { faDate, faNumber, toFa } from '@/lib/jalali'
import { ListShell, type FilterOption } from '@/components/ui/list-shell'
import { fa, MATERIAL_KIND } from '@/lib/labels'

export const dynamic = 'force-dynamic'

/** `metreh_cards.mode` رشتهٔ آزاد است (enum در schema ندارد) */
const MODE_FA: Record<string, string> = {
  BLOCK: 'پایهٔ بلوک',
  FLOOR: 'پایهٔ طبقه',
  PROJECT: 'کل پروژه',
  WHOLE_BLOCK: 'کل بلوک',
  WHOLE_PROJECT: 'کل پروژه',
}

/** `templateState` هم رشتهٔ آزاد؛ مقادیر شناخته‌شده از نام‌گذاری الگوها */
const TEMPLATE_STATE_FA: Record<string, string> = {
  NONE: 'بدون الگو',
  APPLIED: 'از الگو',
  EDITED: 'ویرایش‌شده',
  MANUAL: 'دستی',
}

const OPTIONS: FilterOption[] = [
  { label: 'همهٔ اقلام', value: 'ALL' },
  { label: 'عمومی', value: 'GENERAL' },
  { label: 'خاص', value: 'SPECIAL' },
]

export default async function MetrehMaterialsPage({ searchParams }: { searchParams: Promise<{ f?: string }> }) {
  const session = await auth()
  const user = session?.user
  if (!user?.id) redirect('/login')
  if (!can(user, 'P1', 'P7')) redirect('/taskbox')

  const { f } = await searchParams
  const active = OPTIONS.some((o) => o.value === f) ? (f as string) : 'ALL'

  const [cards, bankMaterials, measures, equipment] = await Promise.all([
    db.metreh_cards.findMany({
      where: { cls: 'MATERIAL' },
      orderBy: [{ createdAt: 'desc' }, { createdTime: 'desc' }],
      take: 300,
    }),
    db.materials.findMany({ select: { title: true }, orderBy: { title: 'asc' } }),
    db.material_measures.count(),
    db.metreh_cards.count({ where: { cls: 'EQUIPMENT' } }),
  ])

  const data = cards.map((c) => ({
    id: c.id,
    cells: {
      place: [c.blockCode, c.floorCode].filter(Boolean).join(' / ') || c.location,
      leaf: c.leafCode,
      phase: [c.phase, c.sub].filter(Boolean).join(' › '),
      task: c.task,
      title: c.title,
      kind: { text: fa(MATERIAL_KIND, c.kind), tone: c.kind === 'SPECIAL' ? 'purple' : 'default' },
      unit: c.unit,
      qty: faNumber(Number(c.qty), 2),
      mode: fa(MODE_FA, c.mode),
      template: c.templateKey ?? '',
      templateState: fa(TEMPLATE_STATE_FA, c.templateState),
      person: c.createdByName,
      when: `${faDate(c.createdAt)}${c.createdTime ? ` · ${toFa(c.createdTime)}` : ''}`,
    },
  }))

  const shown = active === 'ALL' ? data : data.filter((r) => r.cells.kind.text === fa(MATERIAL_KIND, active))

  const bankTitles = new Set(bankMaterials.map((m) => m.title.trim()))
  const bankCovered = new Set(cards.filter((c) => bankTitles.has(c.title.trim())).map((c) => c.title.trim())).size
  const totalQty = cards.reduce((a, c) => a + Number(c.qty), 0)
  const emptyText =
    cards.length === 0
      ? `هنوز کارت مترهٔ مصالحی ثبت نشده است — بانک مصالح با ${toFa(bankMaterials.length)} قلم و ${toFa(measures)} اندازه آمادهٔ ورود است`
      : 'کارتری با این فیلتر یافت نشد'

  return (
    <>
      <div className="page-head">
        <h1>مترهٔ مصالح</h1>
        <p>
          {toFa(cards.length)} کارت مترهٔ مصالح با مجموع {faNumber(totalQty, 2)} واحد اندازه‌گیری — از {toFa(bankMaterials.length)} قلم بانک مصالح،{' '}
          {toFa(bankCovered)} قلم کارت دارد — {toFa(measures)} اندازهٔ مصالح ثبت‌شده
          {equipment > 0 ? ` · ${toFa(equipment)} کارت تجهیزات در این جدول کنار گذاشته شده` : ''}
        </p>
      </div>

      <ListShell
        baseUrl="/technical/metreh/materials"
        options={OPTIONS}
        active={active}
        searchPlaceholder="جست‌وجوی عنوان قلم، کد برگ یا ثبت‌کننده"
        scrollX={1720}
        empty={emptyText}
        columns={[
          { title: 'محل', key: 'place', width: 140, mono: true },
          { title: 'کد برگ', key: 'leaf', width: 120, mono: true },
          { title: 'مرحله › زیرمرحله', key: 'phase', width: 190 },
          { title: 'فعالیت', key: 'task', width: 180 },
          { title: 'عنوان قلم', key: 'title', width: 220 },
          { title: 'نوع', key: 'kind', width: 100 },
          { title: 'واحد', key: 'unit', width: 120 },
          { title: 'مقدار', key: 'qty', width: 110, align: 'center', mono: true },
          { title: 'پایه', key: 'mode', width: 110 },
          { title: 'کلید الگو', key: 'template', width: 150, mono: true },
          { title: 'وضعیت الگو', key: 'templateState', width: 120 },
          { title: 'ثبت‌کننده', key: 'person', width: 150 },
          { title: 'زمان ثبت', key: 'when', width: 170, mono: true },
        ]}
        rows={shown}
      />
    </>
  )
}
