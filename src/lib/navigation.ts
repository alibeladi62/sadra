export type NavItem = {
  key: string
  label: string
  href?: string
  perm?: string[]
  icon?: string
  children?: NavItem[]
}

/**
 * درخت منوی سامانه — گروه‌ها همان شش گروهِ مجوز در جدول `permissions` هستند
 * (اجرا، دفتر فنی، نظارت، پشتیبانی، گزارشات، مدیریت سامانه).
 */
export const NAVIGATION: NavItem[] = [
  { key: 'dashboard', label: 'داشبورد', href: '/', icon: 'dashboard' },
  { key: 'taskbox', label: 'کارتابل من', href: '/taskbox', icon: 'inbox' },
  {
    key: 'execution',
    label: 'اجرا',
    icon: 'schedule',
    perm: ['P23', 'P24', 'P25', 'P26', 'P27', 'P28', 'P29', 'P30', 'P31', 'P36', 'P37'],
    children: [
      { key: 'daily-report', label: 'گزارش روزانه', href: '/execution/daily-report', perm: ['P23'], icon: 'fileText' },
      { key: 'req-permit', label: 'درخواست پرمیت', href: '/execution/requests/permit', perm: ['P24'], icon: 'safety' },
      { key: 'req-purchase', label: 'درخواست خرید', href: '/execution/requests/purchase', perm: ['P25'], icon: 'shop' },
      { key: 'req-warehouse', label: 'درخواست کالا از انبار', href: '/execution/requests/warehouse', perm: ['P26'], icon: 'box' },
      { key: 'req-statement', label: 'درخواست صورت‌وضعیت', href: '/execution/requests/statement', perm: ['P27'], icon: 'fileDone' },
      { key: 'req-contractor', label: 'درخواست اخذ پیمانکار', href: '/execution/requests/contractor', perm: ['P28'], icon: 'userSwitch' },
      { key: 'req-letter', label: 'نامه به پیمانکار', href: '/execution/requests/letter', perm: ['P29'], icon: 'fileText' },
      { key: 'req-new-work', label: 'درخواست کار جدید', href: '/execution/requests/new-work', perm: ['P30'], icon: 'apartment' },
      { key: 'req-work-order', label: 'دستور کار', href: '/execution/requests/work-order', perm: ['P36'], icon: 'checkSquare' },
      { key: 'req-contract-end', label: 'درخواست اتمام پیمان', href: '/execution/requests/contract-end', perm: ['P31'], icon: 'fileProtect' },
      { key: 'req-extension', label: 'تمدید مدت پیمان', href: '/execution/requests/extension', perm: ['P37'], icon: 'fund' },
    ],
  },
  {
    key: 'technical',
    label: 'دفتر فنی',
    icon: 'tool',
    perm: ['P7', 'P8', 'P9', 'P10', 'P11', 'P12', 'P13', 'P14', 'P38', 'P6', 'P33'],
    children: [
      { key: 'letters', label: 'نامه‌ها', href: '/technical/letters', perm: ['P6', 'P33', 'P32'], icon: 'fileText' },
      { key: 'wbs', label: 'ساختار WBS', href: '/technical/wbs', perm: ['P11'], icon: 'cluster' },
      { key: 'progress', label: 'پیشرفت فیزیکی', href: '/technical/progress', perm: ['P11', 'P23', 'P5'], icon: 'fund' },
      { key: 'gantt', label: 'گانت چارت', href: '/technical/gantt', perm: ['P12'], icon: 'barChart' },
      { key: 'estimate-materials', label: 'برآورد مصالح', href: '/technical/estimates/materials', perm: ['P9'], icon: 'calculator' },
      { key: 'estimate-execution', label: 'برآورد اجرا', href: '/technical/estimates/execution', perm: ['P10'], icon: 'calculator' },
      { key: 'metreh-materials', label: 'متره مصالح', href: '/technical/metreh/materials', perm: ['P7'], icon: 'wallet' },
      { key: 'metreh-execution', label: 'متره اجرا', href: '/technical/metreh/execution', perm: ['P8', 'P38'], icon: 'wallet' },
      { key: 'metreh-templates', label: 'الگوهای متره', href: '/technical/metreh/templates', perm: ['P7', 'P8'], icon: 'database' },
      { key: 'purchase-requests', label: 'درخواست‌های خرید', href: '/technical/purchase/requests', perm: ['P13'], icon: 'shop' },
      { key: 'contractors', label: 'پیمانکاران', href: '/technical/contracts/contractors', perm: ['P13', 'P3'], icon: 'team' },
      { key: 'statements', label: 'صورت‌وضعیت‌ها', href: '/technical/contracts/statements', perm: ['P14', 'P2'], icon: 'fileDone' },
      { key: 'contract-end', label: 'خاتمه و فسخ', href: '/technical/contracts/end', perm: ['P4'], icon: 'fileProtect' },
    ],
  },
  {
    key: 'supervision',
    label: 'ناظر و کنترل کیفیت',
    icon: 'solution',
    perm: ['P15', 'P16', 'P17', 'P18'],
    children: [
      { key: 'permits', label: 'بررسی پرمیت‌ها', href: '/supervision/permits', perm: ['P15'], icon: 'safety' },
      { key: 'qc', label: 'کنترل کیفیت خرید', href: '/supervision/qc', perm: ['P16'], icon: 'checkSquare' },
      { key: 'defects', label: 'ثبت نواقص', href: '/supervision/work-orders', perm: ['P18'], icon: 'alert' },
      { key: 'handover', label: 'تحویل موقت', href: '/supervision/handover', perm: ['P17'], icon: 'fileProtect' },
    ],
  },
  {
    key: 'support',
    label: 'پشتیبانی و انبار',
    icon: 'shop',
    perm: ['P19', 'P20', 'P21', 'P22'],
    children: [
      { key: 'warehouse-in', label: 'ورود کالا به انبار', href: '/support/warehouse-in', perm: ['P20'], icon: 'database' },
      { key: 'warehouse-out', label: 'خروج کالا از انبار', href: '/support/warehouse-out', perm: ['P21'], icon: 'export' },
      { key: 'special-purchase', label: 'خرید کالای خاص', href: '/support/purchase', perm: ['P19'], icon: 'shop' },
      { key: 'labor', label: 'کارگران امانی', href: '/support/labor', perm: ['P22'], icon: 'team' },
    ],
  },
  {
    key: 'reports',
    label: 'گزارشات',
    icon: 'lineChart',
    perm: ['P5'],
    children: [
      { key: 'reports-index', label: 'همهٔ گزارشات', href: '/reports', perm: ['P5'], icon: 'lineChart' },
      { key: 'reports-progress', label: 'گزارش پیشرفت', href: '/reports/progress', perm: ['P5'], icon: 'lineChart' },
      { key: 'reports-financial', label: 'گزارش مالی', href: '/reports/financial', perm: ['P5'], icon: 'wallet' },
      { key: 'reports-daily', label: 'گزارش روزانه', href: '/reports/daily', perm: ['P5', 'P23'], icon: 'schedule' },
      { key: 'reports-permits', label: 'گزارش پرمیت‌ها', href: '/reports/permits', perm: ['P5', 'P15'], icon: 'safety' },
      { key: 'reports-contractors', label: 'گزارش پیمانکاران', href: '/reports/contractors', perm: ['P5', 'P13'], icon: 'team' },
      { key: 'reports-warehouse', label: 'گزارش انبار', href: '/reports/warehouse', perm: ['P5', 'P20', 'P21'], icon: 'box' },
      { key: 'reports-bottleneck', label: 'گلوگاه‌های اجرا', href: '/reports/bottleneck', perm: ['P5', 'P12'], icon: 'alert' },
      { key: 'reports-profitability', label: 'سودآوری عقود', href: '/reports/profitability', perm: ['P5', 'P2'], icon: 'fund' },
      { key: 'reports-forecast', label: 'پیش‌بینی پایان کار', href: '/reports/forecast', perm: ['P5', 'P12'], icon: 'clock' },
      { key: 'reports-users', label: 'کاربران و نقش‌ها', href: '/reports/users', perm: ['P5', 'P39'], icon: 'team' },
      { key: 'reports-audit', label: 'کارکرد سامانه', href: '/reports/audit', perm: ['P39', 'P40'], icon: 'alert' },
    ],
  },
  {
    key: 'admin',
    label: 'مدیریت سامانه',
    icon: 'team',
    perm: ['P39', 'P40', 'P32'],
    children: [
      { key: 'users', label: 'کاربران و نقش‌ها', href: '/settings/users', perm: ['P39'], icon: 'team' },
      { key: 'archive', label: 'بایگانی مدارک', href: '/archive', perm: ['P40'], icon: 'database' },
    ],
  },
]

