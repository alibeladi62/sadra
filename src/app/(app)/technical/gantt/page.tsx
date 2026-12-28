import { auth, can } from '@/lib/auth'
import { redirect } from 'next/navigation'
import { db } from '@/lib/prisma'
import { faDate, toFa } from '@/lib/jalali'
import { ListShell, type FilterOption } from '@/components/ui/list-shell'
import type { Row } from '@/components/ui/data-table'
import { fa } from '@/lib/labels'

export const dynamic = 'force-dynamic'

/** `mode` در schema رشتهٔ آزاد است (نه enum) — برچسب پایه‌های زمان‌بندی محلی */
const MODE_FA: Record<string, string> = {
  BLOCK: 'پایهٔ بلوک',
  FLOOR: 'پایهٔ طبقه',
  PROJECT: 'کل پروژه',
  WHOLE_BLOCK: 'کل بلوک',
  WHOLE_PROJECT: 'کل پروژه',
}

/** `source` هم رشتهٔ آزاد؛ مقدار پیش‌فرضِ schema برابر `manual` است */
const SOURCE_FA: Record<string, string> = {
  manual: 'دستی',
  import: 'درون‌ریزی',
  msp: 'MS Project',
  MSP: 'MS Project',
}

/** مقادیر واقعی `blocks.zone` در دیتابیس: WEST / CENTER / EAST */
const ZONE_FA: Record<string, string> = {
  NORTH: 'شمال',
  SOUTH: 'جنوب',
  EAST: 'شرق',
  WEST: 'غرب',
  CENTER: 'مرکزی',
}

const OPTIONS: FilterOption[] = [
  { label: 'همهٔ بلوک‌ها', value: 'ALL' },
  { label: 'زمان‌بندی‌شده', value: 'SCHEDULED' },
  { label: 'بدون زمان‌بندی', value: 'UNSCHEDULED' },
]

type Leaf = {
  id: string
  mode: string
  blockCode: string
  floorCode: string
  leafCode: string
  startDate: string
  endDate: string
  durationDays: number
  source: string
  updatedByName: string
  updatedAt: string
}

