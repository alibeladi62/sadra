'use client'

import { useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Input, Segmented, Table, Tag } from 'antd'
import { toFa } from '@/lib/jalali'

export type UserRow = {
  id: string
  fullName: string
  username: string
  roleFa: string
  roleCode: string
  zone: string
  blocks: string[]
  phone: string
  contractor: string
  lastLoginAt: string
  isActive: boolean
  mustChangePassword: boolean
  createdAt: string
}

export type RoleRow = {
  id: string
  nameFa: string
  code: string
  users: number
  perms: number
}

const ROLE_COLOR: Record<string, string> = {
  CEO: 'gold',
  TECH_EXEC_MANAGER: 'purple',
  DEPUTY_CIVIL: 'geekblue',
  CONTRACT_EXPERT: 'blue',
  TECH_EXPERT: 'cyan',
  SITE_SUPERVISOR: 'green',
  QUALITY_INSPECTOR: 'lime',
  DOCUMENT_CIRCULATION: 'magenta',
  SUPPORT_EXPERT: 'orange',
  CONTRACTOR: 'volcano',
}

export function UsersTable({ rows, roles, filter }: { rows: UserRow[]; roles: RoleRow[]; filter?: string }) {
  const router = useRouter()
  const [q, setQ] = useState('')
  const state = filter === 'on' ? 'ACTIVE' : filter === 'off' ? 'INACTIVE' : 'ALL'

  const shown = useMemo(() => {
    const needle = q.trim()
    return rows.filter(
      (r) =>
        (state === 'ALL' || (state === 'ACTIVE' ? r.isActive : !r.isActive)) &&
        (!needle ||
          r.fullName.includes(needle) ||
          r.username.includes(needle) ||
          r.roleFa.includes(needle) ||
          r.phone.includes(needle)),
    )
  }, [rows, state, q])

  return (
    <>
      <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'center', marginBottom: 12 }}>
        <Segmented
          value={state}
          onChange={(v) => router.push(v === 'ALL' ? '/settings/users' : `/settings/users?f=${v === 'ACTIVE' ? 'on' : 'off'}`)}
          options={[
            { label: 'همه', value: 'ALL' },
            { label: 'فعال', value: 'ACTIVE' },
            { label: 'غیرفعال', value: 'INACTIVE' },
          ]}
        />
        <Input.Search
          allowClear
          placeholder="جست‌وجوی نام، نام کاربری یا نقش"
          style={{ maxWidth: 300 }}
          onChange={(e) => setQ(e.target.value)}
        />
        <span className="muted" style={{ marginRight: 'auto' }}>
          {toFa(shown.length)} ردیف
        </span>
      </div>

      <div className="panel">
        <Table
          rowKey="id"
          size="middle"
          pagination={{ pageSize: 20, showSizeChanger: false }}
          dataSource={shown}
          locale={{ emptyText: 'کاربری با این مشخصات پیدا نشد' }}
          scroll={{ x: 1050 }}
          columns={[
            { title: 'نام و نام خانوادگی', dataIndex: 'fullName', width: 190 },
            { title: 'نام کاربری', dataIndex: 'username', width: 130, render: (v: string) => <span className="mono">{v}</span> },
            {
              title: 'نقش',
              dataIndex: 'roleFa',
              width: 160,
              render: (v: string, r: UserRow) => (
                <Tag color={ROLE_COLOR[r.roleCode] ?? 'default'} variant="filled">
                  {v}
                </Tag>
              ),
            },
            {
              title: 'پیمانکار',
              dataIndex: 'contractor',
              width: 150,
              ellipsis: true,
              render: (v: string) => v || <span className="muted">—</span>,
            },
            {
              title: 'محدوده',
              dataIndex: 'zone',
              width: 150,
              render: (v: string, r: UserRow) =>
                v || r.blocks.length ? (
                  <span className="mono">
                    {v}
                    {v && r.blocks.length ? ' · ' : ''}
                    {r.blocks.map((b) => toFa(b)).join('، ')}
                  </span>
                ) : (
                  <span className="muted">کل کارگاه</span>
                ),
            },
            {
              title: 'تلفن',
              dataIndex: 'phone',
              width: 120,
              render: (v: string) => (v ? <span className="mono">{toFa(v)}</span> : <span className="muted">—</span>),
            },
            {
              title: 'وضعیت',
              dataIndex: 'isActive',
              width: 130,
              render: (v: boolean, r: UserRow) => (
                <>
                  <Tag color={v ? 'green' : 'default'} variant="filled">
                    {v ? 'فعال' : 'غیرفعال'}
                  </Tag>
                  {r.mustChangePassword && <Tag color="orange" variant="filled">رمز اولیه</Tag>}
                </>
              ),
            },
            {
              title: 'آخرین ورود',
              dataIndex: 'lastLoginAt',
              width: 165,
              render: (v: string) => v || <span className="muted">هرگز</span>,
            },
          ]}
        />
      </div>

      <div className="page-head" style={{ marginTop: 26 }}>
        <h1 style={{ fontSize: 17 }}>نقش‌های سامانه</h1>
        <p>
          {toFa(roles.length)} نقش — {toFa(roles.reduce((s, r) => s + r.perms, 0))} دسترسی تخصیص‌یافته
        </p>
      </div>
      <div className="panel">
        <Table
          rowKey="id"
          size="middle"
          pagination={false}
          dataSource={roles}
          columns={[
            { title: 'نقش', dataIndex: 'nameFa', width: 220 },
            { title: 'کد', dataIndex: 'code', width: 200, render: (v: string) => <span className="mono">{v}</span> },
            { title: 'کاربران', dataIndex: 'users', width: 110, render: (v: number) => toFa(v) },
            { title: 'دسترسی‌ها', dataIndex: 'perms', width: 120, render: (v: number) => toFa(v) },
          ]}
        />
      </div>
    </>
  )
}
