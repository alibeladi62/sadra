import { auth, can } from '@/lib/auth'
import { redirect } from 'next/navigation'
import { buildBoard } from '@/lib/wbs/progress'
import { ProgressBoard } from './progress-board'
import { StatGrid } from '@/components/ui/stat-grid'
import { faDate, toFa } from '@/lib/jalali'

export const dynamic = 'force-dynamic'

export default async function ProgressPage() {
  const session = await auth()
  if (!session?.user?.id) redirect('/login')
  const user = session.user
  if (!can(user, 'P11', 'P23', 'P5')) redirect('/taskbox')

  const board = await buildBoard()
  const finished = board.blocks.filter((b) => b.total >= 99.5).length
  const started = board.blocks.filter((b) => b.total > 0).length

  return (
    <>
      <div className="page-head">
        <h1>پیشرفت فیزیکی</h1>
        <p>
          {toFa(board.blocks.length)} بلوک وزن‌دار — درصد هر خانه را کلیک کنید و پیشرفت را ثبت کنید. عددها با وزن واقعی کار جمع
          می‌شوند، نه میانگین سادهٔ گزارش‌ها.
        </p>
      </div>

      <StatGrid
        items={[
          { label: 'پیشرفت کل پروژه', value: `${toFa(board.project.toFixed(2))}٪`, icon: 'fund', unit: '', sub: `${toFa(started)} بلوک درگیر، ${toFa(finished)} بلوک تمام‌شده` },
          { label: 'ثبت‌های پیشرفت', value: toFa(board.entries), icon: 'checkSquare', sub: board.lastUpdate ? `آخرین ثبت: ${faDate(board.lastUpdate)}` : 'هنوز ثبتی انجام نشده' },
          { label: 'سهم اسکلت', value: `${toFa(30)}٪`, icon: 'apartment', sub: 'فونداسیون، اسکلت و دیوارچینی — یک کارِ انجام‌شده برای هر بلوک' },
          { label: 'سهم ساختار شکست کار', value: `${toFa(70)}٪`, icon: 'cluster', sub: `${toFa(board.blocks[0]?.phases.length ?? 0)} فاز بلوک اصلی و ${toFa(board.blocks.find((b) => b.type === 'z')?.phases.length ?? 0)} فاز پارکینگ` },
        ]}
      />

      <ProgressBoard blocks={board.blocks} scale={board.scale} />

      <div className="panel" style={{ padding: 14 }}>
        <div style={{ fontSize: 13, lineHeight: 2 }}>
          <b>چگونه جمع می‌شود:</b> هر بلوک ۱۰۰ واحد است — ۳۰ واحد آن فونداسیون، اسکلت و دیوارچینی است که انجام شده، و ۷۰ واحد
          باقی‌مانده بین فازها تقسیم می‌شود. چون جمع وزن فازهای بلوک اصلی ۸۴٫۱۷ و پارکینگ ۶۷٫۹ است، وزن هر فاز در همان نوع بلوک
          به ۷۰ بازمقیاس می‌شود تا پیشرفت از ۱۰۰٪ رد نشود. درصد یک فازِ طبقه‌ای بر اساس <b>متراژ طبقات</b> میانگین گرفته می‌شود و
          فازهای سطح‌بلوک (نما، آسانسور، تاسیسات مشترک) یک عدد برای کل بلوک دارند. سهم هر بلوک از زیربنای آن می‌آید.
        </div>
      </div>
    </>
  )
}