/**
 * منوی پیمانکار — مسیرهای /contractor در فهرست مسیرهای بیلد واقعی هم وجود دارند
 * و کاربر پیمانکار (contractorId غیرتهی) فقط همین‌ها را می‌بیند.
 */
export const CONTRACTOR_NAV: NavItem[] = [
  { key: 'c-portal', label: 'پروندهٔ من', href: '/contractor', icon: 'fileText' },
  { key: 'c-statements', label: 'صورت‌وضعیت‌های من', href: '/contractor?tab=statements', icon: 'fileDone' },
  { key: 'c-letters', label: 'نامه‌های من', href: '/contractor?tab=letters', icon: 'inbox' },
  { key: 'c-archive', label: 'بایگانی مدارک من', href: '/contractor/archive', icon: 'database' },
]

/** فقط شاخه‌هایی که کاربر مجوزشان را دارد نگه می‌دارد */
export function filterNav(items: NavItem[], permissions: string[], isContractor = false): NavItem[] {
  if (isContractor) return CONTRACTOR_NAV
  const allowed = (it: NavItem) => !it.perm || it.perm.some((p) => permissions.includes(p))
  return items
    .filter(allowed)
    .map((it) => (it.children ? { ...it, children: filterNav(it.children, permissions, isContractor) } : it))
    .filter((it) => !it.children || it.children.length > 0)
}

export function leaves(items: NavItem[], acc: NavItem[] = []): NavItem[] {
  for (const it of items) {
    if (it.children?.length) leaves(it.children, acc)
    else if (it.href && it.href !== '/') acc.push(it)
  }
  return acc
}
