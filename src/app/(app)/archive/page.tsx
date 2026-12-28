import { auth, can } from '@/lib/auth'
import { redirect } from 'next/navigation'
import { db } from '@/lib/prisma'
import { faDate, toFa } from '@/lib/jalali'
import { ListShell, type FilterOption } from '@/components/ui/list-shell'
import type { Row } from '@/components/ui/data-table'
import {
  ATTACHMENT_KIND,
  CONTRACT_END_FILE_KIND,
  CONTRACT_END_STAGE,
  LETTER_STAGE,
  fa,
  stateColor,
} from '@/lib/labels'

export const dynamic = 'force-dynamic'

/** تاریخ پاکسازی داده‌های کارگاهی (میلادی ۲۰۲۶-۱۱-۲۵) */
const PURGE_FA_DATE = '۴ آذر ۱۴۰۵'

/* ---------- برچسب‌های محلی (در src/lib/labels.ts تعریف نشده‌اند) ---------- */
const SOURCE_FA: Record<string, string> = {
  ATTACHMENT: 'پیوست نامه‌ها',
  WBS: 'سند ساختار شکست کار',
  END_FILE: 'فایل خاتمه پیمان',
}
const SOURCE_TONE: Record<string, string> = { ATTACHMENT: 'blue', WBS: 'purple', END_FILE: 'geekblue' }
/** wbs_documents فیلد «نوع» ندارد؛ نوع از روی ماهیت جدول ساخته می‌شود */
const WBS_KIND_FA = 'برنامهٔ زمان‌بندی (WBS)'
const WBS_SOURCE_FA: Record<string, string> = {
  import: 'درون‌ریزی از MSP',
  msp: 'درون‌ریزی از MSP',
  manual: 'ورود دستی',
}
const WBS_STATE_FA: Record<string, string> = { ACTIVE: 'ویرایش فعال', SUPERSEDED: 'جایگزین‌شده' }

const OPTIONS: FilterOption[] = [
  { label: 'همه منابع', value: 'ALL' },
  { label: SOURCE_FA.ATTACHMENT, value: 'ATTACHMENT' },
  { label: SOURCE_FA.WBS, value: 'WBS' },
  { label: SOURCE_FA.END_FILE, value: 'END_FILE' },
]

const fmtSize = (bytes: number | null | undefined): string => {
  const n = Number(bytes ?? 0)
  if (!Number.isFinite(n) || n <= 0) return '—'
  if (n < 1024) return `${toFa(n)} بایت`
  if (n < 1024 * 1024) return `${toFa(Math.round(n / 1024))} کیلوبایت`
  return `${toFa((n / (1024 * 1024)).toFixed(1))} مگابایت`
}

