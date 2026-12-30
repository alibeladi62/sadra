import type { TaskDomain } from '@prisma/client'
import type { DocKey } from './registry'
import { faNumber, toFa } from '@/lib/jalali'
import { DISCIPLINE_FA } from '@/lib/labels'

/**
 * جدول جریان کار چهارده نوع مدرک.
 *
 * هر مرحلهٔ این جدول از دیتابیسِ بازیابی‌شده خوانده شده است، نه از حدس:
 * ۹۲ ردیفِ `taskbox` دقیقاً همان کلیدِ کارت (`letter:review:expert`)، نقشِ گیرنده،
 * صفحه‌ای که کارت به آن می‌رود و پسوندِ فارسیِ عنوانِ کارت را نگه داشته‌اند؛ متنِ
 * رویدادها از آرایهٔ `events` ردیف‌های واقعی (STM/LTR/RCV) نقل شده است. مدارکی که در
 * دیتابیسِ بازگردانده‌شده ردیفی نداشتند (اخذ پیمانکار، کار جدید، تمدید، دستور کار)
 * از روی enumِ همان جدول و برچسب‌های `labels.ts` چیده شده‌اند و با یادداشتِ «بازسازی» مشخص‌اند.
 *
 * نگهبانِ مجوز: مجوزِ هر مرحله طوری انتخاب شده که نقشِ گیرندهٔ کارت حتماً آن را در
 * `role_permissions` دارد (راستی‌آزمایی روی همین دیتابیس انجام شد).
 */

export type Row = Record<string, unknown>

export type RoleCode =
  | 'CEO'
  | 'SITE_SUPERVISOR'
  | 'TECH_EXPERT'
  | 'TECH_EXEC_MANAGER'
  | 'DEPUTY_CIVIL'
  | 'CONTRACT_EXPERT'
  | 'QUALITY_INSPECTOR'
  | 'SUPPORT_EXPERT'
  | 'DOCUMENT_CIRCULATION'

/** انتخابِ گیرنده‌های کارت */
export type Fanout =
  /** سازندهٔ مدرک — برگشت‌ها، تاییدهای مرحلهٔ خودش و کارت‌های اطلاع */
  | 'creator'
  /** همهٔ دارندگانِ نقش */
  | 'role'
  /** دارندگانِ نقش در ناحیهٔ بلوکِ مدرک */
  | 'zone'
  /** ناظرِ همان رشتهٔ فنی */
  | 'discipline'

export type Step = {
  /** مقدارِ ستون مرحله در جدولِ مدرک (`stage` یا `status`) */
  value: string
  /** کلیدِ کارت در `taskbox.stage`؛ نبودنش یعنی مرحله کارتِ اقدام نمی‌گیرد */
  card?: string
  /** پسوندِ عنوانِ کارت، عیناً همان چیزی که در کارتابلِ اصلی دیده شد */
  fa: string
  role?: RoleCode
  /** مجوزِ لازم برای اقدام در این مرحله */
  perm?: string
  href?: string
  /** کارتِ اطلاع است؛ اقدامی از گیرنده نمی‌خواهد (`requiresAction=false`) */
  notify?: boolean
  fanout?: Fanout
  /** فیلدِ JSON تصمیمِ همین مرحله (نامه دو بررسی‌کنندهٔ موازی دارد) */
  decision?: 'expertDecision' | 'managerDecision'
  /** مقدارِ مرحله پس از تأیید */
  next?: string
  /** مقدارِ مرحله پس از رد */
  back?: string
  /** قالبِ متنِ رویداد؛ `%token%` از ردیفِ مدرک جایگزین می‌شود */
  event?: string
  backEvent?: string
}

export type Flow = {
  doc: DocKey
  /** مدرک جریانِ تایید ندارد: یک‌جا ثبت و بایگانی می‌شود */
  none?: boolean
  stageField: 'stage' | 'status' | 'slip'
  /** نامِ enum برای پیامِ خطا */
  stageEnum: string
  /** مقدارِ TaskDomain در کارتابل */
  domain: TaskDomain
  /** واژه‌ای که در عنوانِ کارت می‌آید */
  titleFa: string
  /** صفحهٔ فهرست و فرمِ ثبت */
  home: string
  /** مجوزِ ثبت */
  createPerm: string
  /** مقدارِ مرحله هنگام ثبت */
  entry: string
  /** حالتِ پایانیِ موفق */
  final: string
  steps: Step[]
  /** یک‌خطیِ محتوای مدرک در `taskbox.description` */
  summary: (row: Row, ctx?: Row) => string
  /** عنوانِ کارت؛ پیش‌فرض `${titleFa} ${code} — ${step.fa}` */
  cardTitle?: (row: Row, step: Step) => string
  /** رویداد/رویدادهای لحظهٔ ثبت، نقل‌شده از آرایهٔ `events` ردیف‌های واقعی */
  entryEvent?: string[]
}

export const str = (row: Row, key: string): string => {
  const v = row[key]
  return typeof v === 'string' ? v : v == null ? '' : String(v)
}

