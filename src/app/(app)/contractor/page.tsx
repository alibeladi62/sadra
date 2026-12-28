import { auth } from '@/lib/auth'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { db } from '@/lib/prisma'
import { faDate, faNumber, toFa } from '@/lib/jalali'
import { ListShell } from '@/components/ui/list-shell'
import type { Row } from '@/components/ui/data-table'
import {
  CONTRACT_STATUS,
  DISCIPLINE_FA,
  LETTER_CONTENT,
  LETTER_DIRECTION,
  LETTER_STAGE,
  PERMIT_STATUS,
  PERSON_TYPE,
  STATEMENT_STAGE,
  fa,
  stateColor,
} from '@/lib/labels'

export const dynamic = 'force-dynamic'

/** تاریخ پاکسازی داده‌های کارگاهی (میلادی ۲۰۲۶-۱۱-۲۵) */
const PURGE_FA_DATE = '۴ آذر ۱۴۰۵'

const TABS = [
  { key: 'contracts', label: 'قراردادها' },
  { key: 'statements', label: 'صورت‌وضعیت‌ها' },
  { key: 'permits', label: 'پرمیت‌ها' },
  { key: 'letters', label: 'نامه‌ها' },
] as const

const money = (v: unknown): string => faNumber(String(v ?? '0'))

