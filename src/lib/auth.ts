import NextAuth from 'next-auth'
import Credentials from 'next-auth/providers/credentials'
import { redirect } from 'next/navigation'
import bcrypt from 'bcryptjs'
import { db } from '@/lib/prisma'

export type SessionUser = {
  id: string
  username: string
  name: string
  firstName: string
  lastName: string
  roleCode: string
  roleNameFa: string
  permissions: string[]
  blockScope: string[]
  zone: string | null
  discipline: string | null
  contractorId: string | null
  mustChangePassword: boolean
}

declare module 'next-auth' {
  interface Session {
    user: SessionUser
  }
  interface User {
    id: string
  }
}

async function loadPermissions(roleId: string): Promise<string[]> {
  const rows = await db.role_permissions.findMany({
    where: { roleId },
    select: { permissions: { select: { code: true } } },
  })
  return rows.map((r) => r.permissions.code)
}

export const { handlers, auth, signIn, signOut } = NextAuth({
  trustHost: true,
  session: { strategy: 'jwt', maxAge: 60 * 60 * 24 * 14 },
  pages: { signIn: '/login' },
  providers: [
    Credentials({
      credentials: { username: { label: 'نام کاربری', type: 'text' }, password: { label: 'رمز عبور', type: 'password' } },
      async authorize(raw) {
        const username = String(raw.username ?? '').trim().toLowerCase()
        const password = String(raw.password ?? '')
        if (!username || !password) return null

        const user = await db.users.findUnique({
          where: { username },
          include: { roles: true },
        })
        if (!user || !user.isActive) return null
        if (!(await bcrypt.compare(password, user.password))) return null

        const permissions = await loadPermissions(user.roleId)
        await db.$transaction([
          db.users.update({ where: { id: user.id }, data: { lastLoginAt: new Date() } }),
          db.audit_logs.create({
            data: {
              id: `audit-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`,
              userId: user.id,
              action: 'LOGIN',
              entityType: 'User',
              entityId: user.id,
              newData: { username: user.username, role: user.roles.code },
            },
          }),
        ])

        return {
          id: user.id,
          name: `${user.firstName} ${user.lastName}`,
          email: user.email ?? undefined,
        }
      },
    }),
  ],
  callbacks: {
    async jwt({ token }) {
      if (token.sub && !token.profile) {
        const user = await db.users.findUnique({
          where: { id: token.sub },
          include: { roles: true },
        })
        if (!user || !user.isActive) {
          token.profile = null
          return token
        }
        token.profile = {
          id: user.id,
          username: user.username,
          name: `${user.firstName} ${user.lastName}`,
          firstName: user.firstName,
          lastName: user.lastName,
          roleCode: user.roles.code,
          roleNameFa: user.roles.nameFa,
          permissions: await loadPermissions(user.roleId),
          blockScope: user.blockScope,
          zone: user.zone,
          discipline: user.discipline,
          contractorId: user.contractorId,
          mustChangePassword: user.mustChangePassword,
        } satisfies SessionUser
      }
      return token
    },
    session({ session, token }) {
      const profile = token.profile as SessionUser | undefined
      if (profile) session.user = Object.assign(session.user ?? {}, profile)
      return session
    },
  },
})

/** کاربرِ جاری، یا پرتابِ خطا برای صفحه‌های داخلی (لاگین الزامی است) */
export async function requireUser(): Promise<SessionUser> {
  const session = await auth()
  const user = session?.user as SessionUser | undefined
  if (!user?.id) redirect('/login')
  return user
}

export function can(user: SessionUser, ...codes: string[]) {
  return codes.some((c) => user.permissions.includes(c))
}
