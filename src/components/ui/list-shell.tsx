'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Input, Segmented } from 'antd'
import { DataTable, isCell, type Column, type Row } from './data-table'

export type FilterOption = { label: string; value: string }

/** نوار فیلتر + جدول؛ بخش‌های سروری فقط داده خام می‌دهند */
export function ListShell({
  options,
  active,
  baseUrl,
  columns,
  rows,
  empty,
  scrollX,
  searchPlaceholder,
}: {
  options?: FilterOption[]
  active?: string
  baseUrl: string
  columns: Column[]
  rows: Row[]
  empty?: string
  scrollX?: number
  searchPlaceholder?: string
}) {
  const router = useRouter()
  const [q, setQ] = useState('')
  const needle = q.trim()

  const shown = needle
    ? rows.filter((r) => Object.values(r.cells).some((v) => String(isCell(v) ? v.text : v).includes(needle)))
    : rows

  return (
    <>
      {(options || searchPlaceholder) && (
        <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'center', marginBottom: 12 }}>
          {options && options.length > 0 && (
            <Segmented
              value={active || options[0].value}
              options={options}
              onChange={(v) => router.push(v === options[0].value ? baseUrl : `${baseUrl}?f=${v}`)}
            />
          )}
          {searchPlaceholder && (
            <Input.Search allowClear placeholder={searchPlaceholder} style={{ maxWidth: 300 }} onChange={(e) => setQ(e.target.value)} />
          )}
          <span className="muted" style={{ marginRight: 'auto' }}>
            {shown.length === rows.length ? `${toFa(rows.length)} ردیف` : `${toFa(shown.length)} ردیف از ${toFa(rows.length)}`}
          </span>
        </div>
      )}
      <DataTable columns={columns} rows={shown} empty={empty} scrollX={scrollX} />
    </>
  )
}

const toFa = (v: number | string) => String(v).replace(/\d/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[Number(d)])
