import { auth, can } from '@/lib/auth'
import { redirect } from 'next/navigation'
import { db } from '@/lib/prisma'
import { toFa } from '@/lib/jalali'
import { ListShell, type FilterOption } from '@/components/ui/list-shell'
import type { Row } from '@/components/ui/data-table'
import { CONTRACTOR_FILE_KIND, CONTRACTOR_REQUEST_STAGE, PERSON_TYPE, fa, stateColor } from '@/lib/labels'

export const dynamic = 'force-dynamic'

const OPTIONS: FilterOption[] = [
  { label: 'همه', value: 'ALL' },
  ...Object.entries(CONTRACTOR_REQUEST_STAGE).map(([value, label]) => ({ label, value })),
]

const OPEN_STAGES = new Set(['SUP_REQUEST', 'CONTRACT_OFFICE', 'MANAGER_APPROVAL', 'DEPUTY_APPROVAL'])

export default async function ContractorRequestsPage({ searchParams }: { searchParams: Promise<{ f?: string }> }) {
  const session = await auth()
  const user = session?.user
  if (!user?.id) redirect('/login')
  if (!can(user, 'P1', 'P28')) redirect('/taskbox')
  const { f } = await searchParams

  const rows = await db.contractor_requests.findMany({
    orderBy: { createdAt: 'desc' },
    take: 300,
    include: {
      contractor_request_cards: { select: { idx: true, blockCode: true, floorCode: true, scopeLabel: true } },
      contractor_request_files: { select: { id: true, kind: true, name: true } },
    },
  })

  const active = OPTIONS.some((o) => o.value === f) ? (f as string) : 'ALL'
  const shown = active === 'ALL' ? rows : rows.filter((r) => r.stage === active)

  const data: Row[] = shown.map((r) => ({
    id: r.id,
    cells: {
      code: r.code,
      personType: fa(PERSON_TYPE, r.kind),
      name: r.kind === 'LEGAL' ? (r.companyName ?? '') : [r.firstName, r.lastName].filter(Boolean).join(' '),
      nationalId: r.nationalId ?? r.registrationNo ?? '',
      subject: r.subject,
      place: [r.blockCode, r.floorCode].filter(Boolean).join(' / ') || r.scopeLabel,
      cards: toFa(r.contractor_request_cards.length),
      contract: r.contractNo ?? '',
      amount: toFa(Math.round(Number(r.initialAmount))),
      pct: `${toFa(Number(r.increasePct))}٪`,
      files: r.contractor_request_files.map((x) => fa(CONTRACTOR_FILE_KIND, x.kind)).join('، '),
      stage: { text: fa(CONTRACTOR_REQUEST_STAGE, r.stage), tone: stateColor(r.stage) },
      reject: r.stage === 'RETURNED' ? r.rejectText : '',
      created: r.createdByName,
      date: toFa(r.date || r.createdAt),
    },
  }))

  const open = rows.filter((r) => OPEN_STAGES.has(r.stage)).length
  const returned = rows.filter((r) => r.stage === 'RETURNED').length
  const files = rows.reduce((n, r) => n + r.contractor_request_files.length, 0)

  return (
    <>
      <div className="page-head">
        <h1>درخواست اخذ پیمانکار</h1>
        <p>
          {toFa(rows.length)} درخواست اخذ پیمانکار ثبت‌شده — {toFa(open)} مورد در جریان تأیید، {toFa(returned)} مورد
          عودت‌شده ({toFa(files)} فایل مدارک)
        </p>
      </div>

      <ListShell
        baseUrl="/execution/requests/contractor"
        options={OPTIONS}
        active={active}
        searchPlaceholder="جست‌وجوی کد، نام پیمانکار یا موضوع"
        scrollX={1750}
        empty="هنوز درخواست اخذ پیمانکاری ثبت نشده است"
        columns={[
          { title: 'کد', key: 'code', width: 130, mono: true },
          { title: 'نوع شخص', key: 'personType', width: 100 },
          { title: 'نام / شرکت', key: 'name', width: 180 },
          { title: 'شناسهٔ ملی / ثبت', key: 'nationalId', width: 140, mono: true },
          { title: 'موضوع', key: 'subject' },
          { title: 'محل', key: 'place', width: 150 },
          { title: 'کارت‌ها', key: 'cards', width: 90, align: 'center', mono: true },
          { title: 'عقد', key: 'contract', width: 130, mono: true },
          { title: 'مبلغ اولیه (ریال)', key: 'amount', width: 160, align: 'center', mono: true },
          { title: 'ضریب', key: 'pct', width: 90, align: 'center', mono: true },
          { title: 'مدارک', key: 'files', width: 200 },
          { title: 'مرحله', key: 'stage', width: 150 },
          { title: 'توضیح عودت', key: 'reject', width: 170 },
          { title: 'ثبت‌کننده', key: 'created', width: 140 },
          { title: 'تاریخ', key: 'date', width: 130, mono: true },
        ]}
        rows={data}
      />
    </>
  )
}
