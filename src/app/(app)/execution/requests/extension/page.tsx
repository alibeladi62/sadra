import { auth, can } from '@/lib/auth'
import { redirect } from 'next/navigation'
import { db } from '@/lib/prisma'
import { faDate, toFa } from '@/lib/jalali'
import { ListShell, type FilterOption } from '@/components/ui/list-shell'
import type { Row } from '@/components/ui/data-table'
import { stateColor } from '@/lib/labels'

export const dynamic = 'force-dynamic'

/** status در این مدل String است (پیش‌فرض schema: «PENDING») */
const EXT_STATUS: Record<string, string> = {
  PENDING: 'در انتظار',
  APPROVED: 'تأییدشده',
  REJECTED: 'ردشده',
  RETURNED: 'عودت',
  CANCELLED: 'لغوشده',
}

/** stage در این مدل String است (پیش‌فرض schema: «sup_request») — برچسب‌های محلی */
const EXT_STAGE: Record<string, string> = {
  sup_request: 'درخواست سرپرست',
  contract_office: 'پیمان و رسیدگی',
  manager: 'مدیر فنی',
  manager_approval: 'تأیید مدیر فنی',
  deputy_approval: 'تأیید معاون',
  tech_expert: 'کارشناس فنی',
  closed: 'بسته‌شده',
  returned: 'عودت',
  cancelled: 'لغوشده',
}

const STAGE_ORDER = [
  'sup_request',
  'contract_office',
  'manager',
  'manager_approval',
  'deputy_approval',
  'tech_expert',
  'closed',
  'returned',
  'cancelled',
]

export default async function ContractExtensionPage({ searchParams }: { searchParams: Promise<{ f?: string }> }) {
  const session = await auth()
  if (!session?.user?.id) redirect('/login')
  const user = session.user
  if (!can(user, 'P1', 'P37')) redirect('/taskbox')
  const { f } = await searchParams

  const rows = await db.contract_extensions.findMany({
    orderBy: { createdAt: 'desc' },
    take: 300,
    include: { contracts: { select: { contractNo: true, subject: true, endDate: true } } },
  })

  const present = Array.from(new Set(rows.map((r) => r.stage)))
  const ordered = [...STAGE_ORDER.filter((k) => present.includes(k)), ...present.filter((k) => !STAGE_ORDER.includes(k))]
  const OPTIONS: FilterOption[] = [
    { label: 'همه', value: 'ALL' },
    ...ordered.map((value) => ({ label: EXT_STAGE[value] ?? value, value })),
  ]

  const active = OPTIONS.some((o) => o.value === f) ? (f as string) : 'ALL'
  const shown = active === 'ALL' ? rows : rows.filter((r) => r.stage === active)

  const data: Row[] = shown.map((r) => ({
    id: r.id,
    cells: {
      code: r.code,
      contract: r.contracts.contractNo,
      description: r.description,
      requested: `${toFa(r.requestedDays)} روز`,
      approved: r.approvedDays !== null || r.allowedDays !== null ? `${toFa(r.approvedDays ?? r.allowedDays)} روز` : '',
      oldEnd: faDate(r.contracts.endDate ?? r.startDate),
      newEnd: faDate(r.endDate),
      created: r.createdByName ?? '',
      decided: r.decidedByName ?? '',
      stage: { text: EXT_STAGE[r.stage] ?? r.stage, tone: stateColor(r.stage.toUpperCase()) },
      status: { text: EXT_STATUS[r.status] ?? r.status, tone: stateColor(r.status) },
      date: faDate(r.createdAt),
    },
  }))

  const open = rows.filter((r) => r.stage !== 'closed' && r.stage !== 'cancelled' && r.stage !== 'returned').length

  return (
    <>
      <div className="page-head">
        <h1>تمدید مدت پیمان</h1>
        <p>
          {toFa(rows.length)} درخواست تمدید ثبت‌شده — {toFa(open)} مورد در جریان تأیید
        </p>
      </div>

      <ListShell
        baseUrl="/execution/requests/extension"
        options={OPTIONS}
        active={active}
        searchPlaceholder="جست‌وجوی کد، قرارداد یا شرح تمدید"
        scrollX={1450}
        empty="هنوز درخواست تمدید مدتی ثبت نشده است"
        columns={[
          { title: 'کد', key: 'code', width: 130, mono: true },
          { title: 'قرارداد', key: 'contract', width: 130, mono: true },
          { title: 'شرح', key: 'description', width: 240 },
          { title: 'روزهای درخواستی', key: 'requested', width: 140, align: 'center' },
          { title: 'روزهای تأییدی', key: 'approved', width: 140, align: 'center' },
          { title: 'پایان قبلی', key: 'oldEnd', width: 130, mono: true },
          { title: 'پایان جدید', key: 'newEnd', width: 130, mono: true },
          { title: 'ثبت‌کننده', key: 'created', width: 140 },
          { title: 'تصمیم‌گیرنده', key: 'decided', width: 140 },
          { title: 'مرحله', key: 'stage', width: 150 },
          { title: 'وضعیت', key: 'status', width: 140 },
          { title: 'تاریخ', key: 'date', width: 120, mono: true },
        ]}
        rows={data}
      />
    </>
  )
}
