const FA_DIGITS = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹']

export function toFa(input: string | number | null | undefined): string {
  if (input === null || input === undefined) return ''
  return String(input).replace(/\d/g, (d) => FA_DIGITS[Number(d)])
}

export function faToNum(input: string): string {
  return input.replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
}

// `statement_requests.date` و همتایانش رشته‌اند و جلالی نوشته می‌شوند
// (`1405-03-20`)؛ اگر به `new Date()` داده شوند سالِ میلادیِ ۱۴۰۵ ساخته می‌شود
// بازهٔ `12xx–14xx` با هیچ تاریخ میلادیِ این پروژه اشتباه نمی‌شود
const JALALI_HEAD = /^(1[2-4]\d{2})[-/.]\d{1,2}[-/.]\d{1,2}/
const FA_MONTHS = ['فروردین', 'اردیبهشت', 'خرداد', 'تیر', 'مرداد', 'شهریور', 'مهر', 'آبان', 'آذر', 'دی', 'بهمن', 'اسفند']

/** رشتهٔ جلالی را همان‌طور می‌خواند: «۳۰ مهر ۱۴۰۵» */
function jalaliText(value: string): string {
  const [y, m, d] = faToNum(value.trim()).split(/[-/.]/).map(Number)
  if (!y || !m || !d || m > 12) return toFa(value)
  return `${toFa(d)} ${FA_MONTHS[m - 1]} ${toFa(y)}`
}

const faDateFmt = new Intl.DateTimeFormat('fa-IR', {
  numberingSystem: 'arabext',
  calendar: 'persian',
  year: 'numeric',
  month: 'long',
  day: 'numeric',
})
const faShortFmt = new Intl.DateTimeFormat('fa-IR', {
  numberingSystem: 'arabext',
  calendar: 'persian',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
})
const faTimeFmt = new Intl.DateTimeFormat('fa-IR', {
  numberingSystem: 'arabext',
  hour: '2-digit',
  minute: '2-digit',
})

function asDate(value: Date | string | number | null | undefined): Date | null {
  if (value === null || value === undefined || value === '') return null
  const d = value instanceof Date ? value : new Date(value)
  return Number.isNaN(d.getTime()) ? null : d
}

/** «۶ دی ۱۴۰۵» — رشتهٔ جلالیِ ذخیره‌شده در دیتابیس را بدون تبدیل برمی‌گرداند */
export function faDate(value: Date | string | number | null | undefined): string {
  if (typeof value === 'string' && JALALI_HEAD.test(faToNum(value.trim()))) return jalaliText(value)
  const d = asDate(value)
  return d ? faDateFmt.format(d) : '—'
}

/** «۱۴۰۵/۱۰/۰۶» */
export function faDateShort(value: Date | string | number | null | undefined): string {
  if (typeof value === 'string' && JALALI_HEAD.test(faToNum(value.trim()))) {
    const [y, m, d] = faToNum(value.trim()).split(/[-/.]/).map(Number)
    return `${toFa(y)}/${toFa(String(m).padStart(2, '0'))}/${toFa(String(d).padStart(2, '0'))}`
  }
  const d = asDate(value)
  return d ? faShortFmt.format(d) : '—'
}

export function faTime(value: Date | string | number | null | undefined): string {
  const d = asDate(value)
  return d ? faTimeFmt.format(d) : '—'
}

/** «۶ دی ۱۴۰۵ · ۱۰:۳۰» */
export function faDateTime(value: Date | string | number | null | undefined): string {
  const d = asDate(value)
  return d ? `${faDateFmt.format(d)} · ${faTimeFmt.format(d)}` : '—'
}

/** سال جلالیِ یک تاریخ به عدد لاتین — مبنای شماره‌گذاری مدارک */
export function jalaliYear(value: Date | string | number | null | undefined): number {
  const d = asDate(value) ?? new Date()
  return Number(faToNum(faShortFmt.format(d)).slice(0, 4))
}

/** سالِ مدرک از هر دو قرارداد: رشتهٔ جلالی مستقیم، `Date` و ISO میلادی با تبدیل */
export function yearOfDate(value: Date | string | number | null | undefined): number {
  if (typeof value === 'string') {
    const m = JALALI_HEAD.exec(faToNum(value.trim()))
    if (m) return Number(m[1])
  }
  return jalaliYear(value)
}

/** تاریخ میلادی به شکل `YYYY-MM-DD` (برای فیلدهای متنی دیتابیس) */
export function todayLatin(offsetDays = 0): string {
  const d = new Date()
  d.setDate(d.getDate() + offsetDays)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

/** جلالیِ همین روز به شکل `1405-10-09` — همان قالبِ `events[].at` و ستون‌های متنی تاریخ */
export function jalaliLatin(offsetDays = 0): string {
  const d = new Date()
  d.setDate(d.getDate() + offsetDays)
  return faToNum(faShortFmt.format(d)).replace(/\//g, '-')
}

/** ساعت به شکل `09:10` — قالبِ `events[].time` */
export function clockNow(): string {
  return new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit' }).format(new Date())
}

export function faNumber(value: number | string | null | undefined, digits = 0): string {
  const n = typeof value === 'string' ? Number(faToNum(value).replace(/,/g, '')) : value
  if (n === null || n === undefined || Number.isNaN(Number(n))) return '—'
  return new Intl.NumberFormat('fa-IR', { maximumFractionDigits: digits }).format(Number(n))
}

export function faMoney(value: number | string | null | undefined, unit = 'ریال'): string {
  const n = typeof value === 'string' ? Number(faToNum(value)) : value
  if (n === null || n === undefined || Number.isNaN(Number(n))) return '—'
  return `${new Intl.NumberFormat('fa-IR', { maximumFractionDigits: 0 }).format(Math.round(Number(n)))} ${unit}`
}
