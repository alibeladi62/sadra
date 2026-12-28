import { auth, can } from '@/lib/auth'
import { redirect } from 'next/navigation'
import { db } from '@/lib/prisma'
import { faDate, toFa } from '@/lib/jalali'
import { ListShell, type FilterOption } from '@/components/ui/list-shell'
import { fa, CONTRACT_END_KIND, CONTRACT_END_STAGE, CONTRACT_STATUS, stateColor } from '@/lib/labels'

export const dynamic = 'force-dynamic'

/** `contract_ends.status` رشتهٔ آزاد است (پیش‌فرض schema: PENDING) */
const END_STATUS_FA: Record<string, string> = {
  PENDING: 'در انتظار',
  IN_PROGRESS: 'در جریان',
  APPROVED: 'تأییدشده',
  REJECTED: 'ردشده',
  DONE: 'اجرایی شد',
  CLOSED: 'بسته‌شده',
  RETURNED: 'عودت',
}

const OPTIONS: FilterOption[] = [
  { label: 'همهٔ پرونده‌ها', value: 'ALL' },
  { label: fa(CONTRACT_END_STAGE, 'MANAGER'), value: 'MANAGER' },
  { label: fa(CONTRACT_END_STAGE, 'CONTRACT_OFFICE'), value: 'CONTRACT_OFFICE' },
  { label: fa(CONTRACT_END_STAGE, 'INSPECTORS'), value: 'INSPECTORS' },
  { label: fa(CONTRACT_END_STAGE, 'FINAL_FORM'), value: 'FINAL_FORM' },
  { label: fa(CONTRACT_END_STAGE, 'CLOSED'), value: 'CLOSED' },
  { label: fa(CONTRACT_END_STAGE, 'RETURNED'), value: 'RETURNED' },
  { label: 'ثبت خاتمهٔ عقد', value: 'RECORD' },
]

/** طول آرایه‌های JSON (`checks`، `released`، `events`) */
function len(v: unknown): number {
  return Array.isArray(v) ? v.length : 0
}

