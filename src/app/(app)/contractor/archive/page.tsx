import { auth } from '@/lib/auth'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { db } from '@/lib/prisma'
import { faDate, toFa } from '@/lib/jalali'
import { ListShell, type FilterOption } from '@/components/ui/list-shell'
import type { Row } from '@/components/ui/data-table'
import {
  ATTACHMENT_KIND,
  CONTRACTOR_FILE_KIND,
  CONTRACTOR_REQUEST_STAGE,
  LETTER_STAGE,
  fa,
  stateColor,
} from '@/lib/labels'

export const dynamic = 'force-dynamic'

/** تاریخ پاکسازی داده‌های کارگاهی (میلادی ۲۰۲۶-۱۱-۲۵) */
const PURGE_FA_DATE = '۴ آذر ۱۴۰۵'

/* ---------- برچسب‌های محلی (در src/lib/labels.ts تعریف نشده‌اند) ---------- */
const SOURCE_FA: Record<string, string> = {
  CFILE: 'مدارک پروندهٔ پیمانکار',
  ATTACHMENT: 'پیوست نامه‌ها',
}
const SOURCE_TONE: Record<string, string> = { CFILE: 'geekblue', ATTACHMENT: 'blue' }

const OPTIONS: FilterOption[] = [
  { label: 'همه منابع', value: 'ALL' },
  { label: SOURCE_FA.CFILE, value: 'CFILE' },
  { label: SOURCE_FA.ATTACHMENT, value: 'ATTACHMENT' },
]

const fmtSize = (bytes: number | null | undefined): string => {
  const n = Number(bytes ?? 0)
  if (!Number.isFinite(n) || n <= 0) return '—'
  if (n < 1024) return `${toFa(n)} بایت`
  if (n < 1024 * 1024) return `${toFa(Math.round(n / 1024))} کیلوبایت`
  return `${toFa((n / (1024 * 1024)).toFixed(1))} مگابایت`
}