const money = (row: Row, key: string) => faNumber(row[key] == null ? null : Number(row[key]))

const defectsText = (row: Row): string => {
  const list = Array.isArray(row.defects) ? (row.defects as unknown[]) : []
  return list.map((d) => (typeof d === 'string' ? d : String((d as Row)?.text ?? ''))).filter(Boolean).join('، ')
}

// ---- نامه (صادر): بررسی موازی کارشناس فنی و مدیر فنی، بعد چرخش مدارک و بایگانی
const LETTER_OUT: Flow = {
  doc: 'letter-out',
  stageField: 'stage',
  stageEnum: 'LetterStage',
  domain: 'LETTER',
  titleFa: 'نامه',
  home: '/technical/letters',
  createPerm: 'P29',
  entry: 'REVIEW',
  final: 'ARCHIVED',
  summary: (r) => str(r, 'subject'),
  cardTitle: (r, s) => `نامه ${str(r, 'code')} به ${str(r, 'contractorName')} — ${s.fa}`,
  entryEvent: ['تهیه نامه ایجادی برای «%contractorName%» (بلوک %blockCode%) و ارجاع به کارشناس فنی و مدیر فنی اجرایی'],
  steps: [
    {
      value: 'REVIEW',
      card: 'letter:review:expert',
      fa: 'در انتظار کارشناس فنی',
      role: 'TECH_EXPERT',
      perm: 'P6',
      href: '/technical/letters',
      decision: 'expertDecision',
      next: 'CIRCULATION',
      back: 'RETURNED',
      event: 'تایید کارشناس فنی — در انتظار تصمیم مدیر فنی اجرایی',
      backEvent: 'رد کارشناس فنی — بازگشت نامه به سرپرست اجرا',
    },
    {
      value: 'REVIEW',
      card: 'letter:review:manager',
      fa: 'در انتظار مدیر فنی اجرایی',
      role: 'TECH_EXEC_MANAGER',
      perm: 'P1',
      href: '/technical/letters',
      decision: 'managerDecision',
      next: 'CIRCULATION',
      back: 'RETURNED',
      event: 'تایید مدیر فنی اجرایی — هر دو بررسی‌کننده تایید کردند؛ نامه نهایی و به کارتابل چرخش مدارک رفت',
      backEvent: 'رد مدیر فنی اجرایی — بازگشت نامه به سرپرست اجرا',
    },
    {
      value: 'CIRCULATION',
      card: 'letter:circulation',
      fa: 'در کارتابل چرخش مدارک',
      role: 'DOCUMENT_CIRCULATION',
      perm: 'P32',
      href: '/technical/letters',
      next: 'ARCHIVED',
      event: 'درج شماره %refNo% و تاریخ ارسال فیزیکی %sentAt% — تایید نهایی و خاتمه فرایند، نامه در آرشیو — %sendNote%',
    },
    {
      value: 'ARCHIVED',
      card: 'letter:archived',
      fa: 'بایگانی شد',
      role: 'SITE_SUPERVISOR',
      perm: 'P29',
      href: '/execution/requests/letter',
      notify: true,
      fanout: 'creator',
    },
    {
      value: 'RETURNED',
      card: 'letter:returned',
      fa: 'برگشت به سرپرست اجرا',
      role: 'SITE_SUPERVISOR',
      perm: 'P29',
      href: '/execution/requests/letter',
      fanout: 'creator',
      next: 'REVIEW',
      event: 'اصلاح نامه پس از بازگشت و ارسال دوباره به کارشناس فنی و مدیر فنی اجرایی',
    },
  ],
}

// ---- نامه وارده: دفتر ثبت می‌کند، مستقیم در آرشیو و کارتِ اطلاع به سرپرستان
const LETTER_IN: Flow = {
  doc: 'letter-in',
  stageField: 'stage',
  stageEnum: 'LetterStage',
  domain: 'LETTER',
  titleFa: 'نامه وارده',
  home: '/technical/letters',
  createPerm: 'P33',
  entry: 'ARCHIVED',
  final: 'ARCHIVED',
  summary: (r) => str(r, 'subject'),
  cardTitle: (r) => `نامه وارده ${str(r, 'code')} از ${str(r, 'contractorName')}`,
  entryEvent: ['ثبت نامه وارده از «%contractorName%» با شماره %refNo% و قرار دادن در آرشیو — دسترسی مشاهده به سرپرست اجرای مربوطه داده شد'],
  steps: [
    {
      value: 'ARCHIVED',
      card: 'letter:incoming',
      fa: 'دسترسی مشاهده',
      role: 'SITE_SUPERVISOR',
      perm: 'P29',
      href: '/execution/requests/letter',
      notify: true,
      fanout: 'role',
    },
  ],
}

