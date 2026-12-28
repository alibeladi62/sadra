'use client'

import Link from 'next/link'
import { AppIcon } from '@/components/ui/app-icon'
import { StatGrid, type Stat } from '@/components/ui/stat-grid'

export function DashboardView({
  greeting,
  subtitle,
  stats,
  shortcuts,
}: {
  greeting: string
  subtitle: string
  stats: Stat[]
  shortcuts: { href: string; label: string; icon?: string }[]
}) {
  return (
    <>
      <div className="page-head">
        <h1>{greeting}</h1>
        <p>{subtitle}</p>
      </div>

      <StatGrid items={stats} />

      <div className="rp-panel">
        <div className="section-title">دسترسی سریع</div>
        <div className="layout-grid" style={{ marginTop: 12 }}>
          {shortcuts.map((s) => (
            <Link className="layout-item" href={s.href} key={s.href}>
              <span className="ico" style={{ color: 'var(--accent)', display: 'inline-flex' }}>
                <AppIcon name={s.icon ?? 'fileText'} />
              </span>
              {s.label}
            </Link>
          ))}
        </div>
      </div>
    </>
  )
}
