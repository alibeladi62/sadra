import { redirect } from 'next/navigation'
import { auth } from '@/lib/auth'
import LoginForm from './login-form'

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>
}) {
  const session = await auth()
  if (session?.user) redirect('/taskbox')

  const { error } = await searchParams
  const changed = error === 'changed'

  return (
    <>
      <div className="glow-corner" />
      <div className="stars" />
      <LoginForm
        initialError={error && !changed ? 'نام کاربری یا رمز عبور نادرست است.' : undefined}
        changed={changed}
      />
    </>
  )
}
