/** برچسب فارسی وضعیت‌ها — نام‌ها از enumهای schema.prisma (بازیابی‌شده از دیتابیس) گرفته شده‌اند */

export const PERMIT_STATUS: Record<string, string> = {
  PENDING: 'در انتظار ناظر',
  SUP_REVIEW: 'بازبینی ناظر',
  APPROVED: 'تأییدشده',
  REJECTED: 'ردشده',
}

export const PURCHASE_STAGE: Record<string, string> = {
  EMERGENCY: 'فوری',
  TECH_EXPERT: 'کارشناس فنی',
  TECH_MANAGER: 'مدیر فنی',
  DEPUTY: 'معاون عمرانی',
  SUPPORT: 'پشتیبانی',
  RETURNED: 'عودت',
}

export const GOODS_STAGE: Record<string, string> = {
  EXPERT: 'کارشناس',
  SUPPORT: 'پشتیبانی',
  DONE: 'تحویل شد',
  RETURNED: 'عودت',
  SUPERVISOR: 'سرپرست',
}

export const GOODS_CARD_STATE: Record<string, string> = { NONE: 'بدون کارت', CONVERTED: 'مبدل‌شده', SKIPPED: 'رد شده' }
export const GOODS_SLIP: Record<string, string> = { PENDING: 'در انتظار تأیید', CONFIRMED: 'تأییدشده' }

export const STATEMENT_STAGE: Record<string, string> = {
  TECHNICAL: 'دفتر فنی',
  SUPERVISOR: 'ناظر',
  MANAGER: 'مدیر فنی',
  DEPUTY: 'معاون عمرانی',
  CONTRACT_OFFICE: 'پیمان و رسیدگی',
  CLOSED: 'بسته‌شده',
  RETURNED: 'عودت',
}

export const STATEMENT_REJECT: Record<string, string> = {
  DURATION: 'مدت پیمان',
  PERMIT: 'پرمیت',
  CEILING: 'سقف مبلغ',
  MANAGEMENT: 'مدیریتی',
}

export const NEW_WORK_STAGE: Record<string, string> = {
  SUP_REQUEST: 'درخواست سرپرست',
  CONTRACT_OFFICE: 'پیمان و رسیدگی',
  MANAGER_APPROVAL: 'تأیید مدیر فنی',
  CONTRACT_EDIT: 'ویرایش عقد',
  CLOSED: 'بسته‌شده',
  RETURNED: 'عودت',
  CANCELLED: 'لغوشده',
}

export const CONTRACTOR_REQUEST_STAGE: Record<string, string> = {
  SUP_REQUEST: 'درخواست سرپرست',
  CONTRACT_OFFICE: 'پیمان و رسیدگی',
  MANAGER_APPROVAL: 'تأیید مدیر فنی',
  DEPUTY_APPROVAL: 'تأیید معاون',
  CLOSED: 'بسته‌شده',
  RETURNED: 'عودت',
  CANCELLED: 'لغوشده',
}

export const CONTRACTOR_FILE_KIND: Record<string, string> = {
  ID_CARD: 'کارت ملی',
  OFFICIAL_GAZETTE: 'روزنامهٔ رسمی',
  LATEST_CHANGES: 'آخرین تغییرات',
  CONTRACT_PDF: 'قرارداد',
}

export const CONTRACT_END_STAGE: Record<string, string> = {
  MANAGER: 'مدیر فنی',
  CONTRACT_OFFICE: 'پیمان و رسیدگی',
  MANAGER_APPROVAL: 'تأیید مدیر',
  DEPUTY_APPROVAL: 'تأیید معاون',
  TECH_EXPERT: 'کارشناس فنی',
  INSPECTORS: 'بازرسان',
  FINAL_FORM: 'فرم نهایی',
  SUP_FIX: 'رفع نقص سرپرست',
  FINAL_ROUND: 'دور نهایی',
  CLOSED: 'بسته‌شده',
  RETURNED: 'عودت',
}

export const CONTRACT_END_KIND: Record<string, string> = { CANCEL: 'فسخ', TERMINATION: 'خاتمه', HANDOVER: 'تحویل' }
export const CONTRACT_END_DECISION: Record<string, string> = { APPROVE: 'تأیید', REJECT: 'رد' }
export const CONTRACT_END_FILE_KIND: Record<string, string> = {
  TECH_DOC: 'مستندات فنی',
  END_DOC: 'اسناد خاتمه',
  ASBUILT_DOC: 'نقشهٔ چون‌ساخت',
}

