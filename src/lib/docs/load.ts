import { db } from '@/lib/prisma'
import { DOCS, type DocKey, type DocSpec } from './registry'
import type { Row } from './transitions'

export const isDocKey = (v: string): v is DocKey => Object.hasOwn(DOCS, v)

const at = (table: string) => (db as unknown as Record<string, { findUnique(args: { where: Row; include?: Row }): Promise<Row | null> }>)[table]

/**
 * ردیفِ یک مدرک از روی کلیدِ آن.
 * در کارتابلِ اصلی idِ نامه همان شماره‌اش است، اما برای مدارکی که idِ cuid دارند
 * جست‌وجو با شماره هم کار می‌کند تا لینک‌های چاپ‌شده در گزارش‌ها نشکنند.
 */
export async function loadDoc(doc: string, id: string): Promise<{ key: DocKey; spec: DocSpec; row: Row } | null> {
  if (!isDocKey(doc)) return null
  const spec = DOCS[doc]
  const table = at(spec.table)
  let row = await table.findUnique({ where: { id } })
  if (!row) row = await table.findUnique({ where: { code: id } })
  return row ? { key: doc, spec, row } : null
}
