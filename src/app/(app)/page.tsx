import { redirect } from 'next/navigation'
import { auth } from '@/lib/auth'
import { db } from '@/lib/prisma'
import { NAVIGATION, filterNav, leaves } from '@/lib/navigation'
import { toFa } from '@/lib/jalali'
import { DashboardView } from './dashboard-view'

export const dynamic = 'force-dynamic'

export default async function DashboardPage() {
  const session = await auth()
  const user = session?.user
  if (!user?.id) redirect('/login')

  const todayStart = new Date()
  todayStart.setHours(0, 0, 0, 0)

  const [openTasks, closedToday, letters, permits] = await Promise.all([
    db.taskbox.count({ where: { toUserId: user.id, status: 'PENDING' } }),
    db.taskbox.count({ where: { toUserId: user.id, closedAt: { gte: todayStart } } }),
    db.letters.count(),
    db.permit_requests.count({ where: { status: { in: ['PENDING', 'SUP_REVIEW'] } } }),
  ])

  const shortcuts = leaves(filterNav(NAVIGATION, user.permissions, !!user.contractorId)).slice(0, 8)
  const zoneLabel = user.blockScope?.length ? `بلوک‌های ${toFa(user.blockScope.join('، '))}` : ''

  return (
    <DashboardView
      greeting={`سلام ${user.firstName} ${user.lastName} 👋`}
      subtitle={`${user.roleNameFa}${zoneLabel ? ` · ${zoneLabel}` : ''} — نمای کلی کارتابل`}
      stats={[
        { label: 'کارت‌های باز', value: toFa(openTasks), icon: 'inbox', tone: 'warning', unit: 'کارت' },
        { label: 'کارهای انجام‌شدهٔ امروز', value: toFa(closedToday), icon: 'checkCircle', tone: 'success', unit: 'کارت' },
        { label: 'نامه‌های ثبت‌شده', value: toFa(letters), icon: 'fileText', tone: 'accent', unit: 'نامه' },
        { label: 'پرمیت‌های در جریان', value: toFa(permits), icon: 'safety', tone: 'danger', unit: 'پرمیت' },
      ]}
      shortcuts={shortcuts.map((s) => ({ href: s.href!, label: s.label, icon: s.icon }))}
    />
  )
}
