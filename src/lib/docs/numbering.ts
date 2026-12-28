import { Prisma } from '@prisma/client'
import { db } from '@/lib/prisma'
import { toFa, yearOfDate } from '@/lib/jalali'
import type { DocSpec } from './registry'

type Row = Record<string, unknown>

interface DocDelegate {
  findFirst(args: { where: Row; orderBy: Row; select: Row }): Promise<Row | null>
}

const at = (table: string) => (db as unknown as Record<string, DocDelegate>)[table]

/** فقط حرف و رقم و خط فاصله در شماره می‌ماند؛ نام بلوک‌ها ASCII است (A1، Z3، SITE) */
function token(value: unknown): string {
  return String(value ?? '').trim().replace(/[\s\u200c]+/g, '').replace(/[^A-Za-z0-9_-]/g, '').toUpperCase()
}

/** شمارهٔ عقد `1405-07` به `07` تبدیل می‌شود تا در میانهٔ شمارهٔ مدرک بنشیند */
function contractToken(spec: DocSpec, row: Row): string {
  if (!spec.contractNoField) return ''
  const raw = token(row[spec.contractNoField])
  if (!raw) return ''
  const tail = raw.includes('-') ? raw.slice(raw.lastIndexOf('-') + 1) : raw
  return tail.replace(/\D/g, '').padStart(2, '0')
}

/** `PRM-1405-A1-` یا `STM-1405-07-` — پیشوندِ یکسان هم‌معنی با یک شمارندهٔ مستقل */
export function codeHead(spec: DocSpec, row: Row): string {
  const year = yearOfDate((row[spec.dateField] as string | Date | null) || new Date())
  const block = spec.blockField ? token(row[spec.blockField]) : ''
  const contract = contractToken(spec, row)
  return [spec.prefix, String(year), block, contract].filter(Boolean).join('-') + '-'
}

// دیتابیسِ اصلی هیچ sequence‌ای نداشت (pg_sequences خالی است)، پس شمارنده از
// خودِ جدول خوانده می‌شود. چون دنباله هم‌عرض پد شده، بیشترینِ رشته‌ای همان
// بیشترینِ عددی است.
export async function nextCode(spec: DocSpec, row: Row): Promise<string> {
  const head = codeHead(spec, row)
  const last = await at(spec.table).findFirst({
    where: { code: { startsWith: head } },
    orderBy: { code: 'desc' },
    select: { code: true },
  })
  const n = last ? Number(String(last.code).slice(head.length)) + 1 : 1
  return `${head}${String(n).padStart(spec.width, '0')}`
}

/** شمارندهٔ درون‌عقدی؛ برای مدارکی که شمارهٔ عقد در میانه دارند، در همان عقد می‌شمارد */
export async function nextSerial(spec: DocSpec, row: Row): Promise<number> {
  if (!spec.serialField) throw new Error(`${spec.key}: ستون شمارنده ندارد`)
  const where: Row = spec.contractNoField ? { [spec.contractNoField]: row[spec.contractNoField] } : {}
  const last = await at(spec.table).findFirst({
    where,
    orderBy: { [spec.serialField]: 'desc' },
    select: { [spec.serialField]: true },
  })
  return Number(last?.[spec.serialField] ?? 0) + 1
}

/** هر دو فیلدی که هنگام ساختِ مدرک باید پر شود: code و شمارندهٔ درون‌عقدی */
export async function codeFields(spec: DocSpec, row: Row): Promise<Row> {
  const fields: Row = { code: await nextCode(spec, row) }
  if (spec.serialField) fields[spec.serialField] = await nextSerial(spec, row)
  return fields
}

export function isUniqueViolation(error: unknown): boolean {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002'
}

/** نمایشِ فارسیِ شماره در رابط کاربری؛ خودِ مقدار در دیتابیس ASCII می‌ماند */
export function showCode(code: string | null | undefined): string {
  return code ? toFa(code) : '—'
}
