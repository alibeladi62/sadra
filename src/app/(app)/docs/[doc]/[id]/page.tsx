import { notFound } from 'next/navigation'
import Link from 'next/link'
import { db } from '@/lib/prisma'
import { requireUser } from '@/lib/auth'
import { toFa } from '@/lib/jalali'
import { FLOWS, str } from '@/lib/docs/transitions'
import { flowModel } from '@/lib/docs/model'
import { loadDoc } from '@/lib/docs/load'
import { stateColor } from '@/lib/labels'
import { EventsLine, type DocEvent } from '@/components/docs/events-line'
import { FlowBar } from '@/components/docs/flow-bar'

export const dynamic = 'force-dynamic'

const TONE: Record<string, string> = { green: 'badge-ok', red: 'badge-bad', orange: 'badge-warn', blue: 'badge-accent' }

/** صفحهٔ مشترکِ همهٔ مدارک: سرصفحه، اقدامها، خطِ زمان و مشخصات */
export default async function DocPage({ params }: { params: Promise<{ doc: string; id: string }> }) {
  const user = await requireUser()
  const { doc, id } = await params
  const loaded = await loadDoc(doc, id)
  if (!loaded) notFound()
  const { key, spec, row } = loaded
  const flow = FLOWS[key]
  const model = flowModel(key, row, user)
  const events = (Array.isArray(row.events) ? row.events : []) as DocEvent[]

  const files =
    spec.table === 'letters'
      ? await db.attachments.findMany({ where: { letterId: String(row.id) }, select: { id: true, name: true, sizeBytes: true, uploadedByName: true }, orderBy: { createdAt: 'asc' } })
      : []

  const dateCell = row[spec.dateField]
  const dateText = dateCell instanceof Date ? dateCell.toISOString().slice(0, 10) : str(row, spec.dateField)

  const facts: [string, string][] = ([
    ['شماره', toFa(str(row, 'code'))],
    ['مدرک', flow.titleFa],
    ['مرحله', model.stageFa],
    ['تاریخ', toFa(dateText)],
    ['بلوک', str(row, 'blockCode') || str(row, 'block') || '—'],
    ['طرف حساب', str(row, 'contractorName') || str(row, 'contractor') || '—'],
    ['ثبت‌کننده', str(row, 'createdByName') || '—'],
  ] as [string, string][]).filter(([, v]) => v)

  return (
    <>
      <div className="page-head">
        <h1>
          {flow.titleFa} {toFa(str(row, 'code'))}
        </h1>
        <p>{flow.summary(row)}</p>
      </div>

      <div style={{ display: 'grid', gap: 14, alignItems: 'start' }} className="doc-cols">
        <div className="panel panel-pad">
          <div className="section-title">مشخصات</div>
          <div style={{ marginTop: 10 }}>
            {facts.map(([k, v]) => (
              <div key={k} className="op-row">
                <span>{k}</span>
                <b className={k === 'شماره' ? 'mono' : undefined}>{v}</b>
              </div>
            ))}
          </div>
          {spec.table === 'letters' && (
            <div className="op-note">
              <div style={{ marginBottom: 6 }}>مستندات ({toFa(files.length)})</div>
              {files.length === 0 ? (
                <span>پیوستی ثبت نشده است</span>
              ) : (
                files.map((f) => (
                  <div key={f.id} style={{ fontFamily: 'var(--font-mono, monospace)' }}>
                    {toFa(f.name)} — {toFa(Math.max(1, Math.round(f.sizeBytes / 1024)))} کیلوبایت — {toFa(f.uploadedByName)}
                  </div>
                ))
              )}
            </div>
          )}
        </div>

        <FlowBar model={model} rowId={String(row.id)} />
      </div>

      <div className="panel panel-pad" style={{ marginTop: 14 }}>
        <div className="section-title">خطِ زمان</div>
        <div style={{ marginTop: 12 }}>
          <EventsLine events={events} />
        </div>
      </div>

      <div style={{ marginTop: 14, display: 'flex', gap: 12, alignItems: 'center' }}>
        <span className={`badge ${TONE[stateColor(model.stage)] ?? ''}`}>{model.stageFa}</span>
        <Link href={flow.home} className="muted">
          بازگشت به فهرست
        </Link>
      </div>
    </>
  )
}
