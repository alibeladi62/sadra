'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Alert, Button, Input, Modal } from 'antd'
import { transitionAction } from '@/lib/docs/actions'
import type { ExtraField, FlowModel, StageAction } from '@/lib/docs/model'

type Pending = { action: StageAction; decision: 'approve' | 'reject'; fields: ExtraField[] }

const LABELS: Record<string, string> = { note: 'توضیح' }

/** نوارِ اقدامِ یک مدرک: دکمه‌های تایید/ردِ مرحلهٔ فعلی، با فیلدهای همان مرحله */
export function FlowBar({ model, rowId }: { model: FlowModel; rowId: string }) {
  const router = useRouter()
  const [msg, setMsg] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null)
  const [pending, setPending] = useState<Pending | null>(null)
  const [values, setValues] = useState<Record<string, string>>({})
  const [busy, setBusy] = useState(false)

  const open = (action: StageAction, decision: 'approve' | 'reject') => {
    setValues({})
    setPending({ action, decision, fields: decision === 'approve' ? action.approveFields : action.rejectFields })
  }

  const submit = async () => {
    if (!pending) return
    setBusy(true)
    const { note, ...extra } = values
    const res = await transitionAction({
      doc: model.doc,
      id: rowId,
      card: pending.action.card,
      decision: pending.decision,
      note: note ?? '',
      extra,
    })
    setBusy(false)
    if (!res.ok) {
      setMsg({ kind: 'err', text: res.error })
      return
    }
    setPending(null)
    setMsg({ kind: 'ok', text: `اقدام ثبت شد — مرحلهٔ کنونی: ${res.data.stage}` })
    router.refresh()
  }

  if (model.actions.length === 0) {
    return (
      <div className="panel panel-pad">
        <div className="section-title">اقدام</div>
        <p className="muted" style={{ marginTop: 8 }}>
          مدرک در مرحلهٔ «{model.stageFa}» است و اقدامِ بازِ دیگری ندارد.
        </p>
      </div>
    )
  }

  return (
    <div className="panel panel-pad">
      <div className="section-title">اقدام روی همین مدرک</div>
      {msg && (
        <Alert
          style={{ margin: '10px 0 0' }}
          type={msg.kind === 'ok' ? 'success' : 'error'}
          showIcon
          title={msg.text}
          onClose={() => setMsg(null)}
          closable
        />
      )}
      <div className="ref-list" style={{ marginTop: 12 }}>
        {model.actions.map((a) => (
          <div key={a.card ?? a.fa} className="ref-row">
            <div className="ref-main">
              <div className="ref-title">{a.fa}</div>
              <div className="ref-meta">{a.decision ? `ثبت تصمیم در ${a.decision}` : 'بدون فیلدِ تصمیم'}</div>
            </div>
            <div className="ref-actions">
              <Button type="primary" onClick={() => open(a, 'approve')}>
                {a.approveLabel}
              </Button>
              {a.rejectLabel && <Button danger onClick={() => open(a, 'reject')}>{a.rejectLabel}</Button>}
            </div>
          </div>
        ))}
      </div>

      <Modal
        open={!!pending}
        title={pending?.decision === 'approve' ? pending.action.approveLabel : pending?.action.rejectLabel}
        okText="ثبت اقدام"
        cancelText="انصراف"
        confirmLoading={busy}
        onOk={submit}
        onCancel={() => setPending(null)}
        destroyOnHidden
      >
        {(pending?.fields ?? []).map((f) => (
          <div key={f.name} style={{ marginBottom: 12 }}>
            <label className="label">{f.label}</label>
            {f.type === 'textarea' ? (
              <Input.TextArea rows={3} value={values[f.name] ?? ''} onChange={(e) => setValues((v) => ({ ...v, [f.name]: e.target.value }))} />
            ) : (
              <Input className="field" value={values[f.name] ?? ''} onChange={(e) => setValues((v) => ({ ...v, [f.name]: e.target.value }))} placeholder={f.type === 'date' ? '1405/07/04' : undefined} />
            )}
          </div>
        ))}
        <div>
          <label className="label">{LABELS.note}</label>
          <Input.TextArea rows={2} value={values.note ?? ''} onChange={(e) => setValues((v) => ({ ...v, note: e.target.value }))} />
        </div>
      </Modal>
    </div>
  )
}
