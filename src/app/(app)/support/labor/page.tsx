import { auth, can } from '@/lib/auth'
import { redirect } from 'next/navigation'
import { db } from '@/lib/prisma'
import { faDate, faMoney, toFa } from '@/lib/jalali'
import { ListShell, type FilterOption } from '@/components/ui/list-shell'
import type { Row } from '@/components/ui/data-table'
import { stateColor } from '@/lib/labels'

export const dynamic = 'force-dynamic'

/** `casual_labors.status` رشتهٔ آزاد است (پیش‌فرض "active") */
const LABOR_STATE: Record<string, string> = {
  active: 'فعال',
  inactive: 'غیرفعال',
  paused: 'موقتاً قطع',
  settled: 'تسویه‌شده',
  dismissed: 'اخراج',
}

/** `worker_takings.mode` رشتهٔ آزاد است؛ enum در schema ندارد */
const TAKE_MODE: Record<string, string> = {
  WORK: 'کارکرد',
  OVERTIME: 'اضافه‌کاری',
  NIGHT: 'شب‌کاری',
  LEAVE: 'مرخصی',
  ABSENT: 'غیبت',
  ADVANCE: 'علی‌الحساب',
  SETTLE: 'تسویه',
}

const OPTIONS: FilterOption[] = [
  { label: 'همه', value: 'ALL' },
  { label: 'فعال', value: 'active' },
  { label: 'تسویه‌شده', value: 'settled' },
  { label: 'غیرفعال', value: 'inactive' },
]

export default async function CasualLaborPage({ searchParams }: { searchParams: Promise<{ f?: string }> }) {
  const session = await auth()
  const user = session?.user
  if (!user?.id) redirect('/login')
  if (!can(user, 'P1', 'P22')) redirect('/taskbox')
  const { f } = await searchParams

  const [workers, takings] = await Promise.all([
    db.casual_labors.findMany({ orderBy: { workerNo: 'asc' }, include: { _count: { select: { worker_takings: true } } } }),
    db.worker_takings.findMany({ orderBy: [{ date: 'desc' }, { createdAt: 'desc' }], take: 300 }),
  ])

  const workerById = new Map(workers.map((w) => [w.id, w]))

  const active = OPTIONS.some((o) => o.value === f) ? (f as string) : 'ALL'
  const shownWorkers = active === 'ALL' ? workers : workers.filter((w) => w.status === active)

  const workerRows: Row[] = shownWorkers.map((w) => {
    const total = takings.filter((t) => t.workerId === w.id)
    const sum = total.reduce((s, t) => s + Number(t.wage), 0)
    const lastDate = total[0]?.date
    return {
      id: w.id,
      cells: {
        workerNo: w.workerNo,
        name: w.name,
        status: { text: LABOR_STATE[w.status] ?? w.status, tone: stateColor(w.status.toUpperCase()) },
        wage: faMoney(w.dailyWage.toString()),
        days: toFa(w._count.worker_takings),
        earned: sum ? faMoney(sum) : '',
        last: lastDate ? faDate(lastDate) : '',
        contracts: toFa(new Set(total.map((t) => t.contractNo).filter(Boolean)).size),
      },
    }
  })

  const takingRows: Row[] = takings.map((t) => {
    const w = workerById.get(t.workerId)
    return {
      id: t.id,
      cells: {
        date: faDate(t.date),
        workerNo: w?.workerNo ?? '',
        worker: w?.name ?? '',
        mode: { text: TAKE_MODE[t.mode] ?? t.mode, tone: stateColor(t.mode.toUpperCase()) },
        contract: t.contractNo || t.contractLabel,
        title: t.title,
        description: t.description,
        wage: faMoney(t.wage.toString()),
        dailyWage: w ? faMoney(w.dailyWage.toString()) : '',
        created: t.createdByName,
      },
    }
  })

  const activeCount = workers.filter((w) => w.status === 'active').length
  const totalWage = takings.reduce((s, t) => s + Number(t.wage), 0)
  const head =
    workers.length === 0
      ? 'هیچ کارگر امانی در فهرست انبار نیروی انسانی ثبت نشده'
      : `${toFa(workers.length)} کارگر امانی — ${toFa(activeCount)} فعال · ${toFa(takings.length)} روز کارکرد ثبت‌شده`

  return (
    <>
      <div className="page-head">
        <h1>کارگران امانی</h1>
        <p>{head}</p>
      </div>

      <ListShell
        baseUrl="/support/labor"
        options={OPTIONS}
        active={active}
        searchPlaceholder="جست‌وجوی نام یا شمارهٔ کارگر"
        scrollX={1000}
        empty={
          workers.length === 0
            ? 'هنوز کارگر امانی‌ای ثبت نشده است'
            : 'کارگری در این وضعیت وجود ندارد'
        }
        columns={[
          { title: 'شمارهٔ کارگر', key: 'workerNo', width: 130, mono: true },
          { title: 'نام و نام خانوادگی', key: 'name', width: 220 },
          { title: 'وضعیت', key: 'status', width: 120 },
          { title: 'اجرت روزانه', key: 'wage', width: 170 },
          { title: 'جمع دستمزد کارکرد', key: 'earned', width: 190 },
          { title: 'روزهای کارکرد', key: 'days', width: 130, align: 'center' },
          { title: 'آخرین کارکرد', key: 'last', width: 150, mono: true },
          { title: 'عقدهای درگیر', key: 'contracts', width: 120, align: 'center' },
        ]}
        rows={workerRows}
      />

      <div className="page-head" style={{ marginTop: 26 }}>
        <h1 style={{ fontSize: 17 }}>دفتر کارکرد و دستمزد</h1>
        <p>
          {toFa(takings.length)} رکورد کارکرد — جمع دستمزد محاسبه‌شده {faMoney(totalWage)}
        </p>
      </div>
      <ListShell
        baseUrl="/support/labor"
        searchPlaceholder="جست‌وجوی نام کارگر، عقد یا نوع کارکرد"
        scrollX={1450}
        empty={takings.length === 0 ? 'هنوز کارکردی برای کارگران امانی ثبت نشده است' : 'رکوردی با این متن یافت نشد'}
        columns={[
          { title: 'تاریخ', key: 'date', width: 140, mono: true },
          { title: 'شماره', key: 'workerNo', width: 110, mono: true },
          { title: 'کارگر', key: 'worker', width: 190 },
          { title: 'نوع کارکرد', key: 'mode', width: 130 },
          { title: 'عقد / محل کار', key: 'contract', width: 190 },
          { title: 'عنوان کار', key: 'title', width: 200 },
          { title: 'شرح', key: 'description', width: 240 },
          { title: 'دستمزد روز', key: 'wage', width: 160 },
          { title: 'اجرت پایه', key: 'dailyWage', width: 160 },
          { title: 'ثبت‌کننده', key: 'created', width: 150 },
        ]}
        rows={takingRows}
      />
    </>
  )
}
