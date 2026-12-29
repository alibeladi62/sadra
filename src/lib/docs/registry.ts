import type { TaskDomain } from '@prisma/client'

/**
 * مشخصهٔ هر مدرک برای شماره‌گذاری.
 * قالب و پیشوند‌ها از کدهایِ موجودِ دیتابیس استخراج شده‌اند (PRM-1405-A1-0001،
 * STM-1405-01-02، GRN-1405-019، RCV/LTR-…)؛ پیشوند HND هم در آرایهٔ handoversِ
 * seed اصلی دیده شد، پس خاتمه و تحویل دو پیشوند جدا در یک جدول‌اند.
 */

export type DocKey =
  | 'letter-in'
  | 'letter-out'
  | 'permit'
  | 'statement'
  | 'contract-end'
  | 'handover'
  | 'contractor'
  | 'extension'
  | 'new-work'
  | 'work-order'
  | 'goods'
  | 'goods-exit'
  | 'warehouse'
  | 'purchase'

export interface DocSpec {
  key: DocKey
  fa: string
  table: string
  prefix: string
  domain: TaskDomain
  /** رقمِ سریال — در GRN سه رقم است و در STM/END/HND دو رقم */
  width: 2 | 3 | 4
  /** ستونی که سال جلالیِ مدرک از آن خوانده می‌شود */
  dateField: 'date' | 'submittedAt' | 'createdAt'
  /** بلوکِ محل اجرا در شماره می‌آید؛ SITE هم به‌عنوان بلوکِ محوطه‌سازی ثبت می‌شود */
  blockField?: 'blockCode' | 'block'
  /** دو رقمِ آخرِ شمارهٔ عقد در میانهٔ شماره می‌آید */
  contractNoField?: 'contractNo'
  /** شمارندهٔ محلیِ درونِ هر عقد */
  serialField?: 'no' | 'serial'
  /** اگر این مدرک در شماره‌اش بلوک نگیرد، از همین‌جا مشخص می‌شود */
  note?: string
}

export const DOCS: Record<DocKey, DocSpec> = {
  'letter-in': { key: 'letter-in', fa: 'نامه وارده', table: 'letters', prefix: 'RCV', domain: 'LETTER', width: 4, dateField: 'date' },
  'letter-out': { key: 'letter-out', fa: 'نامه صادره', table: 'letters', prefix: 'LTR', domain: 'LETTER', width: 4, dateField: 'date' },
  permit: {
    key: 'permit',
    fa: 'پرمیت',
    table: 'permit_requests',
    prefix: 'PRM',
    domain: 'PERMIT',
    width: 4,
    dateField: 'submittedAt',
    blockField: 'blockCode',
  },
  statement: {
    key: 'statement',
    fa: 'صورت‌وضعیت',
    table: 'statement_requests',
    prefix: 'STM',
    domain: 'STATEMENT',
    width: 2,
    dateField: 'date',
    contractNoField: 'contractNo',
    serialField: 'no',
  },
  'contract-end': {
    key: 'contract-end',
    fa: 'خاتمه و فسخ',
    table: 'contract_end_requests',
    prefix: 'END',
    domain: 'CONTRACT_END',
    width: 2,
    dateField: 'date',
    contractNoField: 'contractNo',
    serialField: 'serial',
  },
  handover: {
    key: 'handover',
    fa: 'تحویل',
    table: 'contract_end_requests',
    prefix: 'HND',
    domain: 'HANDOVER',
    width: 2,
    dateField: 'date',
    contractNoField: 'contractNo',
    serialField: 'serial',
  },

  // ---- چهار مدرک زیر در دیتابیسِ بازیابی‌شده هیچ ردیفی نداشتند، پس شاهدِ
  // ---- قالب ندارند. پیشوند و رقم‌ها به همان سبکِ بالا پیشنهاد شده است.
  contractor: {
    key: 'contractor',
    fa: 'اخذ پیمانکار',
    table: 'contractor_requests',
    prefix: 'CTR',
    domain: 'CONTRACTOR',
    width: 4,
    dateField: 'date',
    blockField: 'blockCode',
    contractNoField: 'contractNo',
    serialField: 'serial',
    note: 'پیشوند پیشنهادی — تاپید مالک (شاهد زنده ندارد)',
  },
  extension: {
    key: 'extension',
    fa: 'تمدید مدت',
    table: 'contract_extensions',
    prefix: 'EXT',
    domain: 'EXTENSION',
    width: 4,
    dateField: 'createdAt',
    serialField: 'serial',
    note: 'پیشوند پیشنهادی — تاپید مالک (شاهد زنده ندارد)',
  },
  'new-work': {
    key: 'new-work',
    fa: 'کار جدید',
    table: 'new_works',
    prefix: 'NWK',
    domain: 'NEW_WORK',
    width: 4,
    dateField: 'date',
    blockField: 'blockCode',
    serialField: 'serial',
    note: 'پیشوند پیشنهادی — تاپید مالک (شاهد زنده ندارد)',
  },
  'work-order': {
    key: 'work-order',
    fa: 'دستور کار',
    table: 'work_orders',
    prefix: 'WKO',
    domain: 'WORK_ORDER',
    width: 4,
    dateField: 'createdAt',
    blockField: 'blockCode',
    serialField: 'serial',
    note: 'پیشوند پیشنهادی — تاپید مالک (شاهد زنده ندارد)',
  },
  goods: { key: 'goods', fa: 'درخواست کالا از انبار', table: 'goods_requests', prefix: 'WHR', domain: 'GOODS', width: 4, dateField: 'date', note: 'در شمارهٔ واقعی بلوک نمی‌گیرد (WHR-1405-0006)' },
  'goods-exit': { key: 'goods-exit', fa: 'حواله خروج کالا', table: 'goods_exits', prefix: 'ISS', domain: 'GOODS_EXIT', width: 4, dateField: 'date', note: 'حواله خروج در شمارهٔ واقعی بلوک نمی‌گیرد' },
  warehouse: { key: 'warehouse', fa: 'رسید انبار', table: 'warehouse_receipts', prefix: 'GRN', domain: 'WAREHOUSE', width: 3, dateField: 'date' },
  purchase: { key: 'purchase', fa: 'خرید خاص', table: 'special_purchase_requests', prefix: 'PUR', domain: 'PURCHASE', width: 4, dateField: 'createdAt', note: 'در شمارهٔ واقعی بلوک نمی‌گیرد' },
}

export const DOC_KEYS = Object.keys(DOCS) as DocKey[]

/** نامه‌ها یک جدول‌اند اما وارده RCV و صادره LTR شماره می‌گیرد */
export function docOfLetter(direction: string): DocSpec {
  return DOCS[direction === 'OUTGOING' ? 'letter-out' : 'letter-in']
}

/** خاتمه و تحویل هم یک جدول‌اند و از راه kind دو پیشوند دارند */
export function docOfContractEnd(kind: string | null | undefined): DocSpec {
  return DOCS[kind === 'HANDOVER' ? 'handover' : 'contract-end']
}
