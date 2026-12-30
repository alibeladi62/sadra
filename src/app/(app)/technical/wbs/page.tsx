import { auth } from '@/lib/auth'
import { redirect } from 'next/navigation'
import { db } from '@/lib/prisma'
import { toFa } from '@/lib/jalali'
import { DataTable, type Row } from '@/components/ui/data-table'
import { buildBoard } from '@/lib/wbs/progress'
import { SKELETON_WEIGHT, WBS_WEIGHT } from '@/lib/wbs/weights'

export const dynamic = 'force-dynamic'

export default async function WbsPage() {
  const session = await auth()
  if (!session?.user?.id) redirect('/login')

  const [blocks, board, nodeCounts, leafCounts] = await Promise.all([
    db.blocks.findMany({ orderBy: { code: 'asc' }, include: { floors: { orderBy: { level: 'asc' } } } }),
    buildBoard(),
    db.wbs_nodes.groupBy({ by: ['mode', 'level'], where: { mode: { not: null } }, _count: { id: true } }),
    db.wbs_nodes.groupBy({ by: ['mode', 'phase'], where: { mode: { not: null }, level: 3 }, _count: { id: true } }),
  ])
  const count = (mode: string, level: number) => nodeCounts.find((c) => c.mode === mode && c.level === level)?._count.id ?? 0
  const leaves = (mode: string, phase: string) => leafCounts.find((c) => c.mode === mode && c.phase === phase)?._count.id ?? 0

  const shareOf = new Map(board.blocks.map((b) => [b.code, b]))
  const rows: Row[] = blocks.map((b) => ({
    id: b.id,
    cells: {
      code: b.code,
      zone: b.zone,
      floors: toFa(b.floors.length),
      levels: b.floors.map((f) => f.name).join('، '),
      area: b.area ? toFa(Math.round(Number(b.area))) : '',
      share: shareOf.has(b.code) ? `${toFa((shareOf.get(b.code)!.share).toFixed(3))}٪` : '',
      done: shareOf.has(b.code) ? { text: `${toFa(shareOf.get(b.code)!.total.toFixed(2))}٪`, tone: shareOf.get(b.code)!.total > 0 ? 'blue' : 'default' } : '',
    },
  }))

  const phaseRows: Row[] = board.blocks[0]
    ? (['main', 'z'] as const).flatMap((type) => {
        const ref = board.blocks.find((b) => b.type === type)
        if (!ref) return []
        const skeleton = { id: `${type}-S0`, cells: { mode: type === 'main' ? 'اصلی' : 'پارکینگ Z', code: 'S0', title: 'فونداسیون، اسکلت و دیوارچینی', weight: toFa(SKELETON_WEIGHT), norm: toFa(SKELETON_WEIGHT), scope: 'یک‌بار برای بلوک', tasks: toFa(leaves(type, 'S0')) } }
        return [
          skeleton,
          ...ref.phases.map((p) => ({
            id: `${type}-${p.phase}`,
            cells: {
              mode: type === 'main' ? 'اصلی' : 'پارکینگ Z',
              code: p.phase,
              title: p.title,
              weight: toFa(p.weight.toFixed(3)),
              norm: toFa((p.weight * board.scale[type]).toFixed(3)),
              scope: p.scope === 'floor' ? 'بر اساس طبقات' : 'سطح بلوک',
              tasks: toFa(leaves(type, p.phase)),
            },
          })),
        ]
      })
    : []

  return (
    <>
      <div className="page-head">
        <h1>ساختار شکست کار (WBS)</h1>
        <p>
          {toFa(blocks.length)} بلوک و {toFa(board.blocks.length)} بلوک وزن‌دار — {toFa(count('main', 1) + count('z', 1))} فاز،{' '}
          {toFa(count('main', 2) + count('z', 2))} زیرفاز و {toFa(count('main', 3) + count('z', 3))} ریزفعالیت. وزن هر سطح نسبت به
          بالادست خودش است و سهم هر بلوک از زیربنای آن.
        </p>
      </div>

      <DataTable
        scrollX={1250}
        columns={[
          { title: 'کد بلوک', key: 'code', width: 100, mono: true },
          { title: 'زون', key: 'zone', width: 90, mono: true },
          { title: 'طبقات', key: 'floors', width: 80, align: 'center' },
          { title: 'سطح‌ها', key: 'levels' },
          { title: 'زیربنا (م²)', key: 'area', width: 120, align: 'center' },
          { title: 'سهم از پروژه', key: 'share', width: 120, align: 'center' },
          { title: 'پیشرفت', key: 'done', width: 110, align: 'center' },
        ]}
        rows={rows}
        empty="بلوکی ثبت نشده است"
      />

      <div className="page-head" style={{ marginTop: 22 }}>
        <h1 style={{ fontSize: 18 }}>فهرست فازها و وزن‌ها</h1>
        <p>
          وزنِ خام همان عددِ مدل بازیابی‌شده است؛ وزنِ همسان عددی است که در محاسبهٔ پیشرفت به‌کار می‌رود (جمع هر نوع بلوک ={' '}
          {toFa(WBS_WEIGHT)}).
        </p>
      </div>

      <DataTable
        scrollX={1050}
        columns={[
          { title: 'نوع بلوک', key: 'mode', width: 120 },
          { title: 'کد فاز', key: 'code', width: 90, mono: true },
          { title: 'عنوان فاز', key: 'title' },
          { title: 'وزن خام', key: 'weight', width: 100, align: 'center', mono: true },
          { title: 'وزن همسان', key: 'norm', width: 110, align: 'center', mono: true },
          { title: 'مبنای سنجش', key: 'scope', width: 140 },
          { title: 'ریزفعالیت‌های نوع', key: 'tasks', width: 140, align: 'center' },
        ]}
        rows={phaseRows}
        empty="وزنی وارد نشده — اسکریپت seed را اجرا کنید"
      />
    </>
  )
}
