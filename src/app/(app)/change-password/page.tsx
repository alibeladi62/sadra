import { auth } from '@/lib/auth'
import { redirect } from 'next/navigation'
import { ChangePasswordForm } from './change-password-form'

export const dynamic = 'force-dynamic'

export default async function ChangePasswordPage() {
  const session = await auth()
  const user = session?.user
  if (!user?.id) redirect('/login')

  return (
    <>
      <div className="page-head">
        <h1>تغییر رمز عبور</h1>
        <p>
          {user.mustChangePassword
            ? 'ورود شما با رمز اولیه انجام شده است — برای ادامهٔ کار رمز را عوض کنید'
            : `رمز حساب «${user.username}» را تغییر می‌دهید`}
        </p>
      </div>
      <ChangePasswordForm mustChange={!!user.mustChangePassword} />
    </>
  )
}
