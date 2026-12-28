import { auth, can } from '@/lib/auth'
import { redirect } from 'next/navigation'
import { db } from '@/lib/prisma'
import { faDate, toFa } from '@/lib/jalali'
import { ListShell, type FilterOption } from '@/components/ui/list-shell'
import type { Row } from '@/components/ui/data-table'

export const dynamic = 'force-dynamic'

const EMPTY_TEXT = 'گزارش روزانه‌ای ثبت نشده — جدول خالی است'

/** شمارش آی‌تم‌های Json گزارش (آرایه یا شیء) بدون حدس زدن ساختار */
function jsonCount(value: unknown): string {
  if (Array.isArray(value)) return toFa(value.length)
  if (value && typeof value === 'object') return toFa(Object.keys(value).length)
  return ''
}

export default async function DailyReportPage({ searchParams }: { searchParams: Promise<{ f?: string }> }) {
  const session = await auth()
  if (!session?.user?.id) redirect('/login')
  const user = session.user
  if (!can(user, 'P1', 'P23')) redirect('/taskbox')
  const { f } = await searchParams

  const rows = await db.daily_reports.findMany({ orderBy: { date: 'desc' }, take: 365 })

  /** فیلتر بر اساس زون (این مدل مرحله/وضعیت ندارد) */
  const zones = Array.from(new Set(rows.map((r) => r.zoneLabel).filter(Boolean)))
  const OPTIONS: FilterOption[] = [
    { label: 'همه زون‌ها', value: 'ALL' },
    ...zones.map((z) => ({ label: z, value: z })),
  ]

  const active = OPTIONS.some((o) => o.value === f) ? (f as string) : 'ALL'
  const shown = active === 'ALL' ? rows : rows.filter((r) => r.zoneLabel === active)

  const data: Row[] = shown.map((r) => ({
    id: r.id,
    cells: {
      date: faDate(r.date),
      zone: r.zoneLabel,
      weather: r.weather,
      temp: `${toFa(r.temperature)}°`,
      personnel: jsonCount(r.personnel),
      cards: jsonCount(r.cards),
      obstacles: toFa(r.obstacles.length),
      supervisor: r.supervisorName,
      updated: faDate(r.updatedAt),
    },
  }))

  const subtitle =
    rows.length === 0
      ? 'هیچ گزارش روزانه‌ای در سامانه ثبت نشده است — جدول خالی است'
      : `${toFa(rows.length)} گزارش روزانه ثبت‌شده — ${toFa(zones.length)} زون`

  return (
    <>
      <div className="page-head">
        <h1>گزارش روزانه</h1>
        <p>{subtitle}</p>
      </div>

      <ListShell
        baseUrl="/execution/daily-report"
        options={OPTIONS}
        active={active}
        searchPlaceholder="جست‌وجوی زون، آب‌وهوا یا سرپرست"
        scrollX={1250}
        empty={EMPTY_TEXT}
        columns={[
          { title: 'تاریخ', key: 'date', width: 130, mono: true },
          { title: 'زون', key: 'zone', width: 140 },
          { title: 'آب‌وهوا', key: 'weather', width: 150 },
          { title: 'دما (°C)', key: 'temp', width: 110, align: 'center', mono: true },
          { title: 'نیروی انسانی', key: 'personnel', width: 120, align: 'center' },
          { title: 'کارت‌ها', key: 'cards', width: 100, align: 'center' },
          { title: 'موانع', key: 'obstacles', width: 100, align: 'center' },
          { title: 'سرپرست', key: 'supervisor', width: 160 },
          { title: 'آخرین به‌روزرسانی', key: 'updated', width: 150, mono: true },
        ]}
        rows={data}
      />
    </>
  )
}
