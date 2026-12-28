import { redirect } from 'next/navigation'
import { auth } from '@/lib/auth'
import { db } from '@/lib/prisma'
import { toFa } from '@/lib/jalali'
import { StatGrid } from '@/components/ui/stat-grid'
import { LettersTable, type LetterRow } from './letters-table'

export const dynamic = 'force-dynamic'

export default async function LettersPage({ searchParams }: { searchParams: Promise<{ dir?: string }> }) {
  const session = await auth()
  const user = session?.user
  if (!user?.id) redirect('/login')

  const { dir } = await searchParams
  const direction = dir === 'OUTGOING' || dir === 'INCOMING' ? dir : undefined

  const [letters, incoming, outgoing, circulating, attachments] = await Promise.all([
    db.letters.findMany({
      where: direction ? { direction } : undefined,
      orderBy: [{ date: 'desc' }, { createdAt: 'desc' }],
      take: 200,
      include: { _count: { select: { attachments: true } } },
    }),
    db.letters.count({ where: { direction: 'INCOMING' } }),
    db.letters.count({ where: { direction: 'OUTGOING' } }),
    db.letters.count({ where: { stage: 'CIRCULATION' } }),
    db.attachments.count(),
  ])

  const rows: LetterRow[] = letters.map((r) => ({
    id: r.id,
    code: r.code,
    direction: r.direction,
    date: r.date,
    subject: r.subject,
    contractorName: r.contractorName,
    blockCode: r.blockCode,
    stage: r.stage,
    attachmentCount: r._count.attachments,
    createdByName: r.createdByName,
  }))

  return (
    <>
      <div className="page-head">
        <h1>نامه‌ها</h1>
        <p>دفتر مکاتبات پروژه — ثبت، چرخش و بایگانی نامه‌ها</p>
      </div>

      <StatGrid
        items={[
          { label: 'نامهٔ وارده', value: toFa(incoming), icon: 'inbox' },
          { label: 'نامهٔ صادره', value: toFa(outgoing), icon: 'send' },
          { label: 'در چرخش مدارک', value: toFa(circulating), icon: 'fileText' },
          { label: 'پیوست‌ها', value: toFa(attachments), icon: 'database' },
        ]}
      />

      <LettersTable rows={rows} dir={direction} />
    </>
  )
}
