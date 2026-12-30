'use server'

import { revalidatePath } from 'next/cache'
import { auth, can } from '@/lib/auth'
import { saveProgress, clearProgress, type SaveInput } from '@/lib/wbs/progress'
import type { BlockType } from '@/lib/wbs/weights'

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

export async function clearProgressAction(input: { mode: BlockType; blockCode: string; leafCode: string }): Promise<Result> {
  const session = await auth()
  const user = session?.user
  if (!user?.id) return { ok: false, error: 'جلسهٔ شما تمام شده است؛ دوباره وارد شوید' }
  if (!can(user, 'P23', 'P11')) return { ok: false, error: 'شما مجوز ویرایش پیشرفت کار را ندارید' }

  const res = await clearProgress(input, user)
  if (res.ok) revalidatePath('/technical/progress')
  return res
}
