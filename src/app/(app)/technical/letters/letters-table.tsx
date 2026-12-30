'use client'

import { useRouter } from 'next/navigation'
import { Segmented, Table, Tag } from 'antd'

const STAGE_FA: Record<string, { label: string; color: string }> = {
  REVIEW: { label: 'در حال بررسی', color: 'orange' },
  CIRCULATION: { label: 'چرخش مدارک', color: 'blue' },
  ARCHIVED: { label: 'بایگانی‌شده', color: 'green' },
  RETURNED: { label: 'عودت‌شده', color: 'red' },
  WITHDRAWN: { label: 'پس‌گرفته', color: 'default' },
}

export type LetterRow = {
  id: string
  code: string
  direction: string
  date: string
  subject: string
  contractorName: string
  blockCode: string
  stage: string
  attachmentCount: number
  createdByName: string
}

const fa = (v: string | number) =>
  String(v).replace(/\d/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[Number(d)])

export function LettersTable({ rows, dir }: { rows: LetterRow[]; dir?: string }) {
  const router = useRouter()

  return (
    <>
      <div style={{ marginBottom: 12 }}>
        <Segmented
          value={dir ?? 'ALL'}
          options={[
            { label: 'همه', value: 'ALL' },
            { label: 'وارده', value: 'INCOMING' },
            { label: 'صادر', value: 'OUTGOING' },
          ]}
          onChange={(v) => router.push(v === 'ALL' ? '/technical/letters' : `/technical/letters?dir=${v}`)}
        />
      </div>

      <div className="panel">
        <Table
          rowKey="id"
          size="middle"
          pagination={{ pageSize: 20, showSizeChanger: false }}
          dataSource={rows}
          locale={{ emptyText: 'هنوز نامه‌ای ثبت نشده است' }}
          scroll={{ x: 900 }}
          columns={[
            { title: 'کد نامه', dataIndex: 'code', width: 150, render: (v: string, r: LetterRow) => <a className="mono" href={`/docs/${r.direction === 'OUTGOING' ? 'letter-out' : 'letter-in'}/${r.id}`}>{v}</a> },
            {
              title: 'جهت',
              dataIndex: 'direction',
              width: 80,
              render: (v: string) => <Tag variant="filled">{v === 'INCOMING' ? 'وارده' : 'صادر'}</Tag>,
            },
            { title: 'تاریخ', dataIndex: 'date', width: 110, render: (v: string) => <span className="mono">{fa(v)}</span> },
            { title: 'موضوع', dataIndex: 'subject', ellipsis: true },
            { title: 'طرف حساب', dataIndex: 'contractorName', width: 170, ellipsis: true },
            { title: 'محل', dataIndex: 'blockCode', width: 80, render: (v: string) => <span className="mono">{fa(v)}</span> },
            {
              title: 'وضعیت',
              dataIndex: 'stage',
              width: 120,
              render: (v: string) => {
                const st = STAGE_FA[v] ?? { label: v, color: 'default' }
                return (
                  <Tag color={st.color} variant="filled">
                    {st.label}
                  </Tag>
                )
              },
            },
            { title: 'پیوست', dataIndex: 'attachmentCount', width: 76, render: (v: number) => (v ? fa(v) : <span className="muted">—</span>) },
            { title: 'ثبت‌کننده', dataIndex: 'createdByName', width: 140 },
          ]}
        />
      </div>
    </>
  )
}
