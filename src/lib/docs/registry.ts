import type { TaskDomain } from '@prisma/client'

export type DocKey =
  | 'letter-in'
  | 'letter-out'
  | 'permit'
  | 'statement'
  | 'contract-end'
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
  /** ستونی که بلوکِ محل اجرا را نگه می‌دارد؛ فقط مدارکِ اجراییِ سایت در شماره‌شان بلوک می‌گیرند */
  scopeField?: 'blockCode' | 'block'
  /** شمارشِ محلیِ درونِ هر عقد — در دو جدول با قید یکتای (عقد، سریال) تثبیت شده است */
  serialField?: 'contractNo' | 'contractId'
}

export const DOCS: Record<DocKey, DocSpec> = {
  'letter-in': { key: 'letter-in', fa: 'نامه وارده', table: 'letters', prefix: 'LTR-I', domain: 'LETTER' },
  'letter-out': { key: 'letter-out', fa: 'نامه صادره', table: 'letters', prefix: 'LTR-O', domain: 'LETTER' },
  permit: { key: 'permit', fa: 'پرمیت', table: 'permit_requests', prefix: 'PMT', domain: 'PERMIT', scopeField: 'blockCode' },
  statement: {
    key: 'statement',
    fa: 'صورت‌وضعیت',
    table: 'statement_requests',
    prefix: 'SV',
    domain: 'STATEMENT',
    scopeField: 'block',
    serialField: 'contractNo',
  },
  'contract-end': {
    key: 'contract-end',
    fa: 'خاتمه و فسخ',
    table: 'contract_end_requests',
    prefix: 'CE',
    domain: 'CONTRACT_END',
    scopeField: 'block',
    serialField: 'contractNo',
  },
  contractor: {
    key: 'contractor',
    fa: 'اخذ پیمانکار',
    table: 'contractor_requests',
    prefix: 'CR',
    domain: 'CONTRACTOR',
    scopeField: 'blockCode',
    serialField: 'contractNo',
  },
  extension: {
    key: 'extension',
    fa: 'تمدید مدت',
    table: 'contract_extensions',
    prefix: 'EXT',
    domain: 'EXTENSION',
    serialField: 'contractId',
  },
  'new-work': { key: 'new-work', fa: 'کار جدید', table: 'new_works', prefix: 'NW', domain: 'NEW_WORK', serialField: 'contractId' },
  'work-order': {
    key: 'work-order',
    fa: 'دستور کار',
    table: 'work_orders',
    prefix: 'WO',
    domain: 'WORK_ORDER',
    scopeField: 'blockCode',
    serialField: 'contractId',
  },
  goods: { key: 'goods', fa: 'درخواست کالا', table: 'goods_requests', prefix: 'GR', domain: 'GOODS', scopeField: 'blockCode' },
  'goods-exit': { key: 'goods-exit', fa: 'حواله خروج کالا', table: 'goods_exits', prefix: 'GX', domain: 'GOODS_EXIT' },
  warehouse: { key: 'warehouse', fa: 'رسید انبار', table: 'warehouse_receipts', prefix: 'WR', domain: 'WAREHOUSE' },
  purchase: { key: 'purchase', fa: 'خرید خاص', table: 'special_purchase_requests', prefix: 'SP', domain: 'PURCHASE', scopeField: 'blockCode' },
}

export const DOC_KEYS = Object.keys(DOCS) as DocKey[]

/** نامه‌ها یک جدول‌اند اما وارده و صادره شمارهٔ جدا دارند */
export function docOfLetter(direction: string): DocSpec {
  return DOCS[direction === 'OUTGOING' ? 'letter-out' : 'letter-in']
}
