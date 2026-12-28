// کاربر موقت بازرسی: نقش QA_ALL با هر ۴۰ مجوز — برای اسکرین‌شات از صفحه‌هایی که هیچ کاربر واقعی به آن‌ها دسترسی ندارد.
// با scripts/remove-qa-user.mjs کاملاً پاک می‌شود.
import { PrismaClient } from '@prisma/client'
import bcrypt from 'bcryptjs'

const d = new PrismaClient()
const ROLE_ID = 'role-qa-walk'
const USER_ID = 'u-qa-walk'
const PW = process.env.ADMIN_PASSWORD
if (!PW) {
  console.error('ADMIN_PASSWORD is required — the temporary QA user gets that password')
  process.exit(1)
}
const base = await d.$queryRaw`SELECT (SELECT count(*) FROM users) AS users, (SELECT count(*) FROM roles) AS roles, (SELECT count(*) FROM role_permissions) AS rp, (SELECT count(*) FROM audit_logs) AS audit`
console.log('baseline totals:', base)
try {
  const perms = await d.permissions.findMany({ select: { id: true, code: true } })
  await d.roles.upsert({
    where: { id: ROLE_ID },
    create: { id: ROLE_ID, code: 'QA_ALL', nameFa: 'بازرسی سامانه (موقت)', isSystem: false, updatedAt: new Date() },
    update: { updatedAt: new Date() },
  })
  await d.role_permissions.createMany({ data: perms.map((p) => ({ roleId: ROLE_ID, permissionId: p.id })), skipDuplicates: true })
  await d.users.upsert({
    where: { id: USER_ID },
    create: {
      id: USER_ID,
      username: 'zz-qa',
      password: await bcrypt.hash(PW, 10),
      firstName: 'بازرسی',
      lastName: 'موقت',
      roleId: ROLE_ID,
      isActive: true,
      updatedAt: new Date(),
    },
    update: { password: await bcrypt.hash(PW, 10), isActive: true },
  })
  console.log('created', ROLE_ID, USER_ID, 'perms:', perms.length)
} catch (e) {
  console.log('ERR', String(e.message).slice(0, 300))
}
await d.$disconnect()
