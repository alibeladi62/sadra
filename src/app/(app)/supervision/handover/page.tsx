import { auth, can } from '@/lib/auth'
import { redirect } from 'next/navigation'
import { db } from '@/lib/prisma'
import { faDate, faMoney, toFa } from '@/lib/jalali'
import { ListShell, type FilterOption } from '@/components/ui/list-shell'
import type { Row } from '@/components/ui/data-table'
import { CONTRACT_END_KIND, CONTRACT_END_STAGE, CONTRACT_STATUS, fa, stateColor } from '@/lib/labels'

export const dynamic = 'force-dynamic'

/** `contract_ends.status` رشته آزاد است (پیش‌فرض "PENDING")؛ enum در schema ندارد */
const END_STATE: Record<string, string> = {
  PENDING: 'در انتظار تأیید',
  APPROVED: 'تأییدشده',
  REJECTED: 'ردشده',
  DONE: 'تحویل قطعی',
  CLOSED: 'بسته‌شده',
}

const OPTIONS: FilterOption[] = [
  { label: 'همهٔ تحویل‌ها', value: 'ALL' },
  { label: 'در انتظار تأیید', value: 'PENDING' },
  { label: 'تأییدشده', value: 'APPROVED' },
  { label: 'ردشده', value: 'REJECTED' },
  { label: 'بسته‌شده', value: 'CLOSED' },
]

/** فیلد `type` در `contract_ends` رشتهٔ آزاد است — هم نام انگلیسی و هم فارسی پذیرفته می‌شود */
function isHandover(type: string): boolean {
  return /HANDOVER|تحویل/i.test(type)
}

function party(c: { companyName: string | null; firstName: string | null; lastName: string | null } | null): string {
  if (!c) return ''
  return c.companyName || [c.firstName, c.lastName].filter(Boolean).join(' ')
}

