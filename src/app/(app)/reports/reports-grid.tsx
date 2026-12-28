'use client'

import Link from 'next/link'
import { AppIcon } from '@/components/ui/app-icon'

export type ReportCard = { href: string; label: string; icon: string; hint: string }

// کارت‌های گزارش با همان کلاس‌های نسخهٔ منتشرشده (rp-grid / rp-panel)
export function ReportsGrid({ items }: { items: ReportCard[] }) {
  return (
    <div className="rp-grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))' }}>
      {items.map((it) => (
        <Link key={it.href} href={it.href} className="rp-panel" style={{ textDecoration: 'none', color: 'inherit' }}>
          <div className="rp-panel-head">
            <div className="rp-panel-title">
              <span className="ico">
                <AppIcon name={it.icon} />
              </span>
              {it.label}
            </div>
            <span className="rp-link">
              باز کردن <AppIcon name="right" />
            </span>
          </div>
          <div className="rp-panel-hint">{it.hint}</div>
        </Link>
      ))}
    </div>
  )
}
