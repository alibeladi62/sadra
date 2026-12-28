import { auth } from '@/lib/auth'
import { redirect } from 'next/navigation'
import { db } from '@/lib/prisma'
import { toFa } from '@/lib/jalali'
import { DataTable, type Row } from '@/components/ui/data-table'

export const dynamic = 'force-dynamic'

export default async function WbsPage() {
  const session = await auth()
  if (!session?.user?.id) redirect('/login')

  const [blocks, nodes, floors] = await Promise.all([
    db.blocks.findMany({ orderBy: { code: 'asc' }, include: { floors: { orderBy: { level: 'asc' } } } }),
    db.wbs_nodes.count(),
    db.floors.count(),
  ])

  const rows: Row[] = blocks.map((b) => ({
    id: b.id,
    cells: {
      code: b.code,
      name: b.name,
      zone: b.zone,
      floors: toFa(b.floors.length),
      levels: b.floors.map((f) => f.name).join('، '),
      units: b.units ? toFa(b.units) : '',
      area: b.area ? toFa(Number(b.area)) : '',
    },
  }))

  return (
    <>
      <div className="page-head">
        <h1>ساختار شکست کار (WBS)</h1>
        <p>
          {toFa(blocks.length)} بلوک و {toFa(floors)} طبقه در پروژه تعریف شده است
          {nodes === 0 ? ' — درخت کار هنوز ورودی ندارد' : ` — ${toFa(nodes)} گرهٔ کاری`}
        </p>
      </div>

      <DataTable
        scrollX={1100}
        columns={[
          { title: 'کد بلوک', key: 'code', width: 110, mono: true },
          { title: 'نام بلوک', key: 'name', width: 200 },
          { title: 'زون', key: 'zone', width: 90, mono: true },
          { title: 'طبقات', key: 'floors', width: 90, align: 'center' },
          { title: 'سطح‌ها', key: 'levels' },
          { title: 'واحدها', key: 'units', width: 100, align: 'center' },
          { title: 'زیربنا (م²)', key: 'area', width: 130, align: 'center' },
        ]}
        rows={rows}
        empty="بلوکی ثبت نشده است"
      />
    </>
  )
}
