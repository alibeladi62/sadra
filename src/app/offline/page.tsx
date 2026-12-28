'use client'

import Link from 'next/link'
import { Button } from 'antd'
import { AppIcon } from '@/components/ui/app-icon'

export default function OfflinePage() {
  return (
    <div style={{ display: 'grid', placeItems: 'center', minHeight: '100dvh', padding: 24, textAlign: 'center' }}>
      <div>
        <div className="login-logo" style={{ marginBottom: 16 }}>
          <AppIcon name="wifi" />
        </div>
        <h1 style={{ fontSize: 18, margin: '0 0 6px' }}>اتصال اینترنت برقرار نیست</h1>
        <p className="muted" style={{ margin: '0 0 18px' }}>
          برای دیدن کارتابل به اتصال آنلاین نیاز دارید. کارت‌های ذخیره‌شده پس از اتصال دوباره به‌روزرسانی می‌شوند.
        </p>
        <Link href="/taskbox">
          <Button type="primary">تلاش دوباره</Button>
        </Link>
      </div>
    </div>
  )
}
