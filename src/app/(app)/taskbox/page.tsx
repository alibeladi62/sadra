import { redirect } from 'next/navigation'
import { auth } from '@/lib/auth'
import { db } from '@/lib/prisma'
import { TaskStatus } from '@prisma/client'
import { toFa } from '@/lib/jalali'
import { TaskInbox, type TaskCard } from './task-inbox'

export const dynamic = 'force-dynamic'

const OPEN: TaskStatus[] = [TaskStatus.PENDING, TaskStatus.IN_PROGRESS, TaskStatus.CHANGES_REQUESTED, TaskStatus.REDIRECTED]
const DONE: TaskStatus[] = [TaskStatus.APPROVED, TaskStatus.REJECTED, TaskStatus.ARCHIVED]

export default async function TaskboxPage() {
  const session = await auth()
  const user = session?.user
  if (!user?.id) redirect('/login')

  const [openRows, doneRows] = await Promise.all([
    db.taskbox.findMany({
      where: { toUserId: user.id, status: { in: OPEN } },
      orderBy: [{ priority: 'desc' }, { createdAt: 'desc' }],
      take: 60,
      include: { users_taskbox_fromUserIdTousers: { select: { firstName: true, lastName: true } } },
    }),
    db.taskbox.findMany({
      where: { toUserId: user.id, status: { in: DONE } },
      orderBy: [{ closedAt: 'desc' }],
      take: 15,
      include: { users_taskbox_fromUserIdTousers: { select: { firstName: true, lastName: true } } },
    }),
  ])

  const pending: TaskCard[] = openRows.map((t) => ({
    id: t.id,
    title: t.title,
    description: t.description,
    domain: t.domain,
    status: t.status,
    priority: t.priority,
    entityCode: t.entityCode,
    href: t.href,
    dueDate: t.dueDate?.toISOString() ?? null,
    fromName: t.users_taskbox_fromUserIdTousers
      ? `${t.users_taskbox_fromUserIdTousers.firstName} ${t.users_taskbox_fromUserIdTousers.lastName}`
      : null,
  }))

  const closed: TaskCard[] = doneRows.map((t) => ({
    id: t.id,
    title: t.title,
    description: t.description,
    domain: t.domain,
    status: t.status,
    priority: t.priority,
    entityCode: t.entityCode,
    href: t.href,
    dueDate: t.dueDate?.toISOString() ?? null,
    fromName: t.users_taskbox_fromUserIdTousers
      ? `${t.users_taskbox_fromUserIdTousers.firstName} ${t.users_taskbox_fromUserIdTousers.lastName}`
      : null,
  }))

  return (
    <>
      <div className="page-head">
        <h1>کارتابل من</h1>
        <p>
          {toFa(pending.length)} کارت در انتظار اقدام · {toFa(closed.length)} کارت اخیراً بسته‌شده
        </p>
      </div>
      <TaskInbox pending={pending} closed={closed} />
    </>
  )
}
