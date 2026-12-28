import { auth, can } from '@/lib/auth'
import { redirect } from 'next/navigation'
import { db } from '@/lib/prisma'
import { toFa, faDateTime } from '@/lib/jalali'
import { UsersTable, type UserRow, type RoleRow } from './users-table'

export const dynamic = 'force-dynamic'

export default async function UsersPage({ searchParams }: { searchParams: Promise<{ f?: string }> }) {
  const session = await auth()
  const user = session?.user
  if (!user?.id) redirect('/login')
  if (!can(user, 'P39')) redirect('/taskbox')
  const { f } = await searchParams

  const [rows, roles, active] = await Promise.all([
    db.users.findMany({
      orderBy: [{ isActive: 'desc' }, { lastName: 'asc' }],
      include: {
        roles: { select: { nameFa: true, code: true } },
        contractors: { select: { companyName: true, firstName: true, lastName: true } },
      },
    }),
    db.roles.findMany({
      orderBy: { nameFa: 'asc' },
      include: { _count: { select: { users: true, role_permissions: true } } },
    }),
    db.users.count({ where: { isActive: true } }),
  ])

  const data: UserRow[] = rows.map((u) => ({
    id: u.id,
    fullName: `${u.firstName} ${u.lastName}`.trim(),
    username: u.username,
    roleFa: u.roles?.nameFa ?? '—',
    roleCode: u.roles?.code ?? '',
    zone: u.zone ?? '',
    blocks: u.blockScope ?? [],
    phone: u.phone ?? '',
    contractor: u.contractors
      ? u.contractors.companyName || `${u.contractors.firstName ?? ''} ${u.contractors.lastName ?? ''}`.trim()
      : '',
    lastLoginAt: u.lastLoginAt ? faDateTime(u.lastLoginAt) : '',
    isActive: u.isActive,
    mustChangePassword: u.mustChangePassword,
    createdAt: faDateTime(u.createdAt),
  }))

  const roleRows: RoleRow[] = roles.map((r) => ({
    id: r.id,
    nameFa: r.nameFa,
    code: r.code,
    users: r._count.users,
    perms: r._count.role_permissions,
  }))

  return (
    <>
      <div className="page-head">
        <h1>کاربران و نقش‌ها</h1>
        <p>
          {toFa(active)} کاربر فعال از {toFa(data.length)} کاربر تعریف‌شده در {toFa(roles.length)} نقش سامانه
        </p>
      </div>

      <UsersTable rows={data} roles={roleRows} filter={f} />
    </>
  )
}
