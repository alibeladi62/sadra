import { Prisma } from '@prisma/client'
import { db } from '@/lib/prisma'
import { jalaliYear, toFa } from '@/lib/jalali'
import type { DocSpec } from './registry'

type Row = Record<string, unknown>

interface DocDelegate {
  findFirst(args: { where: Row; orderBy: Row; select: Row }): Promise<Row | null>
}

const at = (table: string) => (db as unknown as Record<string, DocDelegate>)[table]

const PAD = 4

function scopeToken(spec: DocSpec, row: Row): string {
  if (!spec.scopeField) return ''
  const raw = String(row[spec.scopeField] ?? '').trim()
  return raw ? raw.replace(/[\s\u200c]+/g, '').replace(/[^A-Za-z0-9_-]/g, '').toUpperCase() : ''
}

/** `PMT-A1-1405-` — پیشوندِ یکسان هم‌معنی با یک شمارندهٔ مستقل */
export function codeHead(spec: DocSpec, row: Row): string {
  const scope = scopeToken(spec, row)
  const year = jalaliYear((row.date as string) || new Date())
  return `${spec.prefix}${scope ? `-${scope}` : ''}-${year}-`
}

// شماره‌ها در دیتابیسِ اصلی هیچ sequence‌ای نداشتند (pg_sequences خالی است)، پس
// شمارنده از خودِ جدول خوانده می‌شود. چون دنباله هم‌عرض پد شده، بیشترینِ
// رشته‌ای همان بیشترینِ عددی است.
export async function nextCode(spec: DocSpec, row: Row): Promise<string> {
  const head = codeHead(spec, row)
  const last = await at(spec.table).findFirst({
    where: { code: { startsWith: head } },
    orderBy: { code: 'desc' },
    select: { code: true },
  })
  const n = last ? Number(String(last.code).slice(head.length)) + 1 : 1
  return `${head}${String(n).padStart(PAD, '0')}`
}

export async function nextSerial(spec: DocSpec, row: Row): Promise<number> {
  if (!spec.serialField) throw new Error(`${spec.key}: سریالِ درون‌عقدی ندارد`)
  const last = await at(spec.table).findFirst({
    where: { [spec.serialField]: row[spec.serialField] },
    orderBy: { serial: 'desc' },
    select: { serial: true },
  })
  return Number(last?.serial ?? 0) + 1
}

export async function codeFields(spec: DocSpec, row: Row): Promise<{ code: string; serial?: number }> {
  const fields: { code: string; serial?: number } = { code: await nextCode(spec, row) }
  if (spec.serialField) fields.serial = await nextSerial(spec, row)
  return fields
}

export function isUniqueViolation(error: unknown): boolean {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002'
}

/** نمایشِ فارسیِ شماره در رابط کاربری؛ خودِ مقدار در دیتابیس ASCII می‌ماند */
export function showCode(code: string | null | undefined): string {
  return code ? toFa(code) : '—'
}