export default async function ContractorPortalPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>
}) {
  const session = await auth()
  const user = session?.user
  if (!user?.id) redirect('/login')
  const { tab } = await searchParams
  const activeTab = (TABS.some((t) => t.key === tab) ? tab : 'contracts') as (typeof TABS)[number]['key']

  const contractorId = user.contractorId

  /* ---------- پرتال فقط برای حساب‌های پیمانکار است ---------- */
  if (!contractorId) {
    return (
      <>
        <div className="page-head">
          <h1>پرتال پیمانکار</h1>
          <p>این بخش ویژهٔ حساب‌های متصل به پروندهٔ پیمانکار است</p>
        </div>
        <div className="panel panel-pad">
          <div style={{ fontSize: 14, fontWeight: 600, marginBottom: 8 }}>دسترسی به پروندهٔ پیمانکار ندارید</div>
          <p className="muted" style={{ margin: 0, fontSize: 13, lineHeight: 2 }}>
            حساب شما ({user.firstName} {user.lastName} — {user.roleNameFa}) به هیچ پروندهٔ پیمانکاری متصل نیست، بنابراین
            قرارداد، صورت‌وضعیت، پرمیت و نامه‌ای برای نمایش در این بخش وجود ندارد. برای پیگیری کارتابل خود به بخش
            «کارتابل من» مراجعه کنید؛ در صورت نیاز به دسترسی پیمانکار با مدیر سامانه تماس بگیرید.
          </p>
          <div style={{ marginTop: 14 }}>
            <Link href="/taskbox" className="nav-link" style={{ display: 'inline-flex', color: 'var(--accent)' }}>
              بازگشت به کارتابل
            </Link>
          </div>
        </div>
      </>
    )
  }

  const contractor = await db.contractors.findUnique({ where: { id: contractorId } })

  if (!contractor) {
    const contractorCount = await db.contractors.count()
    return (
      <>
        <div className="page-head">
          <h1>پرتال پیمانکار</h1>
          <p>پروندهٔ پیمانکار متصل به این حساب یافت نشد</p>
        </div>
        <div className="panel panel-pad">
          <p className="muted" style={{ margin: 0, fontSize: 13, lineHeight: 2 }}>
            حساب شما به شناسهٔ پیمانکار «{contractorId}» متصل است، اما چنین پرونده‌ای در جدول پیمانکاران وجود ندارد
            (هم‌اکنون {toFa(contractorCount)} پروندهٔ پیمانکار ثبت شده است — داده‌های کارگاهی پس از پاکسازی{' '}
            {PURGE_FA_DATE} خالی هستند). تا زمان تعریف مجدد پرونده، قراردادی برای نمایش نیست.
          </p>
          <div style={{ marginTop: 14 }}>
            <Link href="/taskbox" className="nav-link" style={{ display: 'inline-flex', color: 'var(--accent)' }}>
              بازگشت به کارتابل
            </Link>
          </div>
        </div>
      </>
    )
  }

  const displayName =
    contractor.companyName?.trim() || [contractor.firstName, contractor.lastName].filter(Boolean).join(' ')

  const contracts = await db.contracts.findMany({
    where: { contractorId },
    orderBy: [{ contractDate: 'desc' }, { contractNo: 'desc' }],
    take: 200,
  })
  const contractNos = contracts.map((c) => c.contractNo)

  const [statements, permits, letters] = await Promise.all([
    db.statement_requests.findMany({
      // صورت‌وضعیت فقط contractNo و نام متنی پیمانکار را دارد (بدون کلید خارجی)
      where: { OR: [{ contractNo: { in: contractNos } }, { contractor: displayName }] },
      orderBy: [{ date: 'desc' }, { createdAt: 'desc' }],
      take: 200,
    }),
    db.permit_requests.findMany({
      where: { OR: [{ contractNo: { in: contractNos } }, { contractor: displayName }] },
      orderBy: { submittedAt: 'desc' },
      take: 200,
    }),
    db.letters.findMany({
      where: { contractorId },
      orderBy: [{ date: 'desc' }, { createdAt: 'desc' }],
      take: 200,
      include: { _count: { select: { attachments: true } } },
    }),
  ])

  const contractRows: Row[] = contracts.map((c) => ({
    id: c.id,
    cells: {
      contractNo: c.contractNo,
      subject: c.subject ?? '',
      status: { text: fa(CONTRACT_STATUS, c.status), tone: stateColor(c.status) },
      contractDate: faDate(c.contractDate),
      noticeDate: faDate(c.noticeDate),
      endDate: faDate(c.endDate),
      initialAmount: money(c.initialAmount),
      currentAmount: money(c.currentAmount),
      increasePct: `${toFa(Number(c.increasePct))}٪`,
    },
  }))

  const statementRows: Row[] = statements.map((s) => ({
    id: s.id,
    cells: {
      code: s.code,
      no: `صورت‌وضعیت ${toFa(s.no)}`,
      contractNo: s.contractNo,
      subject: s.subject,
      stage: { text: fa(STATEMENT_STAGE, s.stage), tone: stateColor(s.stage) },
      revision: toFa(s.revision),
      amount: money(s.initialAmount),
      created: s.createdByName,
      date: faDate(s.date),
    },
  }))

  const permitRows: Row[] = permits.map((p) => ({
    id: p.id,
    cells: {
      code: p.code,
      permitName: p.permitName,
      subject: p.subject,
      place: [p.blockCode, p.floorCode].filter(Boolean).join(' / ') || p.scopeLabel,
      discipline: DISCIPLINE_FA[p.discipline] ?? p.discipline,
      contractNo: p.contractNo,
      status: { text: fa(PERMIT_STATUS, p.status), tone: stateColor(p.status) },
      date: faDate(p.submittedAt),
    },
  }))

  const letterRows: Row[] = letters.map((l) => ({
    id: l.id,
    cells: {
      code: l.code,
      direction: { text: fa(LETTER_DIRECTION, l.direction), tone: l.direction === 'OUTGOING' ? 'blue' : 'green' },
      contentType: fa(LETTER_CONTENT, l.contentType),
      subject: l.subject,
      block: l.blockCode,
      stage: { text: fa(LETTER_STAGE, l.stage), tone: stateColor(l.stage) },
      attachments: toFa(l._count.attachments),
      created: l.createdByName,
      date: faDate(l.date),
    },
  }))

  const openStatements = statements.filter((s) => s.stage !== 'CLOSED').length
  const openPermits = permits.filter((p) => p.status === 'PENDING' || p.status === 'SUP_REVIEW').length
  const unreadLetters = letters.filter((l) => l.stage !== 'ARCHIVED').length
  const activeContracts = contracts.filter((c) => c.status === 'ACTIVE' || c.status === 'EXTENDED').length

  const groups = [
    {
      key: 'contracts' as const,
      text: `${toFa(contracts.length)} قرارداد (${toFa(activeContracts)} مورد جاری یا تمدیدشده)`,
    },
    {
      key: 'statements' as const,
      text: `${toFa(statements.length)} صورت‌وضعیت (${toFa(openStatements)} مورد هنوز بسته نشده)`,
    },
    {
      key: 'permits' as const,
      text: `${toFa(permits.length)} پرمیت (${toFa(openPermits)} مورد در انتظار تصمیم)`,
    },
    {
      key: 'letters' as const,
      text: `${toFa(letters.length)} نامه (${toFa(unreadLetters)} مورد هنوز بایگانی نشده)`,
    },
  ]

  const table =
    activeTab === 'statements' ? (
      <ListShell
        baseUrl="/contractor"
        searchPlaceholder="جست‌وجوی کد، موضوع یا شماره عقد"
        scrollX={1200}
        empty="هنوز صورت‌وضعیتی برای این پیمانکار ثبت نشده است"
        columns={[
          { title: 'کد', key: 'code', width: 130, mono: true },
          { title: 'شماره', key: 'no', width: 130 },
          { title: 'شماره عقد', key: 'contractNo', width: 150, mono: true },
          { title: 'موضوع', key: 'subject' },
          { title: 'مرحله', key: 'stage', width: 140 },
          { title: 'ویرایش', key: 'revision', width: 90, align: 'center' },
          { title: 'مبلغ اولیه', key: 'amount', width: 140, align: 'left' },
          { title: 'ثبت‌کننده', key: 'created', width: 140 },
          { title: 'تاریخ', key: 'date', width: 130, mono: true },
        ]}
        rows={statementRows}
      />
    ) : activeTab === 'permits' ? (
      <ListShell
        baseUrl="/contractor"
        searchPlaceholder="جست‌وجوی کد، موضوع یا محل کار"
        scrollX={1150}
        empty="هنوز پرمیتی برای این پیمانکار ثبت نشده است"
        columns={[
          { title: 'کد', key: 'code', width: 130, mono: true },
          { title: 'نوع پرمیت', key: 'permitName', width: 170 },
          { title: 'موضوع', key: 'subject' },
          { title: 'محل', key: 'place', width: 140, mono: true },
          { title: 'رشته', key: 'discipline', width: 150 },
          { title: 'شماره عقد', key: 'contractNo', width: 150, mono: true },
          { title: 'وضعیت', key: 'status', width: 140 },
          { title: 'تاریخ', key: 'date', width: 130, mono: true },
        ]}
        rows={permitRows}
      />
    ) : activeTab === 'letters' ? (
      <ListShell
        baseUrl="/contractor"
        searchPlaceholder="جست‌وجوی کد، موضوع یا شماره نامه"
        scrollX={1200}
        empty="هنوز نامه‌ای برای این پیمانکار ثبت نشده است"
        columns={[
          { title: 'کد', key: 'code', width: 130, mono: true },
          { title: 'جهت', key: 'direction', width: 110 },
          { title: 'نوع محتوا', key: 'contentType', width: 120 },
          { title: 'موضوع', key: 'subject' },
          { title: 'بلوک', key: 'block', width: 100, mono: true },
          { title: 'مرحله', key: 'stage', width: 140 },
          { title: 'پیوست', key: 'attachments', width: 90, align: 'center' },
          { title: 'تنظیم‌کننده', key: 'created', width: 140 },
          { title: 'تاریخ', key: 'date', width: 130, mono: true },
        ]}
        rows={letterRows}
      />
    ) : (
      <ListShell
        baseUrl="/contractor"
        searchPlaceholder="جست‌وجوی شماره عقد یا موضوع"
        scrollX={1250}
        empty="هنوز قراردادی برای این پیمانکار تعریف نشده است"
        columns={[
          { title: 'شماره عقد', key: 'contractNo', width: 150, mono: true },
          { title: 'موضوع', key: 'subject' },
          { title: 'وضعیت', key: 'status', width: 130 },
          { title: 'تاریخ عقد', key: 'contractDate', width: 130, mono: true },
          { title: 'تاریخ ابلاغ', key: 'noticeDate', width: 130, mono: true },
          { title: 'پایان', key: 'endDate', width: 130, mono: true },
          { title: 'مبلغ اولیه', key: 'initialAmount', width: 140, align: 'left' },
          { title: 'مبلغ فعلی', key: 'currentAmount', width: 140, align: 'left' },
          { title: 'سقف افزایش', key: 'increasePct', width: 110, align: 'center' },
        ]}
        rows={contractRows}
      />
    )

  return (
    <>
      <div className="page-head">
        <h1>پرتال پیمانکار</h1>
        <p>
          {toFa(contracts.length)} قرارداد · {toFa(statements.length)} صورت‌وضعیت · {toFa(permits.length)} پرمیت ·{' '}
          {toFa(letters.length)} نامه — {displayName} ({fa(PERSON_TYPE, contractor.type)}
          {contractor.nationalId ? ` · شناسه: ${contractor.nationalId}` : ''}
          {contractor.blocks.length ? ` · ${toFa(contractor.blocks.length)} بلوک` : ''})
        </p>
      </div>

      <div className="panel panel-pad" style={{ marginBottom: 14 }}>
        {groups.map((g) => (
          <div key={g.key} style={{ display: 'flex', gap: 8, alignItems: 'center', fontSize: 13, padding: '4px 0' }}>
            <span aria-hidden style={{ width: 6, height: 6, borderRadius: 99, background: 'var(--accent)', flex: '0 0 6px' }} />
            <Link href={g.key === 'contracts' ? '/contractor' : `/contractor?tab=${g.key}`} style={{ fontWeight: 600 }}>
              {TABS.find((t) => t.key === g.key)?.label}
            </Link>
            <span className="muted">— {g.text}</span>
          </div>
        ))}
        <div style={{ display: 'flex', gap: 8, alignItems: 'center', fontSize: 13, padding: '4px 0' }}>
          <span aria-hidden style={{ width: 6, height: 6, borderRadius: 99, background: 'var(--accent)', flex: '0 0 6px' }} />
          <Link href="/contractor/archive" style={{ fontWeight: 600 }}>
            بایگانی مدارک من
          </Link>
          <span className="muted">— مدارک ثبت‌نام و پیوست‌های نامه‌ها</span>
        </div>
      </div>

      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 12 }}>
        {TABS.map((t) => (
          <Link
            key={t.key}
            href={t.key === 'contracts' ? '/contractor' : `/contractor?tab=${t.key}`}
            className="nav-link"
            style={{
              border: `1px solid ${activeTab === t.key ? 'var(--accent)' : 'var(--border-color)'}`,
              background: activeTab === t.key ? 'var(--accent-soft)' : 'var(--bg-panel)',
              color: activeTab === t.key ? 'var(--accent)' : undefined,
              fontWeight: activeTab === t.key ? 600 : undefined,
              borderRadius: 'var(--radius-sm)',
              padding: '6px 14px',
              fontSize: 13,
            }}
          >
            {t.label}
          </Link>
        ))}
      </div>

      {table}
    </>
  )
}
