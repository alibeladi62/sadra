// پاک‌سازی کامل کاربر و نقش موقت بازرسی (فقط همین دو ردیف و ردیف‌های وابستهٔ خودشان)
import { PrismaClient } from '@prisma/client'
const d = new PrismaClient()
const ROLE_ID = 'role-qa-walk'
const USER_ID = 'u-qa-walk'
const audit = await d.audit_logs.deleteMany({ where: { userId: USER_ID } })
const tasksFrom = await d.taskbox.deleteMany({ where: { fromUserId: USER_ID } })
const tasksTo = await d.taskbox.deleteMany({ where: { toUserId: USER_ID } })
const rp = await d.role_permissions.deleteMany({ where: { roleId: ROLE_ID } })
const u = await d.users.deleteMany({ where: { id: USER_ID } })
const r = await d.roles.deleteMany({ where: { id: ROLE_ID } })
console.log({ audit: audit.count, tasksFrom: tasksFrom.count, tasksTo: tasksTo.count, role_permissions: rp.count, users: u.count, roles: r.count })
const left = await d.$queryRaw`SELECT (SELECT count(*) FROM users) AS users, (SELECT count(*) FROM roles) AS roles, (SELECT count(*) FROM role_permissions) AS rp, (SELECT count(*) FROM audit_logs) AS audit`
console.log('remaining totals:', left)
await d.$disconnect()
