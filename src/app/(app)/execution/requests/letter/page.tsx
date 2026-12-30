import { auth, can } from '@/lib/auth'
import { redirect } from 'next/navigation'
import { db } from '@/lib/prisma'
import { toFa, jalaliLatin, clockNow } from '@/lib/jalali'
import { ListShell, type FilterOption } from '@/components/ui/list-shell'
import type { Row } from '@/components/ui/data-table'
import { DocForm, type DocField } from '@/components/docs/doc-form'
import { LETTER_CONTENT, LETTER_DIRECTION, LETTER_STAGE, fa, stateColor } from '@/lib/labels'

export const dynamic = 'force-dynamic'

const OPTIONS: FilterOption[] = [
  { label: 'همه', value: 'ALL' },
  ...Object.entries(LETTER_STAGE).map(([value, label]) => ({ label, value })),
]

export default async function ContractorLettersPage({ searchParams }: { searchParams: Promise<{ f?: string }> }) {
  const session = await auth()
  const user = session?.user
  if (!user?.id) redirect('/login')
  if (!can(user, 'P1', 'P29', 'P6')) redirect('/taskbox')
  const { f } = await searchParams

  // در مدل بازیابی‌شده فیلد مخصوص «درخواست نامه» وجود ندارد؛ جریان «نامه به پیمانکار»
  // همان نامه‌های صادره (direction = OUTGOING) است، پس کوئری روی همین ستون بسته شده است.
  const [rows, total, circulating, contracts, blocks] = await Promise.all([
    db.letters.findMany({
      where: { direction: 'OUTGOING' },
      orderBy: [{ date: 'desc' }, { createdAt: 'desc' }],
      take: 300,
      include: { _count: { select: { attachments: true } } },
    }),
    db.letters.count(),
    db.letters.count({ where: { stage: 'CIRCULATION' } }),
    db.contractors.findMany({ where: { active: true }, select: { id: true, companyName: true, firstName: true, lastName: true }, orderBy: { id: 'asc' } }),
    db.blocks.findMany({ select: { code: true }, orderBy: { code: 'asc' } }),
  ])

  const active = OPTIONS.some((o) => o.value === f) ? (f as string) : 'ALL'
  const shown = active === 'ALL' ? rows : rows.filter((r) => r.stage === active)

  const data: Row[] = shown.map((r) => ({
    id: r.id,
    cells: {
      code: { text: r.code, href: `/docs/letter-out/${r.id}` },
      refNo: r.refNo,
      subject: r.subject,
      contractor: r.contractorName,
      place: [r.blockCode, r.scopeLabel].filter(Boolean).join(' / '),
      direction: fa(LETTER_DIRECTION, r.direction),
      contentType: fa(LETTER_CONTENT, r.contentType),
      revision: toFa(r.revision),
      files: toFa(r._count.attachments),
      stage: { text: fa(LETTER_STAGE, r.stage), tone: stateColor(r.stage) },
      sent: r.sentAt,
      created: r.createdByName,
      date: [toFa(r.date), toFa(r.time)].filter(Boolean).join(' · '),
    },
  }))

  const archived = rows.filter((r) => r.stage === 'ARCHIVED').length

  const fields: DocField[] = [
    { name: 'subject', label: 'موضوع', required: true, span: 3 },
    { name: 'body', label: 'متن نامه', type: 'textarea', rows: 4, required: true, span: 3 },
    {
      name: 'contractorId',
      label: 'طرف حساب',
      type: 'select',
      required: true,
      copyTo: 'contractorName',
      options: contracts.map((c) => ({ value: c.id, label: c.companyName || `${c.firstName ?? ''} ${c.lastName ?? ''}`.trim() || c.id })),
    },
    { name: 'blockCode', label: 'بلوک', type: 'select', options: blocks.map((b) => ({ value: b.code, label: b.code })) },
    { name: 'contentType', label: 'نوع محتوا', type: 'select', options: Object.entries(LETTER_CONTENT).map(([value, label]) => ({ value, label })) },
    { name: 'scopeLabel', label: 'محل', compose: 'بلوک %blockCode%' },
  ]

  return (
    <>
      <div className="page-head">
        <h1>نامه به پیمانکار</h1>
        <p>
          {toFa(rows.length)} نامهٔ صادره به پیمانکار از {toFa(total)} نامهٔ دفتر — {toFa(archived)} بایگانی‌شده،{' '}
          {toFa(circulating)} در چرخش مدارک (فیلد جداگانهٔ «درخواست نامه» در دیتابیس نیست)
        </p>
      </div>

      {can(user, 'P29') && (
        <div style={{ marginBottom: 14 }}>
          <DocForm
            doc="letter-out"
            fields={fields}
            submitLabel="ثبت نامه و ارسال به کارتابل فنی"
            staticData={{ direction: 'OUTGOING', date: jalaliLatin(), time: clockNow() }}
            successPath="/docs/letter-out/"
          />
        </div>
      )}

      <ListShell
        baseUrl="/execution/requests/letter"
        options={OPTIONS}
        active={active}
        searchPlaceholder="جست‌وجوی کد، موضوع یا پیمانکار"
        scrollX={1600}
        empty="هنوز نامه‌ای به پیمانکار ثبت نشده است"
        columns={[
          { title: 'کد', key: 'code', width: 130, mono: true },
          { title: 'شمارهٔ ارجاع', key: 'refNo', width: 130, mono: true },
          { title: 'موضوع', key: 'subject' },
          { title: 'پیمانکار', key: 'contractor', width: 180 },
          { title: 'محل', key: 'place', width: 160 },
          { title: 'جهت', key: 'direction', width: 100 },
          { title: 'نوع محتوا', key: 'contentType', width: 120 },
          { title: 'ویرایش', key: 'revision', width: 90, align: 'center', mono: true },
          { title: 'پیوست', key: 'files', width: 90, align: 'center', mono: true },
          { title: 'مرحله', key: 'stage', width: 150 },
          { title: 'ارسال', key: 'sent', width: 120, mono: true },
          { title: 'ثبت‌کننده', key: 'created', width: 140 },
          { title: 'تاریخ', key: 'date', width: 150, mono: true },
        ]}
        rows={data}
      />
    </>
  )
}