export default async function ContractEndPage({ searchParams }: { searchParams: Promise<{ f?: string }> }) {
  const session = await auth()
  const user = session?.user
  if (!user?.id) redirect('/login')
  if (!can(user, 'P1', 'P4')) redirect('/taskbox')

  const { f } = await searchParams
  const active = OPTIONS.some((o) => o.value === f) ? (f as string) : 'ALL'

  const [requests, ends, contracts, files, reviews] = await Promise.all([
    db.contract_end_requests.findMany({
      orderBy: [{ createdAt: 'desc' }, { serial: 'desc' }],
      take: 300,
      include: { _count: { select: { contract_end_files: true, contract_end_reviews: true } } },
    }),
    db.contract_ends.findMany({
      orderBy: { createdAt: 'desc' },
      take: 300,
      include: {
        contracts: {
          include: { contractors: { select: { companyName: true, firstName: true, lastName: true } } },
        },
      },
    }),
    db.contracts.count(),
    db.contract_end_files.count(),
    db.contract_end_reviews.count(),
  ])

  const requestRows = requests.map((r) => ({
    stageKey: r.stage as string,
    cells: {
      code: r.code,
      flow: { text: 'پروندهٔ درخواست', tone: 'purple' },
      kind: fa(CONTRACT_END_KIND, r.kind),
      contractNo: r.contractNo,
      contractor: r.contractor,
      subject: r.subject,
      place: [r.block, r.scopeLabel].filter(Boolean).join(' / '),
      reason: r.reason,
      stage: { text: fa(CONTRACT_END_STAGE, r.stage), tone: stateColor(r.stage) },
      status: '',
      revision: toFa(r.revision),
      checks: toFa(len(r.checks)),
      released: toFa(len(r.released)),
      events: toFa(len(r.events)),
      files: toFa(r._count.contract_end_files),
      rounds: toFa(r._count.contract_end_reviews),
      reject: r.rejectText,
      person: r.createdByName,
      date: faDate(r.date),
      closed: r.closedAt ? faDate(r.closedAt) : '',
      summary: r.finalForm ? 'فرم نهایی تکمیل شده' : '',
    },
  }))

  const endRows = ends.map((e) => ({
    stageKey: 'RECORD',
    cells: {
      code: e.id,
      flow: { text: 'ثبت خاتمهٔ عقد', tone: 'blue' },
      kind: fa(CONTRACT_END_KIND, e.type),
      contractNo: e.contracts.contractNo,
      contractor:
        e.contracts.contractors.companyName || [e.contracts.contractors.firstName, e.contracts.contractors.lastName].filter(Boolean).join(' '),
      subject: e.contracts.subject ?? '',
      place: '',
      reason: e.description,
      stage: '',
      status: { text: fa(END_STATUS_FA, e.status), tone: stateColor(e.status) },
      revision: '',
      checks: '',
      released: '',
      events: '',
      files: '',
      rounds: '',
      reject: '',
      person: '',
      date: faDate(e.createdAt),
      closed: e.endDate ? faDate(e.endDate) : '',
      summary: fa(CONTRACT_STATUS, e.contracts.status),
    },
  }))

  const all = [...requestRows, ...endRows]
  const shown = active === 'ALL' ? all : all.filter((r) => r.stageKey === active)

  const open = requests.filter((r) => r.stage !== 'CLOSED' && r.stage !== 'RETURNED').length
  const returned = requests.filter((r) => r.stage === 'RETURNED').length
  const closed = requests.filter((r) => r.stage === 'CLOSED').length

  return (
    <>
      <div className="page-head">
        <h1>خاتمه و فسخ</h1>
        <p>
          رسیدگی دفتر فنی به پرونده‌های خاتمه — {toFa(requests.length)} پرونده ({toFa(open)} در جریان، {toFa(closed)} بسته‌شده، {toFa(returned)} عودت) و{' '}
          {toFa(ends.length)} ثبت خاتمه روی {toFa(contracts)} عقد پروژه، با {toFa(files)} پیوست و {toFa(reviews)} دور بررسی
        </p>
      </div>

      <ListShell
        baseUrl="/technical/contracts/end"
        options={OPTIONS}
        active={active}
        searchPlaceholder="جست‌وجوی کد پرونده، عقد یا پیمانکار"
        scrollX={2300}
        empty={
          all.length === 0
            ? `هنوز پروندهٔ خاتمه یا فسخی ثبت نشده است — ${toFa(contracts)} عقد برای ثبت خاتمه در دسترس است`
            : 'پرونده‌ای با این مرحله یافت نشد'
        }
        columns={[
          { title: 'کد / شناسه', key: 'code', width: 160, mono: true },
          { title: 'نوع پرونده', key: 'flow', width: 140 },
          { title: 'عنوان خاتمه', key: 'kind', width: 110 },
          { title: 'شمارهٔ عقد', key: 'contractNo', width: 140, mono: true },
          { title: 'پیمانکار', key: 'contractor', width: 180 },
          { title: 'موضوع', key: 'subject', width: 200 },
          { title: 'محل', key: 'place', width: 150, mono: true },
          { title: 'دلایل', key: 'reason', width: 220 },
          { title: 'مرحلهٔ رسیدگی', key: 'stage', width: 140 },
          { title: 'وضعیت ثبت', key: 'status', width: 120 },
          { title: 'نسخه', key: 'revision', width: 75, align: 'center' },
          { title: 'آیتم بررسی', key: 'checks', width: 100, align: 'center' },
          { title: 'موارد رفع‌شده', key: 'released', width: 110, align: 'center' },
          { title: 'رویداد', key: 'events', width: 90, align: 'center' },
          { title: 'پیوست', key: 'files', width: 85, align: 'center' },
          { title: 'دور بررسی', key: 'rounds', width: 100, align: 'center' },
          { title: 'متن عودت', key: 'reject', width: 180 },
          { title: 'ثبت‌کننده', key: 'person', width: 150 },
          { title: 'تاریخ', key: 'date', width: 140, mono: true },
          { title: 'تاریخ خاتمه', key: 'closed', width: 140, mono: true },
          { title: 'یادداشت', key: 'summary', width: 160 },
        ]}
        rows={shown.map((r) => ({ id: `${r.stageKey}-${r.cells.code}`, cells: r.cells }))}
      />
    </>
  )
}
