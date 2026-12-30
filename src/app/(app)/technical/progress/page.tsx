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
          {toFa(board.blocks.length)} بلوک وزن‌دار — درصد از <b>گزارش‌های روزانه</b> محاسبه می‌شود
          ({toFa(board.daily.mappedCards)} از {toFa(board.daily.activityCards)} کارتِ فعالیت در {toFa(board.daily.reports)} گزارش).
          خانه‌ها را فقط برای اصلاحِ عدد باز کنید.
        </p>
      </div>

      <StatGrid
        items={[
          { label: 'پیشرفت کل پروژه', value: `${toFa(board.project.toFixed(2))}٪`, icon: 'fund', unit: '', sub: `${toFa(started)} بلوک درگیر، ${toFa(finished)} بلوک تمام‌شده` },
          { label: 'کارت‌های روزانه', value: `${toFa(board.daily.mappedCards)}/${toFa(board.daily.activityCards)}`, icon: 'checkSquare', sub: board.daily.lastDate ? `تازه‌ترین گزارش: ${faDate(board.daily.lastDate)}` : 'گزارش روزانه‌ای ثبت نشده' },
          { label: 'سهم اسکلت', value: `${toFa(30)}٪`, icon: 'apartment', sub: 'فونداسیون، اسکلت و دیوارچینی — یک کارِ انجام‌شده برای هر بلوک' },
          { label: 'سهم ساختار شکست کار', value: `${toFa(70)}٪`, icon: 'cluster', sub: `${toFa(board.blocks[0]?.phases.length ?? 0)} فاز بلوک اصلی و ${toFa(board.blocks.find((b) => b.type === 'z')?.phases.length ?? 0)} فاز پارکینگ` },
        ]}
      />

      <ProgressBoard blocks={board.blocks} scale={board.scale} daily={board.daily} />

      <div className="panel" style={{ padding: 14 }}>
        <div style={{ fontSize: 13, lineHeight: 2 }}>
          <b>چگونه جمع می‌شود:</b> هر بلوک ۱۰۰ واحد است — ۳۰ واحد آن فونداسیون، اسکلت و دیوارچینی است که انجام شده، و ۷۰ واحد
          باقی‌مانده بین فازها تقسیم می‌شود. چون جمع وزن فازهای بلوک اصلی ۸۴٫۱۷ و پارکینگ ۶۷٫۹ است، وزن هر فاز در همان نوع بلوک
          به ۷۰ بازمقیاس می‌شود تا پیشرفت از ۱۰۰٪ رد نشود. در کارتِ گزارش روزانه، درصدِ هر ریزفعالیت با وزنِ (زیرفاز × تسک) به فاز
          می‌رسد و تسکِ گزارش‌نشده صفر می‌ماند؛ درصد یک فازِ طبقه‌ای بر اساس <b>متراژ طبقات</b> میانگین گرفته می‌شود و فازهای
          سطح‌بلوک (نما، آسانسور، تاسیسات مشترک) یک عدد برای کل بلوک دارند. سهم هر بلوک از زیربنای آن می‌آید.
        </div>
      </div>

      {board.daily.skipped.length > 0 && (
        <div className="panel" style={{ padding: 14 }}>
          <div style={{ fontSize: 13, marginBottom: 6 }}>
            <b>{toFa(board.daily.skipped.length)} کارتِ گزارش روزانه</b> به ساختار شکست کار وصل نشد و در پیشرفت حساب نشده:
          </div>
          <ul style={{ margin: 0, paddingRight: 18, fontSize: 12, lineHeight: 2 }}>
            {board.daily.skipped.slice(0, 12).map((s, i) => (
              <li key={`${s.date}-${s.cardId}-${i}`}>
                <span className="mono">{faDate(s.date)}</span> — کارت {toFa(s.cardId)}: {s.reason}
              </li>
            ))}
          </ul>
        </div>
      )}
    </>
  )
}
