'use server'

import { revalidatePath } from 'next/cache'
import { auth, can } from '@/lib/auth'
import { saveProgress, type SaveInput } from '@/lib/wbs/progress'

type Result = { ok: true } | { ok: false; error: string }

export async function saveProgressAction(input: SaveInput): Promise<Result> {
  const session = await auth()
  const user = session?.user
  if (!user?.id) return { ok: false, error: 'جلسهٔ شما تمام شده است؛ دوباره وارد شوید' }
  if (!can(user, 'P23', 'P11')) return { ok: false, error: 'شما مجوز ثبت پیشرفت کار را ندارید' }

  const res = await saveProgress(input, user)
  if (res.ok) revalidatePath('/technical/progress')
  return res
}
