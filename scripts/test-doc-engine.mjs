// فاز ۱ — پذیرشِ موتور مشترک مدارک: ثبتِ نامه از فرم، کارت‌های موازی، تاییدِ کارشناس و مدیر، چرخش مدارک، بایگانی.
// بررسی می‌کند letters.events، taskbox، task_actions و audit_logs پر شده‌اند و در پایان ردیف‌های آزمون را پاک می‌کند.
import { chromium } from 'playwright-core'
import { PrismaClient } from '@prisma/client'
import bcrypt from 'bcryptjs'
import { readFileSync } from 'node:fs'

for (const line of readFileSync('.env', 'utf8').split(/\r?\n/)) {
  const m = line.match(/^([A-Z0-9_]+)=(.*)$/)
  if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^"|"$/g, '')
}

const BASE = process.env.BASE || 'http://127.0.0.1:3110'
const USER = process.env.TEST_USER || 'zz-qa'
const EXPERT = 'zz-qa-exp'
const PASS = process.env.ADMIN_PASSWORD
if (!PASS) {
  console.error('ADMIN_PASSWORD is required')
  process.exit(1)
}
const db = new PrismaClient()
const problems = []
const check = (name, ok, detail = '') => {
  console.log(`${ok ? 'OK ' : '!! '} ${name}${detail ? ` — ${detail}` : ''}`)
  if (!ok) problems.push(name)
}

const browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe' })
const context = await browser.newContext({ viewport: { width: 1500, height: 1000 } })
const page = await context.newPage()
page.setDefaultTimeout(60000)
const consoleErrors = []
for (const p of [page]) {
  p.on('pageerror', (e) => consoleErrors.push(`pageerror ${e.message.slice(0, 160)}`))
  p.on('console', (m) => {
    if (m.type() === 'error' && !m.text().includes('/_next/hmr')) consoleErrors.push(`console ${m.text().slice(0, 160)}`)
  })
}

const letters = []
let expertUserId = null

async function cleanup() {
  for (const id of letters) {
    const cards = await db.taskbox.findMany({ where: { entityId: id }, select: { id: true } })
    const ids = cards.map((c) => c.id)
    if (ids.length) {
      await db.task_actions.deleteMany({ where: { taskId: { in: ids } } })
      await db.taskbox.deleteMany({ where: { id: { in: ids } } })
    }
    await db.attachments.deleteMany({ where: { letterId: id } })
    await db.letter_reads.deleteMany({ where: { letterId: id } })
    await db.audit_logs.deleteMany({ where: { entityId: id } })
    await db.letters.deleteMany({ where: { id } })
    const left = (await db.letters.count({ where: { id } })) + (await db.taskbox.count({ where: { entityId: id } })) + (await db.audit_logs.count({ where: { entityId: id } }))
    check(`cleanup leaves nothing for ${id}`, left === 0, `${left} rows left`)
  }
  if (expertUserId) {
    const cards = await db.taskbox.findMany({ where: { OR: [{ toUserId: expertUserId }, { ownerIds: { has: expertUserId } }] }, select: { id: true } })
    if (cards.length) {
      await db.task_actions.deleteMany({ where: { taskId: { in: cards.map((c) => c.id) } } })
      await db.taskbox.deleteMany({ where: { id: { in: cards.map((c) => c.id) } } })
    }
    await db.audit_logs.deleteMany({ where: { userId: expertUserId } })
    await db.users.deleteMany({ where: { id: expertUserId } })
    check('temp expert removed', (await db.users.count({ where: { id: expertUserId } })) === 0)
  }
}

