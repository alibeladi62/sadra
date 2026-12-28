'use client'

import Link from 'next/link'
import { Button } from 'antd'
import { AppIcon } from '@/components/ui/app-icon'

export default function NotFound() {
  return (
    <div style={{ display: 'grid', placeItems: 'center', minHeight: '70dvh', padding: 24, textAlign: 'center' }}>
      <div>
        <div className="stat-value" style={{ fontSize: 40, color: 'var(--text-muted)' }}>
          ۴۰۴
        </div>
        <h2 style={{ fontSize: 17, margin: '6px 0' }}>این بخش هنوز در فهرست بازسازی نیست</h2>
        <p className="muted" style={{ margin: '0 0 18px' }}>
          نشانی درخواست‌شده در نسخهٔ بازسازی‌شدهٔ سامانه در دسترس نیست.
        </p>
        <Link href="/">
          <Button type="primary" icon={<AppIcon name="arrowRight" />}>
            بازگشت به داشبورد
          </Button>
        </Link>
      </div>
    </div>
  )
}
