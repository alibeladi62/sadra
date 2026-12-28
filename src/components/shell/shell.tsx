'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useState } from 'react'
import { Dropdown } from 'antd'
import { AppIcon } from '@/components/ui/app-icon'
import { ThemeToggle } from '@/components/ui/theme-toggle'
import { AppNav, crumbFor } from './app-nav'
import { signOutAction } from '@/app/(app)/actions'

// ساختار و نام کلاس‌ها از stylesheet نسخهٔ منتشرشده: سایدبار ثابت راست، هدر چسبان با breadcrumb
export function Shell({
  user,
  children,
}: {
  user: {
    firstName: string
    lastName: string
    roleNameFa: string
    permissions: string[]
    contractorId: string | null
  }
  children: React.ReactNode
}) {
  const [collapsed, setCollapsed] = useState(false)
  const [mobileOpen, setMobileOpen] = useState(false)
  const pathname = usePathname()
  const isContractor = !!user.contractorId
  const name = `${user.firstName} ${user.lastName}`.trim()
  const initials = `${user.firstName.slice(0, 1)}${user.lastName.slice(0, 1)}`
  const crumb = crumbFor(pathname, user.permissions, isContractor)

  return (
    <div className="shell">
      <div className="glow-corner" />
      <div className="stars" />

      <aside className={`sidebar${collapsed ? ' collapsed' : ''}${mobileOpen ? ' mobile-open' : ''}`}>
        <div className="sidebar-head">
          <Link href="/" className="brand" onClick={() => setMobileOpen(false)}>
            <span className="brand-ico">🏗️</span>
            {collapsed ? null : (
              <span className="brand-txt">
                <strong>کارتابل صدرا ۲</strong>
                <small>سامانه مدیریت کارگاه</small>
              </span>
            )}
          </Link>
        </div>

        <AppNav permissions={user.permissions} isContractor={isContractor} />

        <button type="button" className="sidebar-collapse" onClick={() => setCollapsed((v) => !v)} title={collapsed ? 'باز کردن منو' : 'جمع کردن منو'}>
          <AppIcon name="menu" />
          {collapsed ? null : <span>جمع کردن منو</span>}
        </button>
      </aside>

      {mobileOpen ? <div className="sidebar-backdrop" onClick={() => setMobileOpen(false)} /> : null}

      <div className={`shell-main${collapsed ? ' collapsed' : ''}`}>
        <header className="app-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
            <button type="button" className="btn-icon hamburger" onClick={() => setMobileOpen(true)} aria-label="فهرست بخش‌ها">
              <AppIcon name="menu" />
            </button>
            <span className="crumb">
              {crumb.group ? (
                <>
                  {crumb.group} <AppIcon name="right" style={{ fontSize: 10 }} />
                </>
              ) : null}
              <b>{crumb.page || 'کارتابل'}</b>
            </span>
          </div>

          <div className="header-actions">
            <ThemeToggle />
            <Dropdown
              trigger={['click']}
              menu={{
                items: [
                  { key: 'me', disabled: true, label: `ورود به‌عنوان ${name}` },
                  { type: 'divider' },
                  {
                    key: 'change-password',
                    icon: <AppIcon name="lock" />,
                    label: <Link href="/change-password">تغییر رمز عبور</Link>,
                  },
                  { key: 'logout', danger: true, icon: <AppIcon name="logout" />, label: 'خروج از سامانه', onClick: () => signOutAction() },
                ],
              }}
            >
              <div className="user-chip">
                <span className="avatar">{initials}</span>
                <span className="who">
                  <b>{name}</b>
                  <small>{user.roleNameFa}</small>
                </span>
              </div>
            </Dropdown>
          </div>
        </header>

        <main className="page">{children}</main>
      </div>
    </div>
  )
}