export const CONTRACT_STATUS: Record<string, string> = {
  DRAFT: 'پیش‌نویس',
  PENDING_APPROVAL: 'در انتظار تأیید',
  ACTIVE: 'جاری',
  EXTENDED: 'تمدیدشده',
  TEMP_HANDED: 'تحویل موقت',
  FINAL_HANDED: 'تحویل قطعی',
  TERMINATED: 'فسخ',
  CANCELLED: 'لغو',
}

export const LETTER_STAGE: Record<string, string> = {
  REVIEW: 'در حال بررسی',
  CIRCULATION: 'چرخش مدارک',
  ARCHIVED: 'بایگانی‌شده',
  RETURNED: 'عودت‌شده',
  WITHDRAWN: 'پس‌گرفته',
}

export const LETTER_DIRECTION: Record<string, string> = { INCOMING: 'وارده', OUTGOING: 'صادر' }
export const LETTER_CONTENT: Record<string, string> = { ORIGINAL: 'اصلی', REPLY: 'پاسخ', FOLLOWUP: 'پیگیری' }
export const ATTACHMENT_KIND: Record<string, string> = { LETTER: 'نامه', SEND_DOC: 'ارسال مدارک' }

export const DISCIPLINE_FA: Record<string, string> = {
  STRUCTURE: 'سازه',
  MECHANICAL: 'تاسیسات مکانیکی',
  ELECTRICAL: 'تاسیسات برقی',
  ARCHITECTURE: 'معماری',
  SURVEY: 'نقشه‌برداری',
}

export const MATERIAL_KIND: Record<string, string> = { GENERAL: 'عمومی', SPECIAL: 'خاص' }
export const ITEM_CLASS: Record<string, string> = { MATERIAL: 'مصالح', EQUIPMENT: 'تجهیزات' }
export const PERSON_TYPE: Record<string, string> = { NATURAL: 'حقیقی', LEGAL: 'حقوقی' }
export const LOCATION_KIND: Record<string, string> = {
  FLOOR_IN_BLOCK: 'طبقه در بلوک',
  WHOLE_BLOCK: 'کل بلوک',
  WHOLE_PROJECT: 'کل پروژه',
}
export const NOTICE_LEVEL: Record<string, string> = { INFO: 'اطلاع', WARN: 'هشدار', CRITICAL: 'بحرانی' }

export const DOMAIN_FA: Record<string, string> = {
  ALERT: 'هشدار',
  PERMIT: 'پرمیت',
  STATEMENT: 'صورت‌وضعیت',
  PURCHASE: 'خرید',
  GOODS: 'کالا',
  GOODS_EXIT: 'خروج کالا',
  WAREHOUSE: 'انبار',
  LETTER: 'نامه',
  CONTRACT_END: 'خاتمه پیمان',
  HANDOVER: 'تحویل',
  DAILY_REPORT: 'گزارش روزانه',
  METREH: 'متره',
  CONTRACTOR: 'اخذ پیمانکار',
  NEW_WORK: 'کار جدید',
  EXTENSION: 'تمدید مدت',
  WORK_ORDER: 'دستور کار',
}

export const PRIORITY_FA: Record<string, string> = { LOW: 'کم', NORMAL: 'عادی', HIGH: 'زیاد', URGENT: 'فوری' }

/** رنگ تقریبی برچسب وضعیت — سبز برای پایان‌یافته، قرمز برای رد، نارنجی برای در انتظار */
export function stateColor(key: string): string {
  if (/APPROVED|DONE|CLOSED|CONFIRMED|ARCHIVED|ACTIVE|FINAL_HANDED/.test(key)) return 'green'
  if (/REJECT|RETURNED|CANCELLED|TERMINATED|CRITICAL|URGENT/.test(key)) return 'red'
  if (/PENDING|EMERGENCY|WARN|SUP_REVIEW/.test(key)) return 'orange'
  if (/DRAFT|NONE|SKIPPED/.test(key)) return 'default'
  return 'blue'
}

export function fa(map: Record<string, string>, key: string | null | undefined): string {
  if (!key) return ''
  return map[key] ?? key
}
