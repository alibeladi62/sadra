'use client'

import { useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Alert, Button, InputNumber, Modal, Table } from 'antd'
import { toFa } from '@/lib/jalali'
import { saveProgressAction, clearProgressAction } from './actions'
import type { BlockRow, PhaseCell, Source } from '@/lib/wbs/progress'

type Open = { block: BlockRow; phase: PhaseCell; floors: { code: string; name: string; area: number; pct: number; origin: string }[] }

const pctText = (v: number) => `${toFa(v.toFixed(1).replace(/\.0$/, ''))}٪`

const sourceMark = (from: Source | null) => (from === 'daily' ? 'گزارش' : from === 'baseline' ? 'پایه' : from === 'manual' ? 'دستی' : '')

function Cell({ value, weight, from, origin, onOpen }: { value: number; weight: number; from: Source | null; origin: string; onOpen: () => void }) {
  const tone = value >= 99.5 ? 'var(--ok)' : value > 0 ? 'var(--accent)' : 'var(--line2)'
  return (
    <button
      type="button"
      onClick={onOpen}
      title={`وزن ${toFa(weight.toFixed(3))}${origin ? ` — ${origin}` : ''} — برای ثبت درصد کلیک کنید`}
      style={{
        width: '100%',
        border: '1px solid var(--line2)',
        borderRadius: 8,
        background: from === 'daily' ? 'rgba(63,220,180,.06)' : 'transparent',
        padding: '3px 4px',
        cursor: 'pointer',
        font: 'inherit',
        color: 'inherit',
      }}
    >
      <span className="mono">
        {pctText(value)}
        {value > 0 && <span style={{ marginRight: 3, fontSize: 10, opacity: 0.7 }}>{sourceMark(from)}</span>}
      </span>
      <span style={{ display: 'block', height: 3, borderRadius: 2, background: tone, width: `${Math.min(100, value)}%`, margin: '2px auto 0' }} />
    </button>
  )
}

