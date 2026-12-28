import { auth, can } from '@/lib/auth'
import { redirect } from 'next/navigation'
import { db } from '@/lib/prisma'
import { faDate, faNumber, toFa } from '@/lib/jalali'
import { ListShell, type FilterOption } from '@/components/ui/list-shell'
import { fa } from '@/lib/labels'

export const dynamic = 'force-dynamic'

/** `execution_metreh_cards.mode` رشتهٔ آزاد است (enum در schema ندارد) */
const MODE_FA: Record<string, string> = {
  BLOCK: 'پایهٔ بلوک',
  FLOOR: 'پایهٔ طبقه',
  PROJECT: 'کل پروژه',
  WHOLE_BLOCK: 'کل بلوک',
  WHOLE_PROJECT: 'کل پروژه',
}

/** مقادیر واقعی `blocks.zone`: WEST / CENTER / EAST */
const ZONE_FA: Record<string, string> = {
  NORTH: 'شمال',
  SOUTH: 'جنوب',
  EAST: 'شرق',
  WEST: 'غرب',
  CENTER: 'مرکزی',
}

export default async function MetrehExecutionPage({ searchParams }: { searchParams: Promise<{ f?: string }> }) {
  const session = await auth()
  const user = session?.user
  if (!user?.id) redirect('/login')
  if (!can(user, 'P1', 'P8', 'P38')) redirect('/taskbox')

  const { f } = await searchParams

  const [cards, blocks, measures, locations, floorCount] = await Promise.all([
    db.execution_metreh_cards.findMany({
      orderBy: [{ createdAt: 'desc' }, { createdTime: 'desc' }],
      take: 300,
    }),
    db.blocks.findMany({ select: { code: true, zone: true }, orderBy: { code: 'asc' } }),
    db.execution_measures.count(),
    db.work_locations.count(),
    db.floors.count(),
  ])

  const zoneOf = new Map(blocks.map((b) => [b.code, b.zone]))
  const zones = [...new Set(blocks.map((b) => b.zone))]

  const OPTIONS: FilterOption[] = [
    { label: 'همهٔ اقلام', value: 'ALL' },
    ...zones.map((z) => ({ label: fa(ZONE_FA, z), value: z })),
    { label: 'بدون بلوک', value: 'NONE' },
  ]
  const active = OPTIONS.some((o) => o.value === f) ? (f as string) : 'ALL'

  const data = cards.map((c) => ({
    id: c.id,
    zone: zoneOf.get(c.blockCode) ?? '',
    cells: {
      place: [c.blockCode, c.floorCode].filter(Boolean).join(' / ') || c.location,
      zone: c.blockCode ? fa(ZONE_FA, zoneOf.get(c.blockCode) ?? '') : '',
      leaf: c.leafCode,
      phase: [c.phase, c.sub].filter(Boolean).join(' › '),
      task: c.task,
      title: c.title,
      unit: c.unit,
      qty: faNumber(Number(c.qty), 2),
      mode: fa(MODE_FA, c.mode),
      person: c.createdByName,
      when: `${faDate(c.createdAt)}${c.createdTime ? ` · ${toFa(c.createdTime)}` : ''}`,
    },
  }))

  const shown =
    active === 'ALL' ? data : data.filter((r) => (active === 'NONE' ? !r.zone : r.zone === active))

  const totalQty = cards.reduce((a, c) => a + Number(c.qty), 0)
  const rows = shown.map((r) => ({ id: r.id, cells: r.cells }))

  return (
    <>
      <div className="page-head">
        <h1>مترهٔ اجرا</h1>
        <p>
          {toFa(cards.length)} کارت مترهٔ اجرا با مجموع {faNumber(totalQty, 2)} واحد — {toFa(measures)} اندازهٔ اجرا و {toFa(locations)} مکان کاری (در{' '}
          {toFa(floorCount)} طبقه از {toFa(blocks.length)} بلوک) برای رسیدگی در دسترس است
        </p>
      </div>

      <ListShell
        baseUrl="/technical/metreh/execution"
        options={OPTIONS}
        active={active}
        searchPlaceholder="جست‌وجوی عنوان قلم، کد برگ یا ثبت‌کننده"
        scrollX={1560}
        empty={
          cards.length === 0
            ? `هنوز کارت مترهٔ اجرایی ثبت نشده است — ${toFa(locations)} مکان کاری در ${toFa(blocks.length)} بلوک آمادهٔ ورود است`
            : 'کارتری با این فیلتر یافت نشد'
        }
        columns={[
          { title: 'محل', key: 'place', width: 150, mono: true },
          { title: 'زون', key: 'zone', width: 100 },
          { title: 'کد برگ', key: 'leaf', width: 120, mono: true },
          { title: 'مرحله › زیرمرحله', key: 'phase', width: 190 },
          { title: 'فعالیت', key: 'task', width: 190 },
          { title: 'عنوان قلم', key: 'title', width: 240 },
          { title: 'واحد', key: 'unit', width: 120 },
          { title: 'مقدار', key: 'qty', width: 110, align: 'center', mono: true },
          { title: 'پایه', key: 'mode', width: 110 },
          { title: 'ثبت‌کننده', key: 'person', width: 150 },
          { title: 'زمان ثبت', key: 'when', width: 170, mono: true },
        ]}
        rows={rows}
      />
    </>
  )
}