export default async function HandoverPage({ searchParams }: { searchParams: Promise<{ f?: string }> }) {
  const session = await auth()
  const user = session?.user
  if (!user?.id) redirect('/login')
  if (!can(user, 'P1', 'P17')) redirect('/taskbox')
  const { f } = await searchParams

  const [ends, handedContracts, cards, totalEnds] = await Promise.all([
    db.contract_ends.findMany({
      orderBy: { createdAt: 'desc' },
      take: 300,
      include: { contracts: { include: { contractors: true } } },
    }),
    db.contracts.findMany({
      where: { status: { in: ['TEMP_HANDED', 'FINAL_HANDED'] } },
      orderBy: { contractNo: 'asc' },
      include: { contractors: true },
    }),
    db.contract_end_requests.findMany({
      where: { kind: 'HANDOVER' },
      orderBy: { createdAt: 'desc' },
      take: 200,
      include: { _count: { select: { contract_end_reviews: true, contract_end_files: true } } },
    }),
    db.contract_ends.count(),
  ])

  const handovers = ends.filter((e) => isHandover(e.type))
  const active = OPTIONS.some((o) => o.value === f) ? (f as string) : 'ALL'
  const shown = active === 'ALL' ? handovers : handovers.filter((e) => e.status === active)

  const rows: Row[] = shown.map((e) => ({
    id: e.id,
    cells: {
      contractNo: e.contracts.contractNo,
      contractor: party(e.contracts.contractors),
      subject: e.contracts.subject ?? '',
      type: fa(CONTRACT_END_KIND, e.type) || e.type,
      description: e.description,
      status: { text: fa(END_STATE, e.status) || e.status, tone: stateColor(e.status) },
      endDate: e.endDate ? faDate(e.endDate) : '',
      created: faDate(e.createdAt),
    },
  }))

  const contractRows: Row[] = handedContracts.map((c) => ({
    id: c.id,
    cells: {
      contractNo: c.contractNo,
      contractor: party(c.contractors),
      subject: c.subject ?? '',
      status: { text: fa(CONTRACT_STATUS, c.status), tone: stateColor(c.status) },
      amount: faMoney(c.currentAmount.toString()),
      notice: c.noticeDate ? faDate(c.noticeDate) : '',
      end: c.endDate ? faDate(c.endDate) : '',
    },
  }))

  const cardRows: Row[] = cards.map((c) => ({
    id: c.id,
    cells: {
      code: c.code,
      contractNo: c.contractNo,
      contractor: c.contractor,
      scope: [c.block, c.scopeLabel].filter(Boolean).join(' / '),
      reason: c.reason,
      checks: toFa(Array.isArray(c.checks) ? c.checks.length : 0),
      released: toFa(Array.isArray(c.released) ? c.released.length : 0),
      files: toFa(c._count.contract_end_files),
      reviews: toFa(c._count.contract_end_reviews),
      stage: { text: fa(CONTRACT_END_STAGE, c.stage), tone: stateColor(c.stage) },
      created: `${faDate(c.date)} · ${c.createdByName}`,
    },
  }))

  const pending = handovers.filter((e) => e.status === 'PENDING').length
  const head =
    handovers.length === 0
      ? `هیچ رسید تحویل موقتی ثبت نشده — ${toFa(totalEnds)} سند پایان پیمان و ${toFa(handedContracts.length)} عقد در وضعیت تحویل در سامانه است`
      : `${toFa(handovers.length)} رسید تحویل — ${toFa(pending)} در انتظار تأیید تحویل موقت`

  return (
    <>
      <div className="page-head">
        <h1>تحویل موقت</h1>
        <p>{head}</p>
      </div>

      <ListShell
        baseUrl="/supervision/handover"
        options={OPTIONS}
        active={active}
        searchPlaceholder="جست‌وجوی شمارهٔ عقد، پیمانکار یا شرح تحویل"
        scrollX={1250}
        empty={
          handovers.length === 0
            ? 'رسید تحویل موقتی ثبت نشده است'
            : 'رسیدی در این وضعیت وجود ندارد'
        }
        columns={[
          { title: 'شمارهٔ عقد', key: 'contractNo', width: 150, mono: true },
          { title: 'پیمانکار', key: 'contractor', width: 180 },
          { title: 'موضوع عقد', key: 'subject', width: 220 },
          { title: 'نوع پایان', key: 'type', width: 120 },
          { title: 'شرح تحویل', key: 'description' },
          { title: 'وضعیت', key: 'status', width: 140 },
          { title: 'تاریخ تحویل', key: 'endDate', width: 140, mono: true },
          { title: 'ثبت', key: 'created', width: 130, mono: true },
        ]}
        rows={rows}
      />

      <div className="page-head" style={{ marginTop: 26 }}>
        <h1 style={{ fontSize: 17 }}>عقود در وضعیت تحویل</h1>
        <p>
          {toFa(handedContracts.length)} عقد با وضعیت تحویل موقت یا تحویل قطعی — مبالغ بر پایهٔ مبلغ جاری عقد
        </p>
      </div>
      <ListShell
        baseUrl="/supervision/handover"
        searchPlaceholder="جست‌وجوی عقد، پیمانکار یا موضوع"
        scrollX={1100}
        empty="عقدی به مرحلهٔ تحویل نرسیده است"
        columns={[
          { title: 'شمارهٔ عقد', key: 'contractNo', width: 150, mono: true },
          { title: 'پیمانکار', key: 'contractor', width: 200 },
          { title: 'موضوع', key: 'subject', width: 260 },
          { title: 'وضعیت', key: 'status', width: 140 },
          { title: 'مبلغ جاری', key: 'amount', width: 180, align: 'left' },
          { title: 'ابلاغ', key: 'notice', width: 130, mono: true },
          { title: 'پایان قرارداد', key: 'end', width: 140, mono: true },
        ]}
        rows={contractRows}
      />

      <div className="page-head" style={{ marginTop: 26 }}>
        <h1 style={{ fontSize: 17 }}>کارت فرایند تحویل</h1>
        <p>
          {toFa(cards.length)} کارت درخواست تحویل با چک‌لیست بازرسان — {toFa(cards.reduce((s, c) => s + c._count.contract_end_files, 0))} پیوست
        </p>
      </div>
      <ListShell
        baseUrl="/supervision/handover"
        searchPlaceholder="جست‌وجوی کد کارت، عقد یا بلوک"
        scrollX={1400}
        empty="کارت فرایند تحویلی ثبت نشده است"
        columns={[
          { title: 'کد کارت', key: 'code', width: 130, mono: true },
          { title: 'شمارهٔ عقد', key: 'contractNo', width: 140, mono: true },
          { title: 'پیمانکار', key: 'contractor', width: 180 },
          { title: 'دامنه', key: 'scope', width: 160 },
          { title: 'علت / توضیح', key: 'reason', width: 240 },
          { title: 'چک‌لیست', key: 'checks', width: 90, align: 'center' },
          { title: 'آزادسازی', key: 'released', width: 100, align: 'center' },
          { title: 'پیوست', key: 'files', width: 80, align: 'center' },
          { title: 'بازدید', key: 'reviews', width: 80, align: 'center' },
          { title: 'مرحله', key: 'stage', width: 150 },
          { title: 'تاریخ و ثبت‌کننده', key: 'created', width: 190, mono: true },
        ]}
        rows={cardRows}
      />
    </>
  )
}
