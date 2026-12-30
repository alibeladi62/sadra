'use server'

import { revalidatePath } from 'next/cache'
import { auth } from '@/lib/auth'
import { DOCS, type DocKey } from './registry'
import { FLOWS, type Row } from './transitions'
import { applyTransition, createDoc, withdrawDoc, type Result, type TransitionInput } from './engine'

/**
 * تنها نقطهٔ ورودِ رابط کاربری به موتور مدارک: چهارده مدرک سه اکشن مشترک دارند
 * و فرم‌ها فقط doc و داده را می‌فرستند.
 */

type Session = Awaited<ReturnType<typeof auth>> extends { user?: infer U } ? NonNullable<U> : never
type User = NonNullable<Session>

async function session(): Promise<User | null> {
  const s = await auth()
  return (s?.user as User | undefined) ?? null
}

const NO_SESSION: Result<never> = { ok: false, error: 'جلسهٔ شما تمام شده است؛ دوباره وارد شوید' }

export type WbsPickInput = { nodeId: string; blockCode: string; floorCode?: string; scopeMode?: 'floor' | 'block' }

/** ثبتِ مدرک؛ اگر دامنهٔ WBS فرستاده شود، ستون‌های منجمد همین‌جا از دیتابیس ساخته می‌شوند */
export async function createDocAction(input: { doc: DocKey; data: Row; eventText?: string; eventTexts?: string[]; scope?: WbsPickInput | null }): Promise<Result<Row>> {
  const user = await session()
  if (!user) return NO_SESSION
  const data: Row = { ...input.data }
  if (input.scope) {
    const { freezeScope } = await import('@/lib/wbs/scope')
    const frozen = await freezeScope({
      nodeId: input.scope.nodeId,
      blockCode: input.scope.blockCode,
      floorCode: input.scope.floorCode ?? '',
      scopeMode: input.scope.scopeMode,
    })
    if (!frozen) return { ok: false, error: 'گرهٔ WBS پیدا نشد' }
    // `wbsNodeId` برای خودِ انتخاب‌گر است؛ در جدول‌های مدرک ستونِ جدا ندارد
    const { wbsNodeId, ...columns } = frozen
    void wbsNodeId
    Object.assign(data, columns)
  }
  const res = await createDoc({ doc: input.doc, data, eventText: input.eventText, eventTexts: input.eventTexts }, user)
  if (res.ok) revalidateDocs(input.doc, String(res.data.id))
  return res
}

export async function transitionAction(input: TransitionInput): Promise<Result<{ stage: string; cards: number }>> {
  const user = await session()
  if (!user) return NO_SESSION
  const res = await applyTransition(input, user)
  if (res.ok) revalidateDocs(input.doc, input.id)
  return res
}

export async function withdrawAction(input: { doc: DocKey; id: string; stage: string; note?: string }): Promise<Result> {
  const user = await session()
  if (!user) return NO_SESSION
  const res = await withdrawDoc(input, user)
  if (res.ok) revalidateDocs(input.doc, input.id)
  return res
}

/** فهرستِ مدرک، کارتابل و صفحهٔ خودِ مدرک همگی باید تازه شوند */
function revalidateDocs(doc: DocKey, id: string) {
  revalidatePath(DOCS[doc].table === 'letters' ? '/technical/letters' : FLOWS[doc].home)
  revalidatePath(`/docs/${doc}/${id}`)
  revalidatePath('/taskbox')
}
