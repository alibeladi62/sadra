'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { Alert, Button, Form, Input } from 'antd'
import { LockOutlined } from '@ant-design/icons'
import { changePassword } from './actions'

export function ChangePasswordForm({ mustChange }: { mustChange: boolean }) {
  const router = useRouter()
  const [pending, start] = useTransition()
  const [error, setError] = useState<string | undefined>()
  const [done, setDone] = useState(false)

  const submit = (values: { current?: string; next?: string; repeat?: string }) => {
    start(async () => {
      const res = await changePassword(values)
      if ('error' in res) {
        setError(res.error)
        return
      }
      setError(undefined)
      setDone(true)
      setTimeout(() => router.push('/taskbox'), 1600)
    })
  }

  return (
    <div className="panel panel-pad" style={{ maxWidth: 520 }}>
      {mustChange && (
        <Alert
          type="warning"
          showIcon
          style={{ marginBottom: 16 }}
          message="رمز این حساب هنوز اولیه است"
          description="برای امنیت کارگاه، همین حالا رمز خود را عوض کنید."
        />
      )}
      {done ? (
        <Alert type="success" showIcon message="رمز عوض شد" description="در حال بازگشت به کارتابل…" />
      ) : (
        <>
          {error ? <div className="login-error" style={{ marginBottom: 14 }}>{error}</div> : null}
          <Form layout="vertical" onFinish={submit} requiredMark={false} disabled={pending}>
            <Form.Item name="current" label="رمز فعلی" rules={[{ required: true, message: 'رمز فعلی را وارد کنید' }]}>
              <Input.Password size="large" prefix={<LockOutlined />} placeholder="••••••" autoComplete="current-password" autoFocus />
            </Form.Item>
            <Form.Item
              name="next"
              label="رمز جدید"
              rules={[
                { required: true, message: 'رمز جدید را وارد کنید' },
                { min: 8, message: 'رمز جدید باید حداقل ۸ نویسه باشد' },
              ]}
            >
              <Input.Password size="large" prefix={<LockOutlined />} placeholder="••••••" autoComplete="new-password" />
            </Form.Item>
            <Form.Item name="repeat" label="تکرار رمز جدید" rules={[{ required: true, message: 'تکرار رمز جدید را وارد کنید' }]}>
              <Input.Password size="large" prefix={<LockOutlined />} placeholder="••••••" autoComplete="new-password" />
            </Form.Item>
            <Form.Item style={{ marginBottom: 0 }}>
              <Button type="primary" htmlType="submit" size="large" block loading={pending} icon={<LockOutlined />}>
                ثبت رمز جدید
              </Button>
            </Form.Item>
          </Form>
        </>
      )}
    </div>
  )
}