export function ProgressBoard({
  blocks,
  scale,
  daily,
}: {
  blocks: BlockRow[]
  scale: Record<string, number>
  daily: { reports: number; activityCards: number; mappedCards: number; lastDate: string | null; skipped: { date: string; cardId: string; reason: string }[] }
}) {
  const router = useRouter()
  const [open, setOpen] = useState<Open | null>(null)
  const [vals, setVals] = useState<Record<string, number>>({})
  const [base, setBase] = useState<Record<string, number>>({})
  const [bulk, setBulk] = useState<number | null>(null)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const [skBusy, setSkBusy] = useState(false)
  const [skMsg, setSkMsg] = useState('')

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
        ? [{ code: '', name: 'سطح بلوک', area: 0, pct: phase.pct, origin: phase.origin }]
        : phase.floors.map((f) => ({ code: f.code, name: f.name, area: f.area, pct: f.pct, origin: f.origin }))
    setOpen({ block, phase, floors })
    const shown = Object.fromEntries(floors.map((f) => [f.code, Number(f.pct.toFixed(1))]))
    setVals(shown)
    setBase(shown)
    setBulk(null)
    setErr('')
  }

  async function submit() {
    if (!open) return
    setBusy(true)
    setErr('')
    for (const f of open.floors) {
      const v = Number(vals[f.code] ?? 0)
      if (v === Number(base[f.code] ?? 0)) continue
      const res = await saveProgressAction({
        mode: open.block.type,
        blockCode: open.block.code,
        floorCode: f.code,
        leafCode: `${open.block.type}:${open.phase.phase}`,
        pct: v,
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

  async function resetToDaily() {
    if (!open) return
    setBusy(true)
    setErr('')
    const res = await clearProgressAction({
      mode: open.block.type,
      blockCode: open.block.code,
      leafCode: `${open.block.type}:${open.phase.phase}`,
    })
    setBusy(false)
    if (!res.ok) {
      setErr(res.error)
      return
    }
    setOpen(null)
    router.refresh()
  }

  async function markSkeletonDone() {
    setSkBusy(true)
    setSkMsg('')
    let done = 0
    let fail = ''
    for (const b of blocks) {
      if (b.skeletonPct >= 99.5) continue
      const res = await saveProgressAction({
        mode: b.type,
        blockCode: b.code,
        floorCode: '',
        leafCode: `${b.type}:S0`,
        pct: 100,
        note: 'فونداسیون، اسکلت و دیوارچینی اجرا شده (سهم ۳۰٪)',
      })
      if (!res.ok) {
        fail = `${b.code}: ${res.error}`
        break
      }
      done += 1
    }
    setSkBusy(false)
    setSkMsg(fail ? `خطا در ${fail}` : `${toFa(done)} بلوک ثبت شد`)
    if (!fail) router.refresh()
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
            <div className="muted" style={{ padding: '6px 14px', borderBottom: '1px solid var(--line2)', fontSize: 12 }}>
              منبع٪ها گزارش روزانه است ({toFa(daily.mappedCards)} از {toFa(daily.activityCards)} کارتِ فعالیت در {toFa(daily.reports)} گزارش
              {daily.lastDate ? ` — تازه‌ترین ${toFa(daily.lastDate)}` : ''})؛ نشانه‌ها: «گزارش» از کارت، «پایه» اعلام مالک، «دستی» اصلاحِ ثبت‌شده.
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
                    const phase: PhaseCell = {
                      phase: 'S0',
                      title: 'فونداسیون، اسکلت و دیوارچینی',
                      weight: 30,
                      scope: 'block',
                      pct: r.skeletonPct,
                      contribution: 0,
                      from: r.skeletonFrom,
                      origin: r.skeletonOrigin,
                      floors: [],
                    }
                    return (
                      <Cell value={r.skeletonPct} weight={30} from={r.skeletonFrom} origin={r.skeletonOrigin} onOpen={() => start(r, phase)} />
                    )
                  },
                },
                ...g.phases.map((p) => ({
                  title: <span title={p.title}>{p.title.length > 16 ? `${p.title.slice(0, 15)}…` : p.title}</span>,
                  key: p.phase,
                  width: 96,
                  render: (_: unknown, r: BlockRow) => {
                    const cell = r.phases.find((x) => x.phase === p.phase) ?? p
                    return (
                      <Cell
                        value={cell.pct}
                        weight={cell.weight}
                        from={cell.from}
                        origin={cell.origin}
                        onOpen={() => start(r, cell)}
                      />
                    )
                  },
                })),
              ]}
            />
          </div>
        ),
      )}

      <div className="panel" style={{ padding: '10px 14px', marginBottom: 16, display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
        <b>اسکلت ۳۰٪</b>
        <span className="muted" style={{ fontSize: 12 }}>
          فونداسیون، اسکلت و دیوارچینی در گزارش روزانه نمی‌آید؛ اگر برای همهٔ بلوک‌ها انجام شده یک‌جا ثبتش کنید.
        </span>
        <Button size="small" loading={skBusy} onClick={markSkeletonDone}>
          ثبت انجام‌شده برای {toFa(blocks.filter((b) => b.skeletonPct < 99.5).length)} بلوک
        </Button>
        {skMsg ? <span className="muted" style={{ fontSize: 12 }}>{skMsg}</span> : null}
      </div>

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
                  <span style={{ flex: 1 }}>
                    {f.name}
                    {f.origin ? (
                      <span className="muted" style={{ display: 'block', fontSize: 11 }}>
                        {f.origin}
                      </span>
                    ) : null}
                  </span>
                  {f.area ? <span className="muted" style={{ fontSize: 11 }}>{toFa(Math.round(f.area))} م²</span> : null}
                  <InputNumber min={0} max={100} step={5} value={vals[f.code]} onChange={(v) => setVals((s) => ({ ...s, [f.code]: Number(v ?? 0) }))} style={{ width: 100 }} />
                  <span className="muted">٪</span>
                </div>
              ))}
            </div>
            <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginTop: 8 }}>
              <Button size="small" onClick={resetToDaily} disabled={busy}>
                بازگشت به عددِ گزارش روزانه
              </Button>
              <span className="muted" style={{ fontSize: 11 }}>
                ثبتِ دستی، عددِ گزارش را برای این فاز می‌پوشاند؛ این دکمه اصلاحِ دستی را حذف می‌کند.
              </span>
            </div>
            {err && <Alert type="error" showIcon message={err} style={{ marginTop: 10 }} />}
          </>
        )}
      </Modal>
    </>
  )
}