export default async function ContractorArchivePage({
  searchParams,
}: {
  searchParams: Promise<{ f?: string }>
}) {
  const session = await auth()
  const user = session?.user
  if (!user?.id) redirect('/login')
  const { f } = await searchParams

  const contractorId = user.contractorId
  if (!contractorId) {
    return (
      <>
        <div className="page-head">
          <h1>بایگانی مدارک پیمانکار</h1>
          <p>این بخش ویژهٔ حساب‌های متصل به پروندهٔ پیمانکار است</p>
        </div>
        <div className="panel panel-pad">
          <div style={{ fontSize: 14, fontWeight: 600, marginBottom: 8 }}>مدارکی برای نمایش وجود ندارد</div>
          <p className="muted" style={{ margin: 0, fontSize: 13, lineHeight: 2 }}>
            حساب شما ({user.firstName} {user.lastName} — {user.roleNameFa}) به هیچ پروندهٔ پیمانکاری متصل نیست؛ این
            بایگانی فقط مدارک همان پیمانکار را نشان می‌دهد. برای پیگیری کارتابل خود به بخش «کارتابل من» مراجعه کنید.
          </p>
          <div style={{ display: 'flex', gap: 6, marginTop: 14 }}>
            <Link href="/taskbox" className="nav-link" style={{ display: 'inline-flex', color: 'var(--accent)' }}>
              بازگشت به کارتابل
            </Link>
            <Link href="/contractor" className="nav-link" style={{ display: 'inline-flex', color: 'var(--accent)' }}>
              پرتال پیمانکار
            </Link>
          </div>
        </div>
      </>
    )
  }

  const contractor = await db.contractors.findUnique({
    where: { id: contractorId },
    select: { id: true, companyName: true, firstName: true, lastName: true },
  })

  const displayName =
    contractor?.companyName?.trim() || [contractor?.firstName, contractor?.lastName].filter(Boolean).join(' ') || ''

  const [fileRows, attachmentRows] = await Promise.all([
    // contractor_request_files فقط از طریق درخواست اخذ پیمانکار (activatedContractorId) به پیمانکار وصل می‌شود
    db.contractor_request_files.findMany({
      where: { contractor_requests: { activatedContractorId: contractorId } },
      orderBy: { createdAt: 'desc' },
      take: 300,
      select: {
        id: true,
        kind: true,
        name: true,
        sizeBytes: true,
        uploadedByName: true,
        createdAt: true,
        contractor_requests: { select: { code: true, subject: true, scopeLabel: true, contractNo: true, stage: true } },
      },
    }),
    db.attachments.findMany({
      where: { letters: { contractorId } },
      orderBy: { createdAt: 'desc' },
      take: 300,
      select: {
        id: true,
        kind: true,
        name: true,
        sizeBytes: true,
        uploadedByName: true,
        createdAt: true,
        letters: { select: { code: true, subject: true, date: true, stage: true } },
      },
    }),
  ])

  type Entry = { source: string; row: Row }
  const entries: Entry[] = []

  for (const r of fileRows) {
    entries.push({
      source: 'CFILE',
      row: {
        id: `cfile-${r.id}`,
        cells: {
          name: r.name,
          kind: { text: fa(CONTRACTOR_FILE_KIND, r.kind), tone: SOURCE_TONE.CFILE },
          source: SOURCE_FA.CFILE,
          ref: r.contractor_requests.code,
          subject: r.contractor_requests.subject,
          contract: r.contractor_requests.contractNo || r.contractor_requests.scopeLabel,
          state: {
            text: fa(CONTRACTOR_REQUEST_STAGE, r.contractor_requests.stage),
            tone: stateColor(r.contractor_requests.stage),
          },
          size: fmtSize(r.sizeBytes),
          uploader: r.uploadedByName,
          date: faDate(r.createdAt),
        },
      },
    })
  }

  for (const a of attachmentRows) {
    entries.push({
      source: 'ATTACHMENT',
      row: {
        id: `att-${a.id}`,
        cells: {
          name: a.name,
          kind: { text: fa(ATTACHMENT_KIND, a.kind), tone: SOURCE_TONE.ATTACHMENT },
          source: SOURCE_FA.ATTACHMENT,
          ref: a.letters.code,
          subject: a.letters.subject,
          contract: '',
          state: { text: fa(LETTER_STAGE, a.letters.stage), tone: stateColor(a.letters.stage) },
          size: fmtSize(a.sizeBytes),
          uploader: a.uploadedByName,
          date: faDate(a.createdAt),
        },
      },
    })
  }

  const active = OPTIONS.some((o) => o.value === f) ? (f as string) : 'ALL'
  const shown = active === 'ALL' ? entries : entries.filter((e) => e.source === active)
  const total = entries.length

  return (
    <>
      <div className="page-head">
        <h1>بایگانی مدارک پیمانکار</h1>
        <p>
          {total === 0
            ? `بایگانی شما هم‌اکنون خالی است — نه فایل پروندهٔ پیمانکار و نه پیوست نامه‌ای پس از پاکسازی ${PURGE_FA_DATE} باقی مانده است`
            : `${toFa(total)} مدرک برای ${displayName} — ${toFa(fileRows.length)} فایل پروندهٔ پیمانکار، ${toFa(attachmentRows.length)} پیوست نامه`}
        </p>
      </div>

      <ListShell
        baseUrl="/contractor/archive"
        options={OPTIONS}
        active={active}
        searchPlaceholder="جست‌وجوی نام فایل، موضوع یا کد مرجع"
        scrollX={1380}
        empty={
          total === 0
            ? `هیچ مدرکی در بایگانی این پیمانکار نیست (داده‌های کارگاهی در ${PURGE_FA_DATE} پاکسازی شده است)`
            : 'مدرکی با این منبع یافت نشد'
        }
        columns={[
          { title: 'نام فایل', key: 'name', width: 230 },
          { title: 'نوع مدرک', key: 'kind', width: 160 },
          { title: 'منبع', key: 'source', width: 170 },
          { title: 'کد مرجع', key: 'ref', width: 130, mono: true },
          { title: 'موضوع', key: 'subject' },
          { title: 'شماره عقد', key: 'contract', width: 140, mono: true },
          { title: 'وضعیت پرونده', key: 'state', width: 150 },
          { title: 'حجم', key: 'size', width: 110 },
          { title: 'بارگذار', key: 'uploader', width: 140 },
          { title: 'تاریخ', key: 'date', width: 130, mono: true },
        ]}
        rows={shown.map((e) => e.row)}
      />
    </>
  )
}
