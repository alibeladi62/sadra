// End-to-end check of the progress board: record a phase, watch the weighted total move, clean up.
import { chromium } from 'playwright-core'
import { PrismaClient } from '@prisma/client'

const BASE = process.env.BASE || 'http://127.0.0.1:3110'
const USER = process.env.TEST_USER || 'zz-qa'
const PASS = process.env.ADMIN_PASSWORD
if (!PASS) {
  console.error('ADMIN_PASSWORD is required')
  process.exit(1)
}
const db = new PrismaClient()
const problems = []

const browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe' })
const ctx = await browser.newContext({ viewport: { width: 1500, height: 980 } })
const page = await ctx.newPage()
page.setDefaultTimeout(60000)
page.on('pageerror', (e) => problems.push('pageerror ' + e.message.slice(0, 160)))
page.on('console', (m) => {
  if (m.type() === 'error' && !m.text().includes('/_next/hmr')) problems.push('console ' + m.text().slice(0, 160))
})

await page.goto(BASE + '/login', { waitUntil: 'load' })
await page.waitForSelector('.login-card.hud')
await page.fill('.ant-input input, input#username', USER)
await page.fill('input[type="password"]', PASS)
await Promise.all([page.waitForURL(/taskbox|\/$/, { timeout: 60000 }).catch(() => {}), page.click('button[type="submit"]')])
await page.waitForTimeout(1500)

await page.goto(BASE + '/technical/progress', { waitUntil: 'load' })
await page.waitForSelector('.kpi-value')
const readKpi = async () => (await page.locator('.kpi-value').first().innerText()).trim()
const before = await readKpi()
console.log('project before:', before)

async function record(buttonIndex, value) {
  const row = page.locator('.panel .ant-table-row').first()
  await row.locator('button').nth(buttonIndex).click()
  await page.waitForSelector('.ant-modal-body')
  const bulk = page.locator('.ant-modal-body input').first()
  await bulk.fill(String(value))
  const all = page.getByRole('button', { name: 'اعمال به همهٔ طبقات' })
  if (await all.count()) await all.click()
  await page.locator('.ant-modal-footer button.ant-btn-primary').click()
  await page.waitForTimeout(2500)
  return readKpi()
}

const afterPhase = await record(3, 100)
console.log('after A1/phase-3 = 100% on every floor:', afterPhase)
const afterSkeleton = await record(0, 100)
console.log('after A1 skeleton = 100%:', afterSkeleton)
await page.screenshot({ path: `shots/${USER}-progress-board.png`, fullPage: false })

await page.goto(BASE + '/reports/progress', { waitUntil: 'load' })
await page.waitForSelector('.ant-table-row')
console.log('report row A1:', (await page.locator('.ant-table-row').first().innerText()).replace(/\s+/g, ' '))

const rows = await db.wbs_task_progress.findMany({ select: { id: true, blockCode: true, floorCode: true, leafCode: true, progress: true, updatedByName: true } })
console.log('stored entries:', rows.length, rows.slice(0, 3).map((r) => `${r.leafCode}/${r.floorCode}=${r.progress}`).join(' '))
const audit = await db.audit_logs.count({ where: { action: 'PROGRESS_SET' } })
console.log('audit PROGRESS_SET rows:', audit)

await page.screenshot({ path: `shots/${USER}-technical-progress.png`, fullPage: true })

const ids = rows.map((r) => r.id)
await db.$transaction([
  db.audit_logs.deleteMany({ where: { action: 'PROGRESS_SET', entityId: { in: ids } } }),
  db.wbs_task_progress.deleteMany({ where: { id: { in: ids } } }),
])
await page.goto(BASE + '/technical/progress', { waitUntil: 'load' })
await page.waitForSelector('.kpi-value')
console.log('project after cleanup:', await readKpi())
console.log('problems:', problems.length ? [...new Set(problems)].slice(0, 6) : 'none')
await browser.close()
await db.$disconnect()
