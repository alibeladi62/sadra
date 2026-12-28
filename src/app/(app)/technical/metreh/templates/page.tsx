import { auth } from '@/lib/auth'
import { redirect } from 'next/navigation'
import { db } from '@/lib/prisma'
import { toFa } from '@/lib/jalali'
import { DataTable, type Row } from '@/components/ui/data-table'

export const dynamic = 'force-dynamic'

const CLS_FA: Record<string, string> = { MATERIAL: 'مصالح', EQUIPMENT: 'تجهیزات', SERVICE: 'خدمات', LABOR: 'نیروی انسانی' }
const KIND_FA: Record<string, string> = { GENERAL: 'عمومی', SPECIAL: 'خاص' }

export default async function MetrehTemplatesPage() {
  const session = await auth()
  if (!session?.user?.id) redirect('/login')

  const [bank, templates] = await Promise.all([
    db.material_bank_items.findMany({ orderBy: { order: 'asc' } }),
    db.metreh_item_templates.count(),
  ])

  const rows: Row[] = bank.map((b) => ({
    id: b.id,
    cells: { title: b.title, cls: CLS_FA[b.cls] ?? b.cls, kind: KIND_FA[b.kind] ?? b.kind, unit: b.unit, order: toFa(b.order) },
  }))

  return (
    <>
      <div className="page-head">
        <h1>الگوهای متره</h1>
        <p>
          {toFa(bank.length)} قلم در بانک مصالح — {toFa(templates)} الگوی مترهٔ سفارشی تعریف شده
        </p>
      </div>

      <DataTable
        columns={[
          { title: 'عنوان قلم', key: 'title', width: 280 },
          { title: 'طبقه', key: 'cls', width: 140 },
          { title: 'نوع', key: 'kind', width: 110 },
          { title: 'واحد', key: 'unit', width: 150 },
          { title: 'ترتیب', key: 'order', width: 90, align: 'center' },
        ]}
        rows={rows}
        empty="بانک مصالح خالی است"
      />
    </>
  )
}
