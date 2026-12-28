'use client'

import { Table, Tag } from 'antd'

export type AuditRow = {
  id: string
  at: string
  user: string
  action: string
  entityType: string
  entityId?: string | null
  ip?: string | null
  agent?: string | null
}

const ACTION_FA: Record<string, { label: string; color: string }> = {
  LOGIN: { label: 'ورود', color: 'green' },
  LOGIN_FAILED: { label: 'ورود ناموفق', color: 'red' },
  USER_CREATED: { label: 'ایجاد کاربر', color: 'blue' },
  USER_UPDATED: { label: 'ویرایش کاربر', color: 'gold' },
  PASSWORD_CHANGED: { label: 'تغییر رمز', color: 'purple' },
  LOGOUT: { label: 'خروج', color: 'default' },
  CREATE: { label: 'ایجاد', color: 'blue' },
  UPDATE: { label: 'ویرایش', color: 'gold' },
  DELETE: { label: 'حذف', color: 'red' },
  APPROVE: { label: 'تایید', color: 'green' },
  REJECT: { label: 'رد', color: 'red' },
  SEND: { label: 'ارسال', color: 'purple' },
  ARCHIVE: { label: 'بایگانی', color: 'cyan' },
}

const fa = (v: string | number) => String(v).replace(/\d/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[Number(d)])

const dateTime = (iso: string) =>
  new Intl.DateTimeFormat('fa-IR', {
    numberingSystem: 'arabext',
    calendar: 'persian',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(iso))

export function AuditTable({ rows }: { rows: AuditRow[] }) {
  return (
    <div className="panel">
      <Table
        rowKey="id"
        size="middle"
        dataSource={rows}
        pagination={{ pageSize: 25, showSizeChanger: false }}
        locale={{ emptyText: 'رویدادی ثبت نشده است' }}
        scroll={{ x: 820 }}
        columns={[
          { title: 'زمان', dataIndex: 'at', width: 190, render: (v: string) => <span className="mono">{dateTime(v)}</span> },
          { title: 'کاربر', dataIndex: 'user', width: 150 },
          {
            title: 'کنش',
            dataIndex: 'action',
            width: 110,
            render: (v: string) => {
              const a = ACTION_FA[v] ?? { label: fa(v), color: 'default' }
              return (
                <Tag color={a.color} variant="filled">
                  {a.label}
                </Tag>
              )
            },
          },
          { title: 'نوع رکورد', dataIndex: 'entityType', width: 150 },
          { title: 'شناسهٔ رکورد', dataIndex: 'entityId', width: 180, render: (v?: string | null) => <span className="mono muted">{v ?? '—'}</span> },
          { title: 'IP', dataIndex: 'ip', width: 150, render: (v?: string | null) => <span className="mono muted">{v ? fa(v) : '—'}</span> },
        ]}
      />
    </div>
  )
}