export default async function GanttPage({ searchParams }: { searchParams: Promise<{ f?: string }> }) {
  const session = await auth()
  const user = session?.user
  if (!user?.id) redirect('/login')
  if (!can(user, 'P1', 'P12')) redirect('/taskbox')

  const { f } = await searchParams
  const active = OPTIONS.some((o) => o.value === f) ? (f as string) : 'ALL'

  const [blocks, leaves, floorCount] = await Promise.all([
    db.blocks.findMany({ orderBy: { code: 'asc' }, include: { _count: { select: { floors: true } } } }),
    db.wbs_task_dates.findMany({ orderBy: [{ blockCode: 'asc' }, { startDate: 'asc' }] }),
    db.floors.count(),
  ])

  const byBlock = new Map<string, Leaf[]>()
  for (const t of leaves) {
    const list = byBlock.get(t.blockCode)
    if (list) list.push(t)
    else byBlock.set(t.blockCode, [t])
  }

  const groups = blocks.map((b) => ({ block: b, tasks: byBlock.get(b.code) ?? [] }))
  const scheduledBlocks = groups.filter((g) => g.tasks.length > 0).length
  // برگه‌هایی که کد بلوکشان دیگر در جدول بلوک‌ها نیست
  const orphanCodes = [...byBlock.keys()].filter((c) => !blocks.some((b) => b.code === c))

  const data: Row[] = [
    ...groups.map(({ block, tasks }) => blockRow(block.code, block.name, fa(ZONE_FA, block.zone), block._count.floors, tasks)),
    ...orphanCodes.map((code) => blockRow(code, 'بلوک حذف‌شده', '', 0, byBlock.get(code) ?? [])),
  ]

  const shown = data.filter((r) => {
    if (active === 'ALL') return true
    const has = r.cells.tasks !== ''
    return active === 'SCHEDULED' ? has : !has
  })

  const totalDays = leaves.reduce((a, t) => a + t.durationDays, 0)

  return (
    <>
      <div className="page-head">
        <h1>گانت چارت</h1>
        <p>
          {toFa(blocks.length)} بلوک و {toFa(floorCount)} طبقه در برنامهٔ زمان‌بندی —{' '}
          {leaves.length === 0
            ? 'هنوز هیچ فعالیتی تاریخ شروع و پایان ندارد'
            : `${toFa(leaves.length)} فعالیت زمان‌بندی‌شده در ${toFa(scheduledBlocks)} بلوک، مجموع ${toFa(totalDays)} روز کار`}
        </p>
      </div>

      <ListShell
        baseUrl="/technical/gantt"
        options={OPTIONS}
        active={active}
        searchPlaceholder="جست‌وجوی کد یا نام بلوک"
        scrollX={1560}
        empty="بلوکی برای نمایش برنامهٔ زمان‌بندی وجود ندارد"
        columns={[
          { title: 'بلوک', key: 'code', width: 90, mono: true },
          { title: 'نام بلوک', key: 'name', width: 150 },
          { title: 'زون', key: 'zone', width: 90 },
          { title: 'طبقات', key: 'floors', width: 80, align: 'center' },
          { title: 'فعالیت‌ها', key: 'tasks', width: 100, align: 'center' },
          { title: 'ابتدای برنامه', key: 'start', width: 140, mono: true },
          { title: 'انتهای برنامه', key: 'end', width: 140, mono: true },
          { title: 'بازهٔ تقویمی', key: 'span', width: 120, align: 'center' },
          { title: 'مجموع مدت', key: 'duration', width: 120, align: 'center' },
          { title: 'پایه', key: 'mode', width: 120 },
          { title: 'منبع', key: 'source', width: 120 },
          { title: 'نمونهٔ فعالیت‌ها', key: 'leafCodes', width: 230, mono: true },
          { title: 'آخرین به‌روزرسانی', key: 'updated', width: 190 },
        ]}
        rows={shown}
      />
    </>
  )
}

function blockRow(code: string, name: string, zone: string, floors: number, tasks: Leaf[]): Row {
  const starts = tasks.map((t) => t.startDate).filter(Boolean).sort()
  const ends = tasks.map((t) => t.endDate).filter(Boolean).sort()
  const leafCodes = [...new Set(tasks.map((t) => t.leafCode).filter(Boolean))]
  const modes = [...new Set(tasks.map((t) => t.mode).filter(Boolean))].map((m) => fa(MODE_FA, m))
  const sources = [...new Set(tasks.map((t) => t.source).filter(Boolean))].map((s) => fa(SOURCE_FA, s))
  const last = [...tasks].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))[0]
  const days = tasks.reduce((a, t) => a + t.durationDays, 0)
  return {
    id: code || '—',
    cells: {
      code,
      name,
      zone,
      floors: toFa(floors),
      tasks: tasks.length ? toFa(tasks.length) : '',
      start: starts[0] ? faDate(starts[0]) : '',
      end: ends.length ? faDate(ends[ends.length - 1]) : '',
      span: starts[0] && ends.length ? `${toFa(spanDays(starts[0], ends[ends.length - 1]))} روز` : '',
      duration: tasks.length ? `${toFa(days)} روز` : '',
      mode: modes.join('، '),
      source: sources.join('، '),
      leafCodes: leafCodes.length ? leafCodes.slice(0, 4).join('، ') + (leafCodes.length > 4 ? '…' : '') : '',
      updated: last ? `${faDate(last.updatedAt)} · ${last.updatedByName}` : '',
    },
  }
}

/** تعداد روزهای تقویمی میان دو تاریخ لات `YYYY-MM-DD` (شامل خود دو سر) */
function spanDays(start: string, end: string): number {
  const a = new Date(start).getTime()
  const b = new Date(end).getTime()
  if (Number.isNaN(a) || Number.isNaN(b)) return 0
  return Math.round((b - a) / 86400000) + 1
}