async function signIn(target, username) {
  await target.goto(`${BASE}/login`, { waitUntil: 'load' })
  await target.waitForSelector('.login-card.hud')
  await target.fill('.ant-input input, input#username', username)
  await target.fill('input[type="password"]', PASS)
  await Promise.all([target.waitForURL(/taskbox|\//, { timeout: 60000 }).catch(() => {}), target.click('button[type="submit"]')])
  await target.waitForTimeout(1200)
}

// برچسبِ فیلدهای لازم با ستاره تمام می‌شود، پس تطبیقِ پیشوندی
const field = (label) => page.locator(`.panel.panel-pad div:has(> .label:text-matches("^${label}"))`)
async function pickOption(label, text) {
  await field(label).locator('.ant-select-content').first().click()
  const dd = page.locator('.ant-select-dropdown:not(.ant-select-dropdown-hidden)').last()
  await dd.waitFor({ state: 'visible' })
  await dd.locator('.ant-select-item-option' + (text ? ':has-text(' + JSON.stringify(text) + ')' : '')).first().click()
  await page.waitForTimeout(400)
}
async function createLetter(subject) {
  await page.goto(`${BASE}/execution/requests/letter`, { waitUntil: 'load' })
  await page.waitForSelector('.panel.panel-pad')
  await field('موضوع').locator('input').first().fill(subject)
  await field('متن نامه').locator('textarea').first().fill('متنِ آزمونِ فاز ۱ — جریانِ نامه از ثبت تا بایگانی.')
  await pickOption('طرف حساب')
  await pickOption('بلوک')
  await pickOption('نوع محتوا', 'اصلی')
  await page.getByRole('button', { name: 'ثبت نامه و ارسال به کارتابل فنی', exact: true }).click()
  await page.waitForURL(/\/docs\/letter-out\//, { timeout: 60000 })
  const id = decodeURIComponent(page.url().split('/').pop())
  letters.push(id)
  await page.waitForTimeout(1500)
  return id
}
async function approve(on, buttonText, values = {}) {
  await on.getByRole('button', { name: buttonText, exact: true }).click()
  await on.waitForSelector('.ant-modal-body')
  for (const [label, value] of Object.entries(values)) {
    const wrap = on.locator(`.ant-modal-body div:has(> .label:text-is("${label}"))`)
    const box = wrap.locator('textarea')
    if ((await box.count()) > 0) await box.first().fill(value)
    else await wrap.locator('input').first().fill(value)
  }
  await on.locator('.ant-modal-footer .ant-btn-primary').click()
  await on.waitForTimeout(2500)
}

async function walk() {
  await signIn(page, USER)
  const mark = `آزمون موتور مدارک ${Date.now().toString(36)}`

  // ── الف) مسیرِ مجوز: ثبت تا بایگانی با کاربرِ دارایِ همهٔ مجوزها
  const id = await createLetter(mark)
  console.log('letter id:', id)

  const created = await db.letters.findUnique({ where: { id } })
  check('letter created with LTR code', !!created && /^LTR-/.test(created.code), created?.code)
  check('entry stage REVIEW', created?.stage === 'REVIEW', created?.stage)
  check('events stamped on create', Array.isArray(created?.events) && created.events.length === 1, String(created?.events?.length))
  check('entry event rendered from template', String(created?.events?.[0]?.text ?? '').includes('تهیه نامه ایجادی'), String(created?.events?.[0]?.text ?? '').slice(0, 90))
  check('event uses slashed jalali date', /^\d{4}\/\d{2}\/\d{2}$/.test(String(created?.events?.[0]?.at ?? '')), String(created?.events?.[0]?.at))
  check('author frozen server-side', created?.createdByName === 'بازرسی موقت', created?.createdByName)
  const cards1 = await db.taskbox.findMany({ where: { domain: 'LETTER', entityId: id } })
  check('parallel review cards opened', cards1.length === 2 && cards1.every((c) => c.status === 'PENDING'), cards1.map((c) => c.stage).join(','))
  check('dedupeKey shape', cards1.every((c) => c.dedupeKey === `letter:${id}:${c.stage}:1`), cards1[0]?.dedupeKey)
  check('cards addressed to real role owners', cards1.every((c) => c.ownerIds.length > 0 && c.ownerRole), cards1.map((c) => `${c.ownerRole}:${c.ownerIds.join('/')}`).join(' '))
  check('DOC_CREATE audited', (await db.audit_logs.count({ where: { entityId: id, action: 'DOC_CREATE' } })) === 1)

  await approve(page, 'تایید — در انتظار کارشناس فنی', { توضیح: 'بررسی شد، تایید کارشناس.' })
  const afterExpert = await db.letters.findUnique({ where: { id } })
  check('expert decision JSON written', afterExpert?.expertDecision?.state === 'APPROVED', JSON.stringify(afterExpert?.expertDecision ?? {}).slice(0, 120))
  check('letter stays in REVIEW while manager is open', afterExpert?.stage === 'REVIEW', afterExpert?.stage)
  const cards2 = await db.taskbox.findMany({ where: { domain: 'LETTER', entityId: id } })
  check(
    'expert card closed, manager still open',
    cards2.filter((c) => c.status === 'APPROVED').length === 1 && cards2.filter((c) => c.status === 'PENDING').length === 1,
    cards2.map((c) => `${c.stage}:${c.status}`).join(' '),
  )
  check('task_actions recorded', (await db.task_actions.count({ where: { taskId: { in: cards2.map((c) => c.id) }, type: 'APPROVE' } })) === 1)

  await approve(page, 'تایید — در انتظار مدیر فنی اجرایی')
  const afterManager = await db.letters.findUnique({ where: { id } })
  check('manager decision JSON written', afterManager?.managerDecision?.state === 'APPROVED')
  check('moved to CIRCULATION', afterManager?.stage === 'CIRCULATION', afterManager?.stage)
  const cards3 = await db.taskbox.findMany({ where: { domain: 'LETTER', entityId: id } })
  check('circulation card opened to owners', cards3.some((c) => c.stage === 'letter:circulation' && c.status === 'PENDING'), cards3.map((c) => `${c.stage}:${c.status}`).join(' '))

  await approve(page, 'تایید — در کارتابل چرخش مدارک', { 'شماره ارجاع': 'آزمون/1405/999', 'تاریخ ارسال فیزیکی': '1405-07-04', 'توضیح ارسال': 'دست‌باز به بایگانی' })
  const final = await db.letters.findUnique({ where: { id } })
  check('archived', final?.stage === 'ARCHIVED', final?.stage)
  check('extra fields written to columns', final?.refNo === 'آزمون/1405/999' && final?.sentAt === '1405-07-04', `${final?.refNo} / ${final?.sentAt}`)
  check('event text substituted from fields', String(final?.events?.at(-1)?.text ?? '').includes('آزمون/1405/999'), String(final?.events?.at(-1)?.text ?? '').slice(0, 140))
  check('circulatedBy stores a name', final?.circulatedBy === 'بازرسی موقت', final?.circulatedBy)
  check('event timeline length', Array.isArray(final?.events) && final.events.length === 4, String(final?.events?.length))
  const cards4 = await db.taskbox.findMany({ where: { domain: 'LETTER', entityId: id } })
  check(
    'notify card to creator after archive',
    cards4.some((c) => c.stage === 'letter:archived' && c.requiresAction === false),
    cards4.map((c) => `${c.stage}:${c.status}:${c.requiresAction}`).join(' '),
  )
  check('three transition audits', (await db.audit_logs.count({ where: { entityId: id, action: 'DOC_TRANSITION' } })) === 3)
  const lastAudit = await db.audit_logs.findFirst({ where: { entityId: id, action: 'DOC_TRANSITION', newData: { path: ['stage'], equals: 'ARCHIVED' } }, select: { oldData: true } })
  check('audit carries old stage', JSON.stringify(lastAudit?.oldData ?? '').includes('CIRCULATION'), JSON.stringify(lastAudit?.oldData ?? {}))

  await page.reload({ waitUntil: 'load' })
  const rows = await page.locator('.panel:has(.section-title:text-is("خطِ زمان")) .ref-row').count()
  check('record page renders timeline', rows >= 4, `${rows} rows`)
  check('no open action on archived doc', (await page.getByText('اقدامِ بازِ دیگری ندارد').count()) === 1)

  // ── ب) مسیرِ مالکیت: کاربرِ نقش TECH_EXPERT فقط کارتِ خودش را می‌بندد (فقط P6، بدون P29/P1)
  const role = await db.roles.findUnique({ where: { code: 'TECH_EXPERT' }, select: { id: true } })
  const expert = await db.users.create({
    data: {
      id: 'u-qa-expert',
      username: EXPERT,
      password: await bcrypt.hash(PASS, 10),
      firstName: 'کارشناس',
      lastName: 'آزمون',
      roleId: role.id,
      isActive: true,
      mustChangePassword: false,
      blockScope: [],
      updatedAt: new Date(),
    },
    select: { id: true },
  })
  expertUserId = expert.id

  const id2 = await createLetter(`آزمونِ کارتِ کارشناس ${Date.now().toString(36)}`)
  const fanout = await db.taskbox.findMany({ where: { domain: 'LETTER', entityId: id2, stage: 'letter:review:expert' } })
  check('every role member gets their own card row', fanout.length === 2 && new Set(fanout.map((c) => c.toUserId)).size === 2, fanout.map((c) => c.toUserId).join(','))

  const expertCtx = await browser.newContext({ viewport: { width: 1500, height: 1000 } })
  const expertPage = await expertCtx.newPage()
  expertPage.setDefaultTimeout(60000)
  expertPage.on('pageerror', (e) => consoleErrors.push(`pageerror ${e.message.slice(0, 160)}`))
  await signIn(expertPage, EXPERT)
  await expertPage.goto(`${BASE}/docs/letter-out/${id2}`, { waitUntil: 'load' })
  await expertPage.waitForSelector('.panel.panel-pad')
  const actionRows = expertPage.locator('.panel:has(.section-title:text-is("اقدام روی همین مدرک")) .ref-row')
  check('expert sees only their own action', (await actionRows.count()) === 1, await actionRows.first().locator('.ref-title').innerText().catch(() => '-'))
  await approve(expertPage, 'تایید — در انتظار کارشناس فنی', { توضیح: 'تایید از کارتِ خودِ کارشناس.' })
  const afterOwner = await db.letters.findUnique({ where: { id: id2 } })
  const cards5 = await db.taskbox.findMany({ where: { domain: 'LETTER', entityId: id2 } })
  check('owner action accepted without create perm', afterOwner?.expertDecision?.state === 'APPROVED', afterOwner?.stage)
  check('owner-scoped close leaves the sibling expert card open', cards5.filter((c) => c.stage === 'letter:review:expert' && c.status === 'APPROVED').map((c) => c.closedBy).join(',') === expert.id && cards5.filter((c) => c.stage === 'letter:review:expert' && c.status === 'PENDING').length === 1, cards5.map((c) => `${c.stage}:${c.toUserId}:${c.status}`).join(' '))
  check('letter still in REVIEW for the other recipients', afterOwner?.stage === 'REVIEW', afterOwner?.stage)
  check('manager card untouched', cards5.some((c) => c.stage === 'letter:review:manager' && c.status === 'PENDING'))
  check('action attributed to the owner', (await db.task_actions.count({ where: { taskId: { in: cards5.map((c) => c.id) }, userId: expert.id } })) === 1)
  await expertPage.close()

  check('no browser errors', consoleErrors.length === 0, consoleErrors.slice(0, 3).join(' | '))
}

try {
  await walk()
} catch (e) {
  problems.push('exception')
  console.log('EXCEPTION:', String(e.message).slice(0, 400))
}

await cleanup()
await browser.close()
await db.$disconnect()
console.log(problems.length ? `\nFAILED: ${problems.length} — ${problems.join(', ')}` : '\nPASS: phase-1 acceptance walk completed')
process.exit(problems.length ? 1 : 0)
