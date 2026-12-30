'use client'

import { useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Alert, Button, InputNumber, Modal, Table } from 'antd'
import { toFa } from '@/lib/jalali'
import { saveProgressAction } from './actions'
import type { BlockRow, PhaseCell } from '@/lib/wbs/progress'

type Open = { block: BlockRow; phase: PhaseCell; floors: { code: string; name: string; area: number; pct: number }[] }

const pctText = (v: number) => `${toFa(v.toFixed(1).replace(/\.0$/, ''))}٪`

function Cell({ value, weight, onOpen }: { value: number; weight: number; onOpen: () => void }) {
  const tone = value >= 99.5 ? 'var(--ok)' : value > 0 ? 'var(--accent)' : 'var(--line2)'
  return (
    <button
      type="button"
      onClick={onOpen}
      title={`وزن ${toFa(weight.toFixed(3))} — برای ثبت درصد کلیک کنید`}
      style={{
        width: '100%',
        border: '1px solid var(--line2)',
        borderRadius: 8,
        background: 'transparent',
        padding: '3px 4px',
        cursor: 'pointer',
        font: 'inherit',
        color: 'inherit',
      }}
    >
      <span className="mono">{pctText(value)}</span>
      <span style={{ display: 'block', height: 3, borderRadius: 2, background: tone, width: `${Math.min(100, value)}%`, margin: '2px auto 0' }} />
    </button>
  )
}

export function ProgressBoard({ blocks, scale }: { blocks: BlockRow[]; scale: Record<string, number> }) {
  const router = useRouter()
  const [open, setOpen] = useState<Open | null>(null)
  const [vals, setVals] = useState<Record<string, number>>({})
  const [bulk, setBulk] = useState<number | null>(null)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')

  const groups = useMemo(
    () =>
      (['main', 'z'] as const).map((type) => {
        const list = blocks.filter((b) => b.type === type)
        const phases = list[0]?.phases ?? []
        return { type, list, phases }
      }),
    [blocks],
  )

  function start(block: BlockRow, phase: PhaseCell) {
    const floors =
      phase.scope === 'block'
        ? [{ code: '', name: 'سطح بلوک', area: 0, pct: phase.pct }]
        : phase.floors.map((f) => ({ code: f.code, name: f.name, area: f.area, pct: f.pct }))
    setOpen({ block, phase, floors })
    setVals(Object.fromEntries(floors.map((f) => [f.code, Number(f.pct.toFixed(1))])))
    setBulk(null)
    setErr('')
  }

  async function submit() {
    if (!open) return
    setBusy(true)
    setErr('')
    for (const f of open.floors) {
      const res = await saveProgressAction({
        mode: open.block.type,
        blockCode: open.block.code,
        floorCode: f.code,
        leafCode: `${open.block.type}:${open.phase.phase}`,
        pct: vals[f.code] ?? 0,
      })
      if (!res.ok) {
        setErr(res.error)
        setBusy(false)
        return
      }
    }
    setBusy(false)
    setOpen(null)
    router.refresh()
  }

  return (
    <>
      {groups.map((g) =>
        g.list.length === 0 ? null : (
          <div className="panel" key={g.type} style={{ marginBottom: 16 }}>
            <div style={{ padding: '10px 14px', borderBottom: '1px solid var(--line2)' }}>
              <b>{g.type === 'main' ? 'بلوک‌های اصلی' : 'بلوک‌های پارکینگ (Z)'}</b>
              <span className="muted" style={{ marginRight: 8 }}>
                {' '}— جمع وزن فازها به ۷۰ بازمقیاس می‌شود (ضریب ×{toFa((scale[g.type] ?? 0).toFixed(4))})
              </span>
            </div>
            <Table
              size="small"
              rowKey="code"
              pagination={false}
              dataSource={g.list}
              scroll={{ x: 120 + 150 + 90 + g.phases.length * 96 }}
              columns={[
                {
                  title: 'بلوک',
                  dataIndex: 'code',
                  width: 150,
                  render: (_: string, r: BlockRow) => (
                    <div>
                      <b className="mono">{r.code}</b>
                      <div className="muted" style={{ fontSize: 11 }}>سهم {pctText(r.share)}</div>
                    </div>
                  ),
                },
                {
                  title: 'پیشرفت',
                  dataIndex: 'total',
                  width: 100,
                  align: 'center',
                  render: (v: number) => <b className="mono">{pctText(v)}</b>,
                },
                {
                  title: 'اسکلت ۳۰',
                  key: 'sk',
                  width: 96,
                  render: (_: unknown, r: BlockRow) => {
                    const sk = r.phases.find((p) => p.phase === 'S0')
                    const phase: PhaseCell = sk ?? { phase: 'S0', title: 'فونداسیون، اسکلت و دیوارچینی', weight: 30, scope: 'block', pct: r.skeletonPct, contribution: 0, floors: [] }
                    return <Cell value={r.skeletonPct} weight={30} onOpen={() => start(r, phase)} />
                  },
                },
                ...g.phases.map((p) => ({
                  title: <span title={p.title}>{p.title.length > 16 ? `${p.title.slice(0, 15)}…` : p.title}</span>,
                  key: p.phase,
                  width: 96,
                  render: (_: unknown, r: BlockRow) => {
                    const cell = r.phases.find((x) => x.phase === p.phase) ?? p
                    return <Cell value={cell.pct} weight={cell.weight} onOpen={() => start(r, cell)} />
                  },
                })),
              ]}
            />
          </div>
        ),
      )}

      <Modal
        open={!!open}
        onCancel={() => setOpen(null)}
        onOk={submit}
        okText="ثبت"
        cancelText="بی‌خیال"
        confirmLoading={busy}
        title={open ? `${open.block.code} — ${open.phase.title}` : ''}
        width={520}
      >
        {open && (
          <>
            {open.floors.length > 1 && (
              <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginBottom: 10 }}>
                <InputNumber min={0} max={100} value={bulk as number} onChange={setBulk} style={{ width: 110 }} />
                <Button
                  onClick={() => {
                    const v = Number(bulk ?? 0)
                    setVals(Object.fromEntries(open.floors.map((f) => [f.code, v])))
                  }}
                >
                  اعمال به همهٔ طبقات
                </Button>
              </div>
            )}
            <div style={{ maxHeight: 340, overflow: 'auto' }}>
              {open.floors.map((f) => (
                <div key={f.code || 'block'} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '4px 0', borderBottom: '1px solid var(--line2)' }}>
                  <span style={{ flex: 1 }}>{f.name}</span>
                  {f.area ? <span className="muted" style={{ fontSize: 11 }}>{toFa(Math.round(f.area))} م²</span> : null}
                  <InputNumber min={0} max={100} step={5} value={vals[f.code]} onChange={(v) => setVals((s) => ({ ...s, [f.code]: Number(v ?? 0) }))} style={{ width: 100 }} />
                  <span className="muted">٪</span>
                </div>
              ))}
            </div>
            {err && <Alert type="error" showIcon message={err} style={{ marginTop: 10 }} />}
          </>
        )}
      </Modal>
    </>
  )
}
