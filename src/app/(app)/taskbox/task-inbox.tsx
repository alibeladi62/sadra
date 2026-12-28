'use client'

import Link from 'next/link'
import { Empty, Tag } from 'antd'
import { AppIcon } from '@/components/ui/app-icon'

export type TaskCard = {
  id: string
  title: string
  description?: string | null
  domain: string
  status: string
  priority: string
  entityCode?: string | null
  href?: string | null
  dueDate?: string | null
  fromName?: string | null
}

const DOMAIN_FA: Record<string, string> = {
  ALERT: 'هشدار',
  PERMIT: 'پرمیت',
  STATEMENT: 'صورت‌وضعیت',
  PURCHASE: 'خرید',
  GOODS: 'کالا',
  GOODS_EXIT: 'خروج کالا',
  WAREHOUSE: 'انبار',
  LETTER: 'نامه',
  CONTRACT_END: 'خاتمه پیمان',
  HANDOVER: 'تحویل',
  DAILY_REPORT: 'گزارش روزانه',
  METREH: 'متره',
  CONTRACTOR: 'پیمانکار',
  NEW_WORK: 'کار جدید',
  WORK_ORDER: 'دستور کار',
  EXTENSION: 'تمدید پیمان',
}

const STATUS_FA: Record<string, { label: string; color: string }> = {
  PENDING: { label: 'در انتظار', color: 'orange' },
  IN_PROGRESS: { label: 'در حال بررسی', color: 'blue' },
  APPROVED: { label: 'تاییدشده', color: 'green' },
  REJECTED: { label: 'ردشده', color: 'red' },
  CHANGES_REQUESTED: { label: 'نیازمند اصلاح', color: 'gold' },
  REDIRECTED: { label: 'ارجاع‌شده', color: 'purple' },
  ARCHIVED: { label: 'بایگانی', color: 'default' },
}

const PRIORITY_FA: Record<string, { label: string; color: string }> = {
  URGENT: { label: 'فوری', color: 'red' },
  HIGH: { label: 'زیاد', color: 'volcano' },
  NORMAL: { label: 'عادی', color: 'default' },
  LOW: { label: 'کم', color: 'default' },
}

const faDigits = (v: string | number) => String(v).replace(/\d/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[Number(d)])
const faDay = (iso: string) =>
  new Intl.DateTimeFormat('fa-IR', { numberingSystem: 'arabext', calendar: 'persian', month: 'long', day: 'numeric' }).format(
    new Date(iso),
  )

function Card({ t, done }: { t: TaskCard; done?: boolean }) {
  const st = STATUS_FA[t.status] ?? { label: t.status, color: 'default' }
  const pr = PRIORITY_FA[t.priority] ?? { label: t.priority, color: 'default' }
  const tone = done ? 'text-disabled' : t.priority === 'URGENT' ? 'danger' : t.priority === 'HIGH' ? 'warning' : 'accent'

  const body = (
    <div className="alert-item" style={{ '--tone': `var(--${tone})`, padding: '12px 14px' } as React.CSSProperties}>
      <span className="ico">
        <AppIcon name="inbox" />
      </span>
      <div className="alert-main">
        <div className="alert-title">{t.title}</div>
        <div className="alert-detail">
          {DOMAIN_FA[t.domain] ?? t.domain}
          {t.description ? ` · ${t.description}` : ''}
          {t.fromName ? ` · از: ${t.fromName}` : ''}
        </div>
        <div style={{ marginTop: 8, display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center' }}>
          <Tag color={st.color} variant="filled">
            {st.label}
          </Tag>
          {t.priority !== 'NORMAL' ? (
            <Tag color={pr.color} variant="filled">
              {pr.label}
            </Tag>
          ) : null}
          {t.entityCode ? (
            <span className="mono muted" style={{ fontSize: 12 }}>
              {t.entityCode}
            </span>
          ) : null}
          {t.dueDate ? (
            <span className="muted" style={{ fontSize: 12, display: 'inline-flex', gap: 4, alignItems: 'center' }}>
              <AppIcon name="clock" /> {faDay(t.dueDate)}
            </span>
          ) : null}
        </div>
      </div>
      {!done ? (
        <span className="alert-actions">
          <AppIcon name="right" style={{ color: 'var(--text-disabled)' }} />
        </span>
      ) : null}
    </div>
  )

  return <>{t.href && !done ? <Link href={t.href}>{body}</Link> : body}</>
}

export function TaskInbox({ pending, closed }: { pending: TaskCard[]; closed: TaskCard[] }) {
  return (
    <>
      {pending.length === 0 ? (
        <div className="panel panel-pad">
          <Empty
            image={Empty.PRESENTED_IMAGE_SIMPLE}
            description={<span className="muted">کارت بازی برای شما باقی نمانده است</span>}
          />
        </div>
      ) : (
        <div className="alert-list">
          {pending.map((t) => (
            <Card t={t} key={t.id} />
          ))}
        </div>
      )}

      {closed.length > 0 ? (
        <>
          <div className="page-head" style={{ marginTop: 26 }}>
            <h1 style={{ fontSize: 16 }}>بایگانی کارت‌ها</h1>
            <p>آخرین کارت‌های رسیدگی‌شده · {faDigits(closed.length)} مورد</p>
          </div>
          <div className="alert-list">
            {closed.map((t) => (
              <Card t={t} done key={t.id} />
            ))}
          </div>
        </>
      ) : null}
    </>
  )
}
