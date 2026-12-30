import { toFa } from '@/lib/jalali'

/**
 * خطِ زمانِ رویدادهای یک مدرک.
 * ساختارِ داده از آرایهٔ `events` ردیف‌های بازیابی‌شده است:
 * `{ at:'1405/07/03', time:'09:10', by:'سارا کارشناس فنی', text:'…' }`
 */
export type DocEvent = {
  at?: string
  time?: string
  by?: string
  text?: string
  state?: string
  note?: string
  rejected?: boolean
}

export function EventsLine({ events, empty = 'رویدادی ثبت نشده است' }: { events: DocEvent[]; empty?: string }) {
  const list = Array.isArray(events) ? events : []
  if (list.length === 0) return <p className="muted">{empty}</p>
  return (
    <div className="ref-list">
      {list.map((e, i) => (
        <div key={i} className={`ref-row${e.rejected ? ' returned' : ''}`}>
          <div className="ref-main">
            <div className="ref-title">
              <span className={`badge${e.rejected ? ' badge-bad' : i === list.length - 1 ? ' badge-ok' : ''}`}>{e.rejected ? 'رد' : i === 0 ? 'آغاز' : 'اقدام'}</span>
              <span>{e.text || '—'}</span>
            </div>
            <div className="ref-meta">
              <span>{e.by || '—'}</span>
              <span className="mono">{e.at ? toFa(e.at) : '—'}</span>
              {e.time && <span className="mono">{toFa(e.time)}</span>}
              {e.state && <span>{toFa(e.state)}</span>}
            </div>
            {e.note && <div className="ref-detail">{e.note}</div>}
          </div>
        </div>
      ))}
    </div>
  )
}
