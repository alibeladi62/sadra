'use server'

import { signIn } from '@/lib/auth'
import { AuthError } from 'next-auth'

export type LoginResult = { ok: true } | { error: string }

export async function authenticate(values: { username?: string; password?: string }): Promise<LoginResult> {
  const username = String(values.username ?? '').trim()
  const password = String(values.password ?? '')
  if (!username || !password) return { error: 'نام کاربری و رمز عبور را وارد کنید' }

  try {
    await signIn('credentials', { username, password, redirectTo: '/taskbox' })
    return { ok: true }
  } catch (error) {
    if (error instanceof AuthError) return { error: 'نام کاربری یا رمز عبور درست نیست' }
    throw error
  }
}
