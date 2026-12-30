'use client'

import { Table, Tag } from 'antd'

export type Cell = { text: string; tone?: string; href?: string }
export type Column = {
  title: string
  key: string
  width?: number
  mono?: boolean
  align?: 'left' | 'right' | 'center'
  tag?: boolean
}
export type Row = { id: string; cells: Record<string, string | number | Cell> }

export function isCell(v: unknown): v is Cell {
  return !!v && typeof v === 'object' && 'text' in (v as object)
}

/** جدول ساده؛ داده از کامپوننت سروری به‌صورت JSON خام رد می‌شود (بدون نقض قید RSC) */
export function DataTable({
  columns,
  rows,
  empty = 'هنوز رکوردی ثبت نشده است',
  scrollX,
}: {
  columns: Column[]
  rows: Row[]
  empty?: string
  scrollX?: number
}) {
  return (
    <div className="panel">
      <Table
        rowKey="id"
        size="middle"
        pagination={rows.length > 20 ? { pageSize: 20, showSizeChanger: false } : false}
        dataSource={rows}
        locale={{ emptyText: empty }}
        scroll={scrollX ? { x: scrollX } : undefined}
        columns={columns.map((c) => ({
          title: c.title,
          dataIndex: ['cells', c.key],
          key: c.key,
          width: c.width,
          align: c.align,
          render: (v: string | number | Cell) => {
            if (v === '' || v === undefined || v === null) return <span className="muted">—</span>
            if (isCell(v)) {
              if (v.href) return <a href={v.href} className={c.mono ? 'mono' : undefined}>{v.text}</a>
              return (
                <Tag color={v.tone ?? 'default'} variant="filled">
                  {v.text}
                </Tag>
              )
            }
            return c.mono ? <span className="mono">{v}</span> : v
          },
        }))}
      />
    </div>
  )
}
