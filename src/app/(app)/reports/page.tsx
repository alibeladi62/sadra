import { auth } from '@/lib/auth'
import { redirect } from 'next/navigation'
import { NAVIGATION, type NavItem } from '@/lib/navigation'
import { toFa } from '@/lib/jalali'
import { ReportsGrid } from './reports-grid'

export const dynamic = 'force-dynamic'

const HINTS: Record<string, string> = {
  '/reports/progress': 'درصد پیشرفت هر بلوک و انحراف از برنامهٔ زمان‌بندی',
  '/reports/financial': 'جمع عقود، صورت‌وضعیت‌های تأییدشده و ماندهٔ پرداخت',
  '/reports/daily': 'گزارش‌های روزانهٔ ثبت‌شده به تفکیک بلوک و سرپرست',
  '/reports/permits': 'پرمیت‌های صادرشده، وضعیت هر کدام و ناظر مربوط',
  '/reports/contractors': 'عملکرد هر پیمانکار: کار انجام‌شده و تخلفات',
  '/reports/warehouse': 'رسیدها، حواله‌ها و موجودی لحظه‌ای انبار',
  '/reports/bottleneck': 'کارهایی که روی مسیر بحرانی گیر کرده‌اند',
  '/reports/profitability': 'مقایسهٔ برآورد با متره و صورت‌وضعیت هر عقد',
  '/reports/forecast': 'تاریخ مورد انتظار پایان هر بلوک با روند فعلی',
  '/reports/users': 'لیست کاربران، نقش‌ها و آخرین ورود هر نفر',
  '/reports/audit': 'دفتر رویدادها: چه کسی، چه زمانی، چه کاری انجام داد',
}

export default async function ReportsIndexPage() {
  const session = await auth()
  const user = session?.user
  if (!user?.id) redirect('/login')

  const group = NAVIGATION.find((g) => g.key === 'reports')
  const allowed = (it: NavItem) => !it.perm || it.perm.some((p) => (user.permissions as string[]).includes(p))
  const items = (group?.children ?? []).filter((it) => it.href && it.href !== '/reports' && allowed(it))

  return (
    <>
      <div className="page-head">
        <h1>گزارشات</h1>
        <p>{toFa(items.length)} گزارش در دسترس شما — بقیه با مجوز مدیریتی باز می‌شوند</p>
      </div>
      <ReportsGrid items={items.map((it) => ({ href: it.href!, label: it.label, icon: it.icon ?? 'lineChart', hint: HINTS[it.href!] ?? '' }))} />
    </>
  )
}
