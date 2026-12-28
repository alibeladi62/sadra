import { auth } from '@/lib/auth'
import { redirect } from 'next/navigation'
import { db } from '@/lib/prisma'
import { toFa } from '@/lib/jalali'
import { AuditTable, type AuditRow } from './audit-table'

export const dynamic = 'force-dynamic'

export default async function AuditPage() {
  const session = await auth()
  const user = session?.user
  if (!user?.id) redirect('/login')

  const [logs, total] = await Promise.all([
    db.audit_logs.findMany({
      orderBy: { createdAt: 'desc' },
      take: 200,
      include: { users: { select: { firstName: true, lastName: true, username: true } } },
    }),
    db.audit_logs.count(),
  ])

  const rows: AuditRow[] = logs.map((l) => ({
    id: l.id,
    at: l.createdAt.toISOString(),
    user: l.users ? `${l.users.firstName} ${l.users.lastName}` : '—',
    action: l.action,
    entityType: l.entityType,
    entityId: l.entityId,
    ip: l.ipAddress,
    agent: l.userAgent,
  }))

  return (
    <>
      <div className="page-head">
        <h1>کارکرد سامانه</h1>
        <p>آخرین {toFa(rows.length)} رویداد از {toFa(total)} رویداد ثبت‌شده در دفتر رویدادها</p>
      </div>
      <AuditTable rows={rows} />
    </>
  )
}