export const FLOWS: Record<DocKey, Flow> = {
  'letter-out': LETTER_OUT,
  'letter-in': LETTER_IN,

  permit: {
    doc: 'permit',
    stageField: 'status',
    stageEnum: 'PermitStatus',
    domain: 'PERMIT',
    titleFa: 'پرمیت',
    home: '/execution/requests/permit',
    createPerm: 'P24',
    entryEvent: ['ثبت و ارجاع به ناظر مسئول'],
    entry: 'PENDING',
    final: 'APPROVED',
    summary: (r) =>
      [
        str(r, 'contractor'),
        `پرمیت ${str(r, 'permitName')}`,
        r.discipline ? `ناظر ${DISCIPLINE_FA[String(r.discipline)] ?? String(r.discipline)}` : '',
        `بلوک ${str(r, 'blockCode')}`,
        str(r, 'subject'),
      ]
        .filter(Boolean)
        .join(' — '),
    steps: [
      {
        value: 'PENDING',
        card: 'permit:review',
        fa: 'بررسی ناظر',
        role: 'QUALITY_INSPECTOR',
        perm: 'P15',
        href: '/supervision/permits',
        fanout: 'discipline',
        next: 'APPROVED',
        back: 'REJECTED',
        event: 'تایید ناظر و صدور پرمیت برای %taskName%',
        backEvent: 'رد پرمیت — نواقص: %defects%',
      },
      {
        value: 'SUP_REVIEW',
        card: 'permit:review',
        fa: 'بازبینی ناظر',
        role: 'QUALITY_INSPECTOR',
        perm: 'P15',
        href: '/supervision/permits',
        fanout: 'discipline',
        next: 'APPROVED',
        back: 'REJECTED',
        event: 'بازبینی میدانی ناظر تکمیل شد — صدور پرمیت',
        backEvent: 'رد پرمیت پس از بازبینی — نواقص: %defects%',
      },
      {
        value: 'REJECTED',
        card: 'permit:returned',
        fa: 'رفع نواقص و ارسال مجدد',
        role: 'SITE_SUPERVISOR',
        perm: 'P24',
        href: '/execution/requests/permit',
        fanout: 'creator',
        next: 'PENDING',
        event: 'رفع نواقص و ثبت مجدد درخواست پرمیت',
      },
      { value: 'APPROVED', fa: 'پرمیت صادر شد', role: 'SITE_SUPERVISOR', perm: 'P24', fanout: 'creator', notify: true },
    ],
  },

  statement: {
    doc: 'statement',
    stageField: 'stage',
    stageEnum: 'StatementStage',
    domain: 'STATEMENT',
    titleFa: 'صورت‌وضعیت',
    home: '/technical/contracts/statements',
    createPerm: 'P27',
    entryEvent: ['ثبت درخواست صورت‌وضعیت %no% و ارجاع به کارشناس فنی جهت بررسی و ویرایش'],
    entry: 'TECHNICAL',
    final: 'CLOSED',
    summary: (r) =>
      `${str(r, 'contractor')} — ناخالص ${money(r, 'initialAmount')} تومان${r.rejectText ? ` — علت رد: ${str(r, 'rejectText')}` : ''}`,
    steps: [
      {
        value: 'TECHNICAL',
        card: 'statement:technical',
        fa: 'بررسی و ویرایش کارشناس فنی',
        role: 'TECH_EXPERT',
        perm: 'P13',
        next: 'SUPERVISOR',
        back: 'RETURNED',
        event: 'بررسی فنی و تایید صورت‌وضعیت بدون تغییر مقدار — ارسال به سرپرست اجرا',
        backEvent: 'رد کارشناس فنی — بازگشت به سرپرست اجرا',
      },
      {
        value: 'SUPERVISOR',
        card: 'statement:supervisor',
        fa: 'ویرایش نهایی سرپرست اجرا',
        role: 'SITE_SUPERVISOR',
        perm: 'P27',
        fanout: 'creator',
        next: 'MANAGER',
        back: 'RETURNED',
        event: 'تایید ویرایش نهایی سرپرست اجرا و ارسال به مدیر فنی اجرایی',
        backEvent: 'سرپرست اجرا درخواست را پس گرفت',
      },
      {
        value: 'MANAGER',
        card: 'statement:manager',
        fa: 'تایید مدیر فنی اجرایی',
        role: 'TECH_EXEC_MANAGER',
        perm: 'P13',
        next: 'DEPUTY',
        back: 'RETURNED',
        event: 'تایید مدیر فنی اجرایی و ارجاع به معاون عمرانی',
        backEvent: 'رد مدیر فنی اجرایی — بازگشت به سرپرست اجرا',
      },
      {
        value: 'DEPUTY',
        card: 'statement:deputy',
        fa: 'تایید معاون عمرانی',
        role: 'DEPUTY_CIVIL',
        perm: 'P2',
        next: 'CONTRACT_OFFICE',
        back: 'RETURNED',
        event: 'تایید نهایی معاون عمرانی و ارجاع به امور پیمان',
        backEvent: 'رد معاون عمرانی — بازگشت به سرپرست اجرا',
      },
      {
        value: 'CONTRACT_OFFICE',
        card: 'statement:contract_office',
        fa: 'امور پیمان — ارسال به مالی تعاونی',
        role: 'CONTRACT_EXPERT',
        perm: 'P14',
        next: 'CLOSED',
        back: 'RETURNED',
        event: 'ارسال به مالی تعاونی (خارج از نرم‌افزار) — خاتمه فرایند',
        backEvent: 'امور پیمان صورت‌وضعیت را عودت داد',
      },
      {
        value: 'RETURNED',
        card: 'statement:returned',
        fa: 'بازگشت به سرپرست اجرا — رد صورت‌وضعیت',
        role: 'SITE_SUPERVISOR',
        perm: 'P27',
        fanout: 'creator',
        next: 'TECHNICAL',
        event: 'ارسال مجدد صورت‌وضعیت پس از رفع موارد ردشده',
      },
      { value: 'CLOSED', fa: 'بسته شد' },
    ],
  },

  purchase: {
    doc: 'purchase',
    stageField: 'stage',
    stageEnum: 'PurchaseStage',
    domain: 'PURCHASE',
    titleFa: 'درخواست خرید',
    home: '/execution/requests/purchase',
    createPerm: 'P25',
    entryEvent: ['ثبت درخواست خرید کالای خاص', 'ارجاع چهارگانه: کارشناس فنی، مدیر فنی اجرایی، معاون عمرانی، ناظر کیفی'],
    entry: 'EMERGENCY',
    final: 'SUPPORT',
    summary: (r) =>
      [str(r, 'title'), r.requestedQty ? `${money(r, 'requestedQty')} ${str(r, 'unit')}` : '', `بلوک ${str(r, 'blockCode')}`, str(r, 'floorCode')]
        .filter(Boolean)
        .join(' — '),
    steps: [
      {
        // فقط درخواستِ فوری از این مرحله می‌گذرد؛ مسیرِ عادی مستقیم به کنترل کارشناس فنی می‌رود
        value: 'EMERGENCY',
        card: 'purchase:emergency',
        fa: 'در انتظار بررسی اضطرار (کارشناس فنی)',
        role: 'TECH_EXPERT',
        perm: 'P13',
        href: '/technical/purchase/requests',
        next: 'TECH_EXPERT',
        back: 'RETURNED',
        event: 'تایید اضطرار توسط کارشناس فنی و ارسال به کنترل کارشناس فنی',
        backEvent: 'کارشناس فنی حالت اضطرار را تایید نکرد — عودت به سرپرست اجرا',
      },
      {
        value: 'TECH_EXPERT',
        card: 'purchase:tech_expert',
        fa: 'در انتظار کنترل کارشناس فنی',
        role: 'TECH_EXPERT',
        perm: 'P13',
        href: '/technical/purchase/requests',
        next: 'TECH_MANAGER',
        back: 'RETURNED',
        event: 'کنترل کارشناس فنی انجام شد — ارسال به مدیر فنی اجرایی',
        backEvent: 'رد کارشناس فنی — مقدار یا مشخصهٔ کالا صحیح نیست',
      },
      {
        value: 'TECH_MANAGER',
        card: 'purchase:tech_manager',
        fa: 'در انتظار تایید مدیر فنی اجرایی',
        role: 'TECH_EXEC_MANAGER',
        perm: 'P13',
        href: '/technical/purchase/requests',
        next: 'DEPUTY',
        back: 'RETURNED',
        event: 'تایید مدیر فنی اجرایی و ارسال به معاون عمرانی',
        backEvent: 'رد مدیر فنی اجرایی — عودت به سرپرست اجرا',
      },
      {
        value: 'DEPUTY',
        card: 'purchase:deputy',
        fa: 'در انتظار تایید معاون عمرانی',
        role: 'DEPUTY_CIVIL',
        perm: 'P1',
        href: '/technical/purchase/requests',
        next: 'SUPPORT',
        back: 'RETURNED',
        event: 'تایید معاون عمرانی و ارجاع به پشتیبانی برای خرید',
        backEvent: 'رد معاون عمرانی — عودت به سرپرست اجرا',
      },
      {
        value: 'SUPPORT',
        card: 'purchase:support',
        fa: 'ارجاع به پشتیبانی — خرید کالای خاص',
        role: 'SUPPORT_EXPERT',
        perm: 'P19',
        href: '/support/purchase',
        fanout: 'role',
        next: 'SUPPORT',
        event: 'خرید توسط پشتیبانی انجام و به درخواست‌کننده ابلاغ شد',
      },
      {
        value: 'RETURNED',
        card: 'purchase:returned',
        fa: 'بازگشت به سرپرست اجرا',
        role: 'SITE_SUPERVISOR',
        perm: 'P25',
        href: '/execution/requests/purchase',
        fanout: 'creator',
        next: 'EMERGENCY',
        event: 'اصلاح درخواست خرید و ثبت مجدد',
      },
    ],
  },

  goods: {
    doc: 'goods',
    stageField: 'stage',
    stageEnum: 'GoodsStage',
    domain: 'GOODS',
    titleFa: 'درخواست کالا',
    home: '/execution/requests/warehouse',
    createPerm: 'P26',
    entryEvent: ['ثبت درخواست کالا از انبار و ارجاع به پشتیبانی'],
    entry: 'SUPPORT',
    final: 'DONE',
    summary: (r, ctx) =>
      `تهیه‌کننده: ${str(r, 'createdByName')}${r.emergency ? ' — حالت اضطرار' : ''}${ctx?.parentCode ? ` — حواله ${str(ctx, 'parentCode')}` : ''}`,
    steps: [
      {
        value: 'SUPERVISOR',
        fa: 'پیش‌نویس سرپرست',
        role: 'SITE_SUPERVISOR',
        perm: 'P26',
        fanout: 'creator',
        next: 'EXPERT',
        event: 'ارسال درخواست کالا از انبار',
      },
      {
        value: 'EXPERT',
        card: 'goods:expert',
        fa: 'در انتظار تایید اضطرار — کارشناس فنی',
        role: 'TECH_EXPERT',
        perm: 'P26',
        href: '/execution/requests/warehouse',
        next: 'SUPPORT',
        back: 'RETURNED',
        event: 'کارشناس فنی حالت اضطرار را تایید کرد — ارسال به پشتیبانی',
        backEvent: 'کارشناس فنی اضطرار را تایید نکرد — بازگشت به سرپرست اجرا',
      },
      {
        value: 'SUPPORT',
        card: 'goods:support',
        fa: 'در کارتابل پشتیبانی',
        role: 'SUPPORT_EXPERT',
        perm: 'P21',
        href: '/execution/requests/warehouse',
        next: 'DONE',
        back: 'RETURNED',
        event: 'پشتیبانی حوالهٔ خروج را صادر کرد — تایید سرپرست اجرا لازم است',
        backEvent: 'پشتیبانی درخواست را عودت داد',
      },
      { value: 'DONE', fa: 'تحویل شد', role: 'SITE_SUPERVISOR', perm: 'P26', fanout: 'creator', notify: true },
      {
        value: 'RETURNED',
        card: 'goods:returned',
        fa: 'برگشت خورد (عدم تایید اضطرار)',
        role: 'SITE_SUPERVISOR',
        perm: 'P26',
        href: '/execution/requests/warehouse',
        fanout: 'creator',
        next: 'EXPERT',
        event: 'ثبت مجدد درخواست کالا پس از اصلاح',
      },
    ],
  },

  'goods-exit': {
    doc: 'goods-exit',
    stageField: 'slip',
    stageEnum: 'GoodsSlip',
    domain: 'GOODS_EXIT',
    titleFa: 'رسید خروج',
    home: '/support/warehouse-out',
    createPerm: 'P21',
    entryEvent: ['صدور قبض خروج %qty% — تحویل در %handover%'],
    entry: 'PENDING',
    final: 'CONFIRMED',
    summary: (r, ctx) => `محل تحویل: ${str(r, 'handover')}${ctx?.parentCode ? ` — درخواست ${str(ctx, 'parentCode')}` : ''}`,
    steps: [
      {
        value: 'PENDING',
        card: 'goods_exit:confirm',
        fa: 'تایید سرپرست اجرا',
        role: 'SITE_SUPERVISOR',
        perm: 'P26',
        href: '/execution/requests/warehouse',
        fanout: 'creator',
        next: 'CONFIRMED',
        event: 'سرپرست اجرا رسید خروج را تایید کرد — کالا تحویل شد',
      },
      { value: 'CONFIRMED', fa: 'تایید و تحویل شد', role: 'SUPPORT_EXPERT', perm: 'P21', fanout: 'role', notify: true },
    ],
  },

  'contract-end': {
    doc: 'contract-end',
    stageField: 'stage',
    stageEnum: 'ContractEndStage',
    domain: 'CONTRACT_END',
    titleFa: 'خاتمه پیمان',
    home: '/technical/contracts/end',
    createPerm: 'P31',
    entryEvent: ['ثبت درخواست خاتمه یا فسخ پیمان %contractNo% (%contractor%) — ارجاع به مدیر فنی اجرایی'],
    entry: 'MANAGER',
    final: 'CLOSED',
    summary: (r) => `${str(r, 'contractor')} — ${str(r, 'subject')}${r.rejectText ? ` — علت رد: ${str(r, 'rejectText')}` : ''}`,
    cardTitle: (r, s) => `${r.kind === 'CANCEL' ? 'فسخ' : 'خاتمه'} پیمان ${str(r, 'contractNo')} — ${s.fa}`,
    steps: [
      {
        value: 'MANAGER',
        card: 'end:manager',
        fa: 'کارتابل مدیر فنی اجرایی — ارجاع بررسی به امور پیمان',
        role: 'TECH_EXEC_MANAGER',
        perm: 'P4',
        next: 'CONTRACT_OFFICE',
        back: 'RETURNED',
        event: 'مدیر فنی اجرایی بررسی را به امور پیمان ارجاع داد',
        backEvent: 'رد مدیر فنی اجرایی — ابلاغ عدم تایید به سرپرست اجرا',
      },
      {
        value: 'CONTRACT_OFFICE',
        card: 'end:contract_office',
        fa: 'کارتابل امور پیمان — آپلود مستندات فنی',
        role: 'CONTRACT_EXPERT',
        perm: 'P13',
        next: 'DEPUTY_APPROVAL',
        back: 'RETURNED',
        event: 'امور پیمان مستندات فنی را آپلود و پرونده را به معاون عمرانی برد',
        backEvent: 'امور پیمان پرونده را عودت داد',
      },
      {
        value: 'DEPUTY_APPROVAL',
        card: 'end:deputy_approval',
        fa: 'تایید معاون عمرانی',
        role: 'DEPUTY_CIVIL',
        perm: 'P4',
        next: 'FINAL_FORM',
        back: 'RETURNED',
        event: 'معاون عمرانی خاتمه را تایید کرد — صدور فرم نهایی',
        backEvent: 'رد معاون عمرانی — بازگشت به سرپرست اجرا',
      },
      {
        value: 'FINAL_FORM',
        card: 'end:final_form',
        fa: 'تکمیل فرم و مستندات فسخ/خاتمه توسط امور پیمان',
        role: 'CONTRACT_EXPERT',
        perm: 'P14',
        next: 'CLOSED',
        event: 'فرم نهایی خاتمه تکمیل و پرونده بسته شد',
      },
      {
        value: 'RETURNED',
        card: 'end:returned',
        fa: 'رد شده — ابلاغ عدم تایید به سرپرست اجرا',
        role: 'SITE_SUPERVISOR',
        perm: 'P31',
        fanout: 'creator',
        next: 'MANAGER',
        event: 'سرپرست اجرا پس از رفع ایراد، درخواست را دوباره ثبت کرد',
      },
      { value: 'CLOSED', fa: 'پرونده بسته شد' },
    ],
  },

  handover: {
    doc: 'handover',
    stageField: 'stage',
    stageEnum: 'ContractEndStage',
    domain: 'HANDOVER',
    titleFa: 'تحویل موقت پیمان',
    home: '/supervision/handover',
    createPerm: 'P31',
    entry: 'TECH_EXPERT',
    final: 'CLOSED',
    summary: (r) => `${str(r, 'contractor')} — ${str(r, 'subject')}${r.rejectText ? ` — علت رد: ${str(r, 'rejectText')}` : ''}`,
    cardTitle: (r, s) => `تحویل موقت پیمان ${str(r, 'contractNo')} — ${s.fa}`,
    steps: [
      {
        value: 'TECH_EXPERT',
        card: 'handover:tech_expert',
        fa: 'کارتابل کارشناس فنی — پیوست نقشه ازبیلت و ارجاع به ناظرین',
        role: 'TECH_EXPERT',
        perm: 'P17',
        next: 'INSPECTORS',
        back: 'RETURNED',
        event: 'کارشناس فنی نقشهٔ چون‌ساخت را پیوست و پرونده را به ناظرین داد',
        backEvent: 'کارشناس فنی مدارک تحویل را کامل ندانست',
      },
      {
        // رأی ناظرین همزمان گرفته می‌شود؛ پرونده فقط وقتی همه رأی دادند جلو می‌رود
        value: 'INSPECTORS',
        card: 'handover:inspectors',
        fa: 'رأی ناظرین مربوطه و درج نواقص',
        role: 'QUALITY_INSPECTOR',
        perm: 'P18',
        fanout: 'role',
        next: 'SUP_FIX',
        back: 'RETURNED',
        event: 'رأی ناظر ثبت شد — نواقص درج شد',
        backEvent: 'ناظر تحویل موقت را رد کرد',
      },
      {
        value: 'SUP_FIX',
        card: 'handover:sup_fix',
        fa: 'رفع نواقص و تایید نهایی سرپرست اجرا',
        role: 'SITE_SUPERVISOR',
        perm: 'P17',
        fanout: 'creator',
        next: 'FINAL_FORM',
        back: 'RETURNED',
        event: 'سرپرست اجرا نواقص را رفع و تحویل را تایید کرد',
        backEvent: 'رفع نقص انجام نشد',
      },
      {
        value: 'FINAL_FORM',
        card: 'handover:final_form',
        fa: 'تکمیل فرم تحویل موقت توسط امور پیمان',
        role: 'CONTRACT_EXPERT',
        perm: 'P17',
        next: 'CLOSED',
        event: 'فرم تحویل موقت صادر و پرونده بسته شد',
      },
      { value: 'FINAL_ROUND', fa: 'دور نهایی بازبینی', role: 'TECH_EXEC_MANAGER', perm: 'P17', next: 'CLOSED', event: 'دور نهایی بازبینی تکمیل شد' },
      { value: 'RETURNED', card: 'handover:returned', fa: 'بازگشت به سرپرست اجرا', role: 'SITE_SUPERVISOR', perm: 'P31', fanout: 'creator', next: 'TECH_EXPERT', event: 'ارسال مجدد پروندهٔ تحویل' },
      { value: 'CLOSED', fa: 'تحویل قطعی ثبت شد' },
    ],
  },

  // ---- چهار مدرک زیر در دیتابیسِ بازگردانده‌شده هیچ ردیفی نداشتند؛ جریان از
  // ---- enumِ همان جدول و برچسب‌های `labels.ts` بازسازی شده و در اولین ثبتِ واقعی بازبینی می‌شود.
  contractor: {
    doc: 'contractor',
    stageField: 'stage',
    stageEnum: 'ContractorRequestStage',
    domain: 'CONTRACTOR',
    titleFa: 'درخواست اخذ پیمانکار',
    home: '/execution/requests/contractor',
    createPerm: 'P28',
    entry: 'SUP_REQUEST',
    final: 'CLOSED',
    summary: (r) => `${str(r, 'subject')}${r.blockCode ? ` — بلوک ${str(r, 'blockCode')}` : ''}`,
    steps: [
      { value: 'SUP_REQUEST', fa: 'درخواست سرپرست', role: 'SITE_SUPERVISOR', perm: 'P28', fanout: 'creator', next: 'CONTRACT_OFFICE', event: 'ثبت درخواست اخذ پیمانکار و ارسال به امور پیمان' },
      { value: 'CONTRACT_OFFICE', card: 'contractor:contract_office', fa: 'بررسی امور پیمان', role: 'CONTRACT_EXPERT', perm: 'P13', next: 'MANAGER_APPROVAL', back: 'RETURNED', event: 'امور پیمان مدارک را بررسی و تایید کرد', backEvent: 'امور پیمان مدارک را رد کرد' },
      { value: 'MANAGER_APPROVAL', card: 'contractor:manager', fa: 'تایید مدیر فنی اجرایی', role: 'TECH_EXEC_MANAGER', perm: 'P3', next: 'DEPUTY_APPROVAL', back: 'RETURNED', event: 'مدیر فنی اجرایی تایید کرد و پرونده به معاون عمرانی رفت', backEvent: 'رد مدیر فنی اجرایی' },
      { value: 'DEPUTY_APPROVAL', card: 'contractor:deputy', fa: 'تایید معاون عمرانی', role: 'DEPUTY_CIVIL', perm: 'P3', next: 'CLOSED', back: 'RETURNED', event: 'معاون عمرانی تایید کرد — پیمانکار فعال و حساب کاربری ساخته شد', backEvent: 'رد معاون عمرانی' },
      { value: 'RETURNED', card: 'contractor:returned', fa: 'بازگشت به سرپرست اجرا', role: 'SITE_SUPERVISOR', perm: 'P28', fanout: 'creator', next: 'CONTRACT_OFFICE', event: 'ارسال مجدد درخواست اخذ پیمانکار' },
      { value: 'CANCELLED', fa: 'لغو شد' },
      { value: 'CLOSED', fa: 'پیمانکار اخذ شد' },
    ],
  },

  'new-work': {
    doc: 'new-work',
    stageField: 'stage',
    stageEnum: 'NewWorkStage',
    domain: 'NEW_WORK',
    titleFa: 'کار جدید',
    home: '/execution/requests/new-work',
    createPerm: 'P30',
    entry: 'SUP_REQUEST',
    final: 'CLOSED',
    summary: (r) =>
      [str(r, 'title'), r.estimatedAmount ? `${money(r, 'estimatedAmount')} تومان` : '', r.blockCode ? `بلوک ${str(r, 'blockCode')}` : '']
        .filter(Boolean)
        .join(' — '),
    steps: [
      { value: 'SUP_REQUEST', fa: 'درخواست سرپرست', role: 'SITE_SUPERVISOR', perm: 'P30', fanout: 'creator', next: 'CONTRACT_OFFICE', event: 'ثبت درخواست کار جدید و ارسال به امور پیمان' },
      { value: 'CONTRACT_OFFICE', card: 'new_work:contract_office', fa: 'بررسی امور پیمان', role: 'CONTRACT_EXPERT', perm: 'P13', next: 'MANAGER_APPROVAL', back: 'RETURNED', event: 'امور پیمان کار جدید را تایید و به مدیر فنی برد', backEvent: 'امور پیمان کار جدید را رد کرد' },
      { value: 'MANAGER_APPROVAL', card: 'new_work:manager', fa: 'تایید مدیر فنی اجرایی', role: 'TECH_EXEC_MANAGER', perm: 'P3', next: 'CONTRACT_EDIT', back: 'RETURNED', event: 'مدیر فنی اجرایی تایید کرد — الحاق به عقد', backEvent: 'رد مدیر فنی اجرایی' },
      { value: 'CONTRACT_EDIT', card: 'new_work:contract_edit', fa: 'ویرایش عقد و ابلاغ', role: 'CONTRACT_EXPERT', perm: 'P14', next: 'CLOSED', event: 'عقد اصلاح و کار جدید ابلاغ شد' },
      { value: 'RETURNED', card: 'new_work:returned', fa: 'بازگشت به سرپرست اجرا', role: 'SITE_SUPERVISOR', perm: 'P30', fanout: 'creator', next: 'CONTRACT_OFFICE', event: 'ارسال مجدد کار جدید' },
      { value: 'CANCELLED', fa: 'لغو شد' },
      { value: 'CLOSED', fa: 'بسته شد' },
    ],
  },

  extension: {
    doc: 'extension',
    stageField: 'stage',
    stageEnum: 'text (sup_request…)',
    domain: 'EXTENSION',
    titleFa: 'تمدید مدت',
    home: '/execution/requests/extension',
    createPerm: 'P37',
    entry: 'sup_request',
    final: 'closed',
    summary: (r, ctx) => `${ctx?.parentCode ? `عقد ${str(ctx, 'parentCode')} — ` : ''}تمدید تا ${str(r, 'endDateText') || '—'}`,
    steps: [
      { value: 'sup_request', fa: 'درخواست سرپرست', role: 'SITE_SUPERVISOR', perm: 'P37', fanout: 'creator', next: 'contract_office', event: 'ثبت درخواست تمدید مدت و ارسال به امور پیمان' },
      { value: 'contract_office', card: 'extension:contract_office', fa: 'بررسی امور پیمان', role: 'CONTRACT_EXPERT', perm: 'P13', next: 'manager_approval', back: 'returned', event: 'امور پیمان تمدید را بررسی و تایید کرد', backEvent: 'امور پیمان تمدید را رد کرد' },
      { value: 'manager_approval', card: 'extension:manager', fa: 'تایید مدیر فنی اجرایی', role: 'TECH_EXEC_MANAGER', perm: 'P4', next: 'closed', back: 'returned', event: 'تمدید تایید و در عقد ثبت شد', backEvent: 'رد مدیر فنی اجرایی' },
      { value: 'returned', card: 'extension:returned', fa: 'بازگشت به سرپرست اجرا', role: 'SITE_SUPERVISOR', perm: 'P37', fanout: 'creator', next: 'contract_office', event: 'ارسال مجدد درخواست تمدید' },
      { value: 'closed', fa: 'بسته شد' },
    ],
  },

  'work-order': {
    doc: 'work-order',
    stageField: 'stage',
    stageEnum: 'text (issued…)',
    domain: 'WORK_ORDER',
    titleFa: 'دستور کار',
    home: '/execution/requests/work-order',
    createPerm: 'P36',
    entry: 'issued',
    final: 'closed',
    summary: (r, ctx) => `${str(r, 'title')}${ctx?.parentCode ? ` — عقد ${str(ctx, 'parentCode')}` : ''}`,
    steps: [
      { value: 'issued', card: 'work_order:ack', fa: 'ابلاغ به کارگاه و دریافت رسید', role: 'SITE_SUPERVISOR', perm: 'P36', fanout: 'creator', next: 'in_progress', event: 'دستور کار صادر و ابلاغ شد' },
      { value: 'in_progress', card: 'work_order:done', fa: 'انجام و گزارش کار', role: 'SITE_SUPERVISOR', perm: 'P36', fanout: 'creator', next: 'closed', event: 'انجام دستور کار ثبت شد' },
      { value: 'closed', fa: 'بسته شد' },
    ],
  },

  // رسید انبار هم مانند گزارش روزانه جریانِ تایید ندارد: پشتیبانی ثبت می‌کند و تمام.
  warehouse: {
    doc: 'warehouse',
    none: true,
    stageField: 'stage',
    stageEnum: '—',
    domain: 'WAREHOUSE',
    titleFa: 'رسید انبار',
    home: '/support/warehouse-in',
    createPerm: 'P20',
    entry: '',
    final: '',
    summary: (r) => `${str(r, 'title')} — ${money(r, 'qty')}`,
    steps: [],
  },
}

