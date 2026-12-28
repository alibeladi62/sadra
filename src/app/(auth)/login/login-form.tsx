'use client'

import { useState, useTransition } from 'react'
import { Alert, Button, Form, Input } from 'antd'
import { LockOutlined, LoginOutlined, MobileOutlined, UserOutlined } from '@ant-design/icons'
import { ThemeToggle } from '@/components/ui/theme-toggle'
import { authenticate } from './actions'

const APK_URL = '/apk/SadraKartable-1.0.0.apk'
const APK_NAME = 'SadraKartable-1.0.0.apk'
const APK_LABEL = 'دانلود اپلیکیشن اندروید صدرا ۲ (نسخهٔ ۱.۰.۰ · ۵٫۵ مگابایت)'

// ساختار، کلاس‌ها و متن‌ها از قطعهٔ js__2yzgz73s5o294.js (نسخهٔ منتشرشده) بازگردانی شده‌اند
export default function LoginForm({ initialError, changed }: { initialError?: string; changed?: boolean }) {
  const [pending, start] = useTransition()
  const [error, setError] = useState<string | undefined>(initialError)

  const submit = (values: { username?: string; password?: string }) => {
    start(async () => {
      try {
        const res = await authenticate(values)
        if ('error' in res) setError(res.error)
      } catch {
        setError('نام کاربری یا رمز عبور نادرست است.')
      }
    })
  }

  return (
    <div className="login-wrap">
      <div className="login-topbar">
        <span className="login-project">مجتمع مسکونی صدرا ۲</span>
        <ThemeToggle />
      </div>

      <div className="login-card panel hud">
        <div className="login-brand">
          <div className="login-logo">🏗️</div>
          <h1>سامانه مدیریت کارگاه</h1>
          <p>جهت ورود به کارتابل، نام کاربری و رمز عبور را وارد کنید</p>
        </div>

        {error ? (
          <Alert type="error" showIcon title={error} style={{ marginBottom: 16 }} />
        ) : changed ? (
          <Alert type="success" showIcon title="رمز تغییر کرد؛ دوباره وارد شوید" style={{ marginBottom: 16 }} />
        ) : null}

        <Form layout="vertical" requiredMark={false} onFinish={submit} size="large" disabled={pending}>
          <Form.Item name="username" label="نام کاربری" rules={[{ required: true, message: 'نام کاربری را وارد کنید' }]}>
            <Input prefix={<UserOutlined />} placeholder="مثلاً techmgr" autoFocus autoComplete="username" />
          </Form.Item>
          <Form.Item name="password" label="رمز عبور" rules={[{ required: true, message: 'رمز عبور را وارد کنید' }]}>
            <Input.Password prefix={<LockOutlined />} placeholder="••••••" autoComplete="current-password" />
          </Form.Item>
          <Form.Item style={{ marginBottom: 0 }}>
            <Button type="primary" htmlType="submit" block loading={pending} icon={<LoginOutlined />}>
              ورود به سامانه
            </Button>
          </Form.Item>
        </Form>

        <a className="login-apk" href={APK_URL} download={APK_NAME}>
          <MobileOutlined />
          {APK_LABEL}
        </a>
      </div>
    </div>
  )
}
