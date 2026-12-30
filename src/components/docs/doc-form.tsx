'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Alert, Button, Input, Select } from 'antd'
import { createDocAction } from '@/lib/docs/actions'
import type { DocKey } from '@/lib/docs/registry'
import { WbsPicker, type WbsPick } from '@/components/wbs/wbs-picker'

/**
 * فرمِ ثبتِ مدرک.
 * هر مدرک فقط آرایه‌ای از فیلدهایش را تعریف می‌کند؛ ساختارِ چیدمان، اعتبارسنجیِ
 * فیلدهای لازم، ارسال به موتور و پیامِ خطا یک‌جا همین‌است (چهارده مدرک، یک فرم).
 */
export type DocField = {
  name: string
  label: string
  type?: 'text' | 'textarea' | 'number' | 'select' | 'multi' | 'date'
  options?: { value: string; label: string }[]
  required?: boolean
  placeholder?: string
  span?: 1 | 2 | 3
  rows?: number
  /** برچسبِ گزینهٔ انتخابی را در ستونِ جدا هم می‌نویسد (contractorName کنار contractorId) */
  copyTo?: string
  /** مقدارِ ساخته‌شده از بقیهٔ فیلدها: «بلوک %blockCode%»؛ فیلد در فرم نمایش داده نمی‌شود */
  compose?: string
}

export type DocFormProps = {
  doc: DocKey
  fields: DocField[]
  defaults?: Record<string, string | number | string[]>
  /** ستون‌هایی که فرم نمی‌پرسد و ثابت‌اند (جهتِ نامه، نوعِ مدرک و…) */
  staticData?: Record<string, string | number>
  submitLabel?: string
  /** برای مدارکی که دامنهٔ WBS ندارند (نامه) اختیاری است */
  wbs?: { blocks: { code: string; name: string; zone: string | null }[]; tree: import('@/lib/wbs/scope').TreeNode[]; floors: Record<string, { level: number; name: string }[]>; allowBlocks?: string[] }
  /** پیشوندِ آدرسِ صفحهٔ مدرک؛ پس از ثبت به `${successPath}${id}` می‌رود */
  successPath?: string
  /** متنِ رویدادِ ثبت، اگر مدرک بخواهد فراتر از قالبِ پیش‌فرض باشد */
  eventText?: (v: Record<string, unknown>) => string | undefined
}

const spanWidth = (s?: 1 | 2 | 3) => (s === 3 ? '100%' : s === 2 ? 'calc(66% - 8px)' : 'calc(33% - 8px)')

export function DocForm({ doc, fields, defaults, staticData, submitLabel = 'ثبت مدرک', wbs, successPath, eventText }: DocFormProps) {
  const router = useRouter()
  const [values, setValues] = useState<Record<string, string | number | string[]>>(() => {
    const base: Record<string, string | number | string[]> = {}
    for (const f of fields) base[f.name] = defaults?.[f.name] ?? (f.type === 'multi' ? [] : f.type === 'number' ? '' : '')
    return { ...base, ...(defaults ?? {}) }
  })
  const [scope, setScope] = useState<WbsPick | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const needWbs = !!wbs
  const missing = fields.filter((f) => f.required && !f.compose && !String(values[f.name] ?? '').trim()).map((f) => f.label)

  const set = (name: string, v: string | number | string[]) => setValues((s) => ({ ...s, [name]: v }))

  const submit = async () => {
    setError(null)
    if (missing.length) {
      const text = `فیلدهای لازم خالی است: ${missing.join('، ')}`
      setError(text)
      return
    }
    if (needWbs && wbs && !scope?.blockCode) {
      setError('بلوک مشخص نشده است')
      return
    }
    setBusy(true)
    const data: Record<string, unknown> = { ...staticData }
    for (const f of fields) {
      if (f.compose) continue
      const v = values[f.name]
      if (v === '' || v === undefined || (Array.isArray(v) && v.length === 0)) continue
      data[f.name] = f.type === 'number' ? Number(v) : v
      if (f.copyTo && (f.type === 'select' || f.type === 'multi')) {
        const opt = (f.options ?? []).find((o) => o.value === v)
        if (opt) data[f.copyTo] = opt.label
      }
    }
    for (const f of fields) if (f.compose) data[f.name] = f.compose.replace(/%([a-zA-Z0-9_]+)%/g, (_, k: string) => String(data[k] ?? ''))
    const res = await createDocAction({
      doc,
      data,
      eventText: eventText?.(data),
      scope: scope?.nodeId ? { nodeId: scope.nodeId, blockCode: scope.blockCode, floorCode: scope.floorCode, scopeMode: scope.scopeMode } : undefined,
    })
    setBusy(false)
    if (!res.ok) {
      setError(res.error)
      return
    }
    if (successPath) router.push(`${successPath}${encodeURIComponent(String(res.data.id))}`)
    else router.refresh()
  }

  return (
    <div className="panel panel-pad">
      <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap', alignItems: 'flex-end' }}>
        {fields.filter((f) => !f.compose).map((f) => (
          <div key={f.name} style={{ minWidth: 200, width: spanWidth(f.span) }}>
            <label className="label">
              {f.label}
              {f.required ? ' *' : ''}
            </label>
            {f.type === 'textarea' ? (
              <Input.TextArea rows={f.rows ?? 3} value={String(values[f.name] ?? '')} onChange={(e) => set(f.name, e.target.value)} placeholder={f.placeholder} />
            ) : f.type === 'select' || f.type === 'multi' ? (
              <Select
                style={{ width: '100%' }}
                mode={f.type === 'multi' ? 'multiple' : undefined}
                value={f.type === 'multi' ? (values[f.name] as string[]) : (String(values[f.name] ?? '') || undefined)}
                options={f.options ?? []}
                placeholder={f.placeholder ?? 'انتخاب'}
                allowClear
                onChange={(v) => set(f.name, Array.isArray(v) ? v : String(v ?? ''))}
              />
            ) : (
              <Input className="field" type={f.type === 'number' ? 'number' : 'text'} value={String(values[f.name] ?? '')} onChange={(e) => set(f.name, e.target.value)} placeholder={f.placeholder ?? (f.type === 'date' ? '1405/07/04' : undefined)} />
            )}
          </div>
        ))}
      </div>

      {wbs && (
        <div style={{ marginTop: 14 }}>
          <WbsPicker blocks={wbs.blocks} tree={wbs.tree} floors={wbs.floors} allowBlocks={wbs.allowBlocks} onChange={setScope} />
        </div>
      )}

      {error && <Alert style={{ marginTop: 12 }} type="error" showIcon title={error} closable onClose={() => setError(null)} />}

      <div style={{ marginTop: 14 }}>
        <Button type="primary" loading={busy} onClick={submit}>
          {submitLabel}
        </Button>
      </div>
    </div>
  )
}
