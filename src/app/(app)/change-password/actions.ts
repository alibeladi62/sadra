'use server'

import bcrypt from 'bcryptjs'
import { auth } from '@/lib/auth'
import { db } from '@/lib/prisma'

export type ChangeResult = { ok: true } | { error: string }

export async function changePassword(values: { current?: string; next?: string; repeat?: string }): Promise<ChangeResult> {
  const session = await auth()
  const userId = session?.user?.id
  if (!userId) return { error: 'جلسهٔ شما تمام شده است؛ دوباره وارد شوید' }

  const current = String(values.current ?? '')
  const next = String(values.next ?? '')
  const repeat = String(values.repeat ?? '')
  if (!current || !next) return { error: 'هر سه کادر را پر کنید' }
  if (next.length < 8) return { error: 'رمز جدید باید حداقل ۸ نویسه باشد' }
  if (next !== repeat) return { error: 'تکرار رمز جدید مطابقت ندارد' }

  const user = await db.users.findUnique({ where: { id: userId }, select: { password: true, username: true } })
  if (!user) return { error: 'کاربر پیدا نشد' }
  if (!(await bcrypt.compare(current, user.password))) return { error: 'رمز فعلی درست نیست' }
  if (await bcrypt.compare(next, user.password)) return { error: 'رمز جدید نباید تکرار رمز فعلی باشد' }

  const hash = await bcrypt.hash(next, 10)
  await db.$transaction([
    db.users.update({ where: { id: userId }, data: { password: hash, mustChangePassword: false, updatedAt: new Date() } }),
    db.audit_logs.create({
      data: {
        id: `audit-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`,
        userId,
        action: 'PASSWORD_CHANGED',
        entityType: 'User',
        entityId: userId,
        newData: { username: user.username },
      },
    }),
  ])

  return { ok: true }
}