export const flowOf = (doc: DocKey): Flow => FLOWS[doc]

/** همهٔ مراحلی که روی یک مقدارِ مرحله نشسته‌اند (بررسی موازیِ نامه، ناظرینِ تحویل) */
export const stepsAt = (flow: Flow, value: string): Step[] => flow.steps.filter((s) => s.value === value)

export const stepOfCard = (flow: Flow, card: string): Step | undefined => flow.steps.find((s) => s.card === card)

/**
 * مرحلهٔ مقصد پس از یک اقدام.
 * اگر کارتِ خواهر در همان مرحله هنوز باز باشد، مدرک در همان مرحله می‌ماند
 * (بررسی موازیِ نامه و رأی ناظرین تحویل).
 */
export function advanceStage(flow: Flow, step: Step, openSiblings: number): string {
  if (openSiblings > 0) return step.value
  return step.next ?? flow.final
}

/** برچسبِ فارسیِ یک مقدارِ مرحله، برای خطِ زمان و پیام‌ها */
export function stageFa(flow: Flow, value: string): string {
  return flow.steps.find((s) => s.value === value)?.fa ?? value
}

/** `%token%`های قالبِ رویداد از ردیفِ مدرک و ورودیِ کاربر پر می‌شود */
export function renderEvent(template: string, row: Row, extra: Row = {}): string {
  const source: Row = { ...row, ...extra }
  return template.replace(/%([a-zA-Z0-9_]+)%/g, (_, key: string) => {
    if (key === 'defects') return defectsText(source) || '—'
    const v = source[key]
    if (v == null || v === '') return '—'
    return typeof v === 'string' ? v : toFa(String(v))
  })
}
