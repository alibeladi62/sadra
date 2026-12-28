import { DataTable, type Column, type Row } from '@/components/ui/data-table'

export function ReportView({
  title,
  subtitle,
  columns,
  rows,
  empty,
  scrollX,
}: {
  title: string
  subtitle: string
  columns: Column[]
  rows: Row[]
  empty: string
  scrollX?: number
}) {
  return (
    <>
      <div className="page-head">
        <h1>{title}</h1>
        <p>{subtitle}</p>
      </div>
      <DataTable columns={columns} rows={rows} empty={empty} scrollX={scrollX} />
    </>
  )
}
