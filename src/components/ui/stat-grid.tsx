'use client'

import { AppIcon } from './app-icon'

export type Stat = { label: string; value: number | string; icon: string; unit?: string; sub?: string; tone?: string }

// همان ساختار نسخهٔ منتشرشده: ردیف rp-kpis و کارت kpi با رنگ --tone
export function StatGrid({ items }: { items: Stat[] }) {
  return (
    <div className="rp-kpis">
      {items.map((s) => (
        <div className="kpi" key={s.label} style={{ '--tone': `var(--${s.tone ?? 'accent'})` } as React.CSSProperties}>
          <div className="kpi-label">
            <span className="ico">
              <AppIcon name={s.icon} />
            </span>
            {s.label}
          </div>
          <div className="kpi-row">
            <span className="kpi-value">{s.value}</span>
            {s.unit ? <span className="kpi-unit">{s.unit}</span> : null}
          </div>
          {s.sub ? <div className="kpi-sub">{s.sub}</div> : null}
        </div>
      ))}
    </div>
  )
}
