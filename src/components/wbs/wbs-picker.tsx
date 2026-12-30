'use client'

import { useMemo, useState } from 'react'
import { Cascader, Segmented, Select, Tag } from 'antd'
import type { TreeNode } from '@/lib/wbs/scope'

/** چیزی که انتخاب‌گر به فرم می‌دهد؛ ستون‌های منجمد را سرور از همین می‌سازد */
export type WbsPick = {
  nodeId: string | null
  blockCode: string
  floorCode: string
  scopeMode: 'floor' | 'block'
}

export type WbsPickerProps = {
  blocks: { code: string; name: string; zone: string | null }[]
  tree: TreeNode[]
  floors: Record<string, { level: number; name: string }[]>
  value?: WbsPick
  onChange?: (v: WbsPick) => void
  /** بلوک‌های مجازِ کاربر؛ خالی یعنی همه */
  allowBlocks?: string[]
}

/**
 * انتخاب‌گر محلِ اجرا و فعالیت.
 * خروجی فقط چهار انتخابِ خام است؛ `freezeScope()` در سرور همان‌ها را به هشت ستونِ
 * منجمدِ مدرک تبدیل می‌کند، پس متنِ ساختگی وارد رکورد نمی‌شود.
 */
export function WbsPicker({ blocks, tree, floors, value, onChange, allowBlocks }: WbsPickerProps) {
  const [picked, setPicked] = useState<WbsPick>(value ?? { nodeId: null, blockCode: '', floorCode: '', scopeMode: 'floor' })
  const [labels, setLabels] = useState<string[]>([])
  const [trail, setTrail] = useState<string[]>(value?.nodeId ? [value.nodeId] : [])

  const shown = useMemo(() => (allowBlocks?.length ? blocks.filter((b) => allowBlocks.includes(b.code)) : blocks), [blocks, allowBlocks])
  const floorList = floors[picked.blockCode] ?? []
  const floorOnly = floorList.length > 0 && picked.scopeMode === 'floor'

  const emit = (next: WbsPick) => {
    setPicked(next)
    onChange?.(next)
  }

  const path = (v: (string | number)[]) => v.map(String)

  return (
    <div className="panel panel-pad">
      <div className="section-title">محل و فعالیت</div>
      <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', marginTop: 12 }}>
        <div style={{ minWidth: 190 }}>
          <label className="label">بلوک</label>
          <Select
            style={{ width: '100%' }}
            placeholder='انتخاب بلوک'
            value={picked.blockCode || undefined}
            options={shown.map((b) => ({ value: b.code, label: `${b.code} — ${b.name}` }))}
            onChange={(code) => emit({ ...picked, blockCode: code, floorCode: '' })}
          />
        </div>
        <div style={{ minWidth: 160 }}>
          <label className="label">سطح</label>
          <Segmented
            value={picked.scopeMode}
            options={[
              { label: 'طبقات', value: 'floor' },
              { label: 'سطح بلوک', value: 'block' },
            ]}
            onChange={(v) => emit({ ...picked, scopeMode: v as 'floor' | 'block', floorCode: '' })}
          />
        </div>
        <div style={{ minWidth: 170 }}>
          <label className="label">طبقه</label>
          <Select
            style={{ width: '100%' }}
            disabled={!floorOnly}
            placeholder={floorOnly ? 'انتخاب طبقه' : 'بی‌طبقه'}
            value={picked.floorCode || undefined}
            options={floorList.map((f) => ({ value: String(f.level), label: f.name }))}
            onChange={(lv) => emit({ ...picked, floorCode: lv })}
          />
        </div>
      </div>

      <div style={{ marginTop: 12 }}>
        <label className="label">فعالیت (فاز ← زیرفاز ← تسک)</label>
        <Cascader
          style={{ width: '100%' }}
          options={tree}
          changeOnSelect
          showSearch
          placeholder='انتخاب فعالیت از WBS'
          value={trail}
          onChange={(v, opts) => {
            const list = path(v)
            setTrail(list)
            emit({ ...picked, nodeId: list[list.length - 1] ?? null })
            setLabels((opts as { label?: string }[] | undefined)?.map((o) => o?.label ?? '').filter(Boolean) ?? [])
          }}
        />
      </div>

      <div style={{ marginTop: 10, display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
        {labels.length > 0 && <Tag variant="filled">{labels.join(' ← ')}</Tag>}
        {picked.blockCode && <Tag variant="filled">{picked.blockCode}{floorOnly && picked.floorCode ? ` / ${picked.floorCode}` : ''}</Tag>}
        {!picked.nodeId && <span className="muted">فعالیتی انتخاب نشده است</span>}
      </div>
    </div>
  )
}
