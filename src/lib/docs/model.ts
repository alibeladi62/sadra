import { can, type SessionUser } from '@/lib/auth'
import { FLOWS, stepsAt, type Row, type Step } from './transitions'
import type { DocKey } from './registry'
import type { Decision } from './engine'

/**
 * مدلِ خواندنیِ دکمه‌ها برای رابط کاربری (بدون «use server»؛ توابع همگام این‌جا
 * می‌مانند تا فایلِ اکشن‌ها فقط تابعِ async داشته باشد).
 */

export type ExtraField = { name: string; label: string; type: 'text' | 'textarea' | 'date' }

/**
 * فیلدهای لازمِ هر اقدام از قالبِ متنِ رویدادِ همان مرحله خوانده می‌شود:
 * هر `%token%` شناخته‌شده به یک فیلدِ فرم تبدیل می‌شود.
 */
const TOKEN_FIELDS: Record<string, ExtraField> = {
  refNo: { name: 'refNo', label: 'شماره ارجاع', type: 'text' },
  sentAt: { name: 'sentAt', label: 'تاریخ ارسال فیزیکی', type: 'date' },
  sendNote: { name: 'sendNote', label: 'توضیح ارسال', type: 'textarea' },
  defects: { name: 'defects', label: 'نواقص', type: 'textarea' },
}

const tokensOf = (tpl?: string) => (tpl ? [...tpl.matchAll(/%([a-zA-Z0-9_]+)%/g)].map((m) => m[1]) : [])

export function fieldsFor(step: Step, decision: Decision): ExtraField[] {
  const tpl = decision === 'approve' ? step.event : step.backEvent ?? step.event
  return [...new Set(tokensOf(tpl))].map((t) => TOKEN_FIELDS[t]).filter(Boolean)
}

export type StageAction = {
  card?: string
  fa: string
  approveLabel: string
  rejectLabel?: string
  approveFields: ExtraField[]
  rejectFields: ExtraField[]
  decision?: 'expertDecision' | 'managerDecision'
}

/** اقدام‌های ممکن روی مرحلهٔ فعلیِ یک مدرک */
export function stageActions(doc: DocKey, stage: string): StageAction[] {
  const flow = FLOWS[doc]
  if (flow.none) return []
  return stepsAt(flow, stage)
    .filter((s) => !s.notify && (s.next || s.back))
    .map((s) => {
      const back = s.back ? flow.steps.find((x) => x.value === s.back) : undefined
      return {
        card: s.card,
        fa: s.fa,
        approveLabel: s.next ? `تایید — ${s.fa}` : `ثبت — ${s.fa}`,
        rejectLabel: s.back ? `رد — بازگشت به ${back?.fa ?? s.back}` : undefined,
        approveFields: fieldsFor(s, 'approve'),
        rejectFields: s.back ? fieldsFor(s, 'reject') : [],
        decision: s.decision,
      }
    })
}

export type FlowModel = { doc: DocKey; stage: string; stageFa: string; actions: StageAction[] }

export function flowModel(doc: DocKey, row: Row, user: SessionUser): FlowModel {
  const flow = FLOWS[doc]
  const stage = String(row[flow.stageField] ?? '')
  const allowed = stageActions(doc, stage).filter((a) => can(user, flow.createPerm) || stepPerms(doc, a).some((p) => user.permissions.includes(p)))
  return { doc, stage, stageFa: flow.steps.find((s) => s.value === stage)?.fa ?? stage, actions: allowed }
}

/** مجوزهایِ مراحلِ انتخاب‌شده، برای اینکه دکمهٔ بی‌مجوز نمایش داده نشود */
function stepPerms(doc: DocKey, a: StageAction): string[] {
  const step = FLOWS[doc].steps.find((s) => s.card === a.card && s.fa === a.fa)
  return step?.perm ? [step.perm] : []
}