export default async function DocumentArchivePage({
  searchParams,
}: {
  searchParams: Promise<{ f?: string }>
}) {
  const session = await auth()
  const user = session?.user
  if (!user?.id) redirect('/login')
  if (!can(user, 'P40', 'P1')) redirect('/taskbox')
  const { f } = await searchParams

  const [attachmentRows, wbsRows, endFileRows, archivedLetters] = await Promise.all([
    db.attachments.findMany({
      orderBy: { createdAt: 'desc' },
      take: 300,
      select: {
        id: true,
        kind: true,
        name: true,
        sizeBytes: true,
        uploadedByName: true,
        createdAt: true,
        letters: { select: { code: true, subject: true, contractorName: true, stage: true, date: true } },
      },
    }),
    db.wbs_documents.findMany({
      orderBy: { rev: 'desc' },
      take: 100,
      select: {
        id: true,
        rev: true,
        source: true,
        projectName: true,
        note: true,
        isActive: true,
        createdByName: true,
        createdAt: true,
      },
    }),
    db.contract_end_files.findMany({
      orderBy: { createdAt: 'desc' },
      take: 300,
      select: {
        id: true,
        kind: true,
        name: true,
        sizeBytes: true,
        uploadedByName: true,
        createdAt: true,
        contract_end_requests: { select: { code: true, contractNo: true, contractor: true, subject: true, stage: true } },
      },
    }),
    db.letters.count({ where: { stage: 'ARCHIVED' } }),
  ])

  type Entry = { source: string; row: Row }
  const entries: Entry[] = []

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
          holder: a.letters.contractorName,
          state: { text: fa(LETTER_STAGE, a.letters.stage), tone: stateColor(a.letters.stage) },
          size: fmtSize(a.sizeBytes),
          uploader: a.uploadedByName,
          date: faDate(a.createdAt),
        },
      },
    })
  }

  for (const w of wbsRows) {
    entries.push({
      source: 'WBS',
      row: {
        id: `wbs-${w.id}`,
        cells: {
          name: `${w.projectName} — ویرایش ${toFa(w.rev)}`,
          kind: { text: WBS_KIND_FA, tone: SOURCE_TONE.WBS },
          source: SOURCE_FA.WBS,
          ref: `REV-${toFa(w.rev)}`,
          subject: w.note || '—',
          holder: WBS_SOURCE_FA[w.source] ?? w.source,
          state: {
            text: w.isActive ? WBS_STATE_FA.ACTIVE : WBS_STATE_FA.SUPERSEDED,
            tone: w.isActive ? 'green' : 'default',
          },
          size: '—',
          uploader: w.createdByName,
          date: faDate(w.createdAt),
        },
      },
    })
  }

  for (const e of endFileRows) {
    entries.push({
      source: 'END_FILE',
      row: {
        id: `end-${e.id}`,
        cells: {
          name: e.name,
          kind: { text: fa(CONTRACT_END_FILE_KIND, e.kind), tone: SOURCE_TONE.END_FILE },
          source: SOURCE_FA.END_FILE,
          ref: e.contract_end_requests.code,
          subject: e.contract_end_requests.subject,
          holder: e.contract_end_requests.contractor,
          state: {
            text: fa(CONTRACT_END_STAGE, e.contract_end_requests.stage),
            tone: stateColor(e.contract_end_requests.stage),
          },
          size: fmtSize(e.sizeBytes),
          uploader: e.uploadedByName,
          date: faDate(e.createdAt),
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
        <h1>بایگانی مدارک</h1>
        <p>
          {total === 0
            ? `بایگانی هم‌اکنون خالی است — پس از پاکسازی ${PURGE_FA_DATE} هیچ پیوست نامه، سند ساختار شکست کار یا فایل خاتمه‌ای باقی نمانده است`
            : `${toFa(total)} مدرک بایگانی‌شده — ${toFa(attachmentRows.length)} پیوست نامه، ${toFa(wbsRows.length)} سند WBS، ${toFa(endFileRows.length)} فایل خاتمه · ${toFa(archivedLetters)} نامه در وضعیت بایگانی`}
        </p>
      </div>

      <ListShell
        baseUrl="/archive"
        options={OPTIONS}
        active={active}
        searchPlaceholder="جست‌وجوی نام فایل، موضوع یا پیمانکار"
        scrollX={1420}
        empty={
          total === 0
            ? `هیچ مدرکی در بایگانی نیست (داده‌های کارگاهی در ${PURGE_FA_DATE} پاکسازی شده است)`
            : 'مدرکی با این منبع یافت نشد'
        }
        columns={[
          { title: 'نام فایل', key: 'name', width: 230 },
          { title: 'نوع مدرک', key: 'kind', width: 150 },
          { title: 'منبع', key: 'source', width: 150 },
          { title: 'کد مرجع', key: 'ref', width: 130, mono: true },
          { title: 'موضوع', key: 'subject' },
          { title: 'طرف / ریشه', key: 'holder', width: 160 },
          { title: 'وضعیت پرونده', key: 'state', width: 140 },
          { title: 'حجم', key: 'size', width: 110, align: 'left' },
          { title: 'بارگذار', key: 'uploader', width: 140 },
          { title: 'تاریخ', key: 'date', width: 130, mono: true },
        ]}
        rows={shown.map((e) => e.row)}
      />
    </>
  )
}
