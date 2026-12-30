// چرخهٔ کامل: درصد از گزارش روزانه → اصلاحِ دستی → بازگشت به گزارش
import { chromium } from 'playwright-core'
import { mkdirSync } from 'node:fs'
import { PrismaClient } from '@prisma/client'

const BASE = process.env.BASE || 'http://127.0.0.1:3110'
const USER = process.env.TEST_USER || 'zz-qa'
const PASS = process.env.ADMIN_PASSWORD
if (!PASS) {
  console.error('ADMIN_PASSWORD is required')
  process.exit(1)
}
mkdirSync('shots', { recursive: true })
const db = new PrismaClient()

const browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe' })
const ctx = await browser.newContext({ viewport: { width: 1500, height: 1000 }, serviceWorkers: 'block' })
const page = await ctx.newPage()
page.setDefaultTimeout(90000)
const problems = []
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
await page.waitForSelector('.panel .ant-table-row')
const cellText = async (row, col) => (await page.locator(`.panel .ant-table-row >> nth=${row} >> button >> nth=${col}`).innerText()).replace(/\s+/g, ' ')

// ستون‌های دکمه‌دار: ۰=اسکلت، ۱=آماده‌سازی، ۲=دیوارچینی (همان که کارتِ A-1 پوشش می‌دهد)
const CELL = 2
console.log('A1 · دیوارچینی (از گزارش):', await cellText(0, CELL))
console.log('tooltip:', await page.locator(`.panel .ant-table-row >> nth=0 >> button >> nth=${CELL}`).getAttribute('title'))

// باز کردن مودال و دیدنِ منبعِ هر طبقه
await page.locator(`.panel .ant-table-row >> nth=0 >> button >> nth=${CELL}`).click()
await page.waitForSelector('.ant-modal-body')
await page.waitForTimeout(400)
console.log('modal inputs:', await page.locator('.ant-modal-body .ant-input-number').count())
console.log('origin lines:', (await page.locator('.ant-modal-body .muted').allInnerTexts()).filter((t) => t.includes('کارت')).join(' | '))
await page.screenshot({ path: 'shots/zz-qa-80-daily-modal.png' })

// فقط یک طبقه را دستی می‌کنیم؛ بقیه باید به گزارش وصل بمانند
const floor8 = page.locator('.ant-modal-body .ant-input-number input').nth(11)
console.log('طبقهٔ هدف:', await page.locator('.ant-modal-body .ant-input-number').nth(11).locator('xpath=preceding-sibling::*[1]').innerText().catch(() => '—'))
await floor8.fill('55')
await page.click('.ant-modal-footer .ant-btn-primary')
await page.waitForTimeout(2500)
console.log('A1 · دیوارچینی (پس از اصلاحِ دستی):', await cellText(0, CELL))
const manual = await db.wbs_task_progress.findMany({ where: { source: 'manual' }, select: { id: true, blockCode: true, floorCode: true, leafCode: true, progress: true } })
console.log('manual rows in db:', JSON.stringify(manual))

// بازگشت به عددِ گزارش
await page.locator(`.panel .ant-table-row >> nth=0 >> button >> nth=${CELL}`).click()
await page.waitForSelector('.ant-modal-body')
await page.getByRole('button', { name: /بازگشت به عددِ گزارش روزانه/ }).click()
await page.waitForTimeout(2500)
console.log('A1 · دیوارچینی (پس از بازگشت):', await cellText(0, CELL))
const left = await db.wbs_task_progress.count({ where: { source: 'manual' } })
console.log('manual rows left:', left)
await page.screenshot({ path: 'shots/zz-qa-81-back-to-daily.png' })

// پاک‌سازیِ کامل ردِ آزمون
const audit = await db.audit_logs.deleteMany({ where: { action: { in: ['PROGRESS_SET', 'PROGRESS_CLEAR'] }, userId: 'u-qa-walk' } })
const cleared = await db.wbs_task_progress.deleteMany({ where: { updatedById: 'u-qa-walk' } })
console.log('cleanup:', { audit: audit.count, progress: cleared.count })
const kpi = await page.locator('.kpi-value').first().innerText()
console.log('project kpi after cleanup:', kpi.replace(/\s+/g, ' '))
await page.reload({ waitUntil: 'load' })
await page.waitForTimeout(1200)
console.log('A1 · دیوارچینی (پاک‌شده):', await cellText(0, CELL))
console.log('problems:', problems.length ? [...new Set(problems)].slice(0, 6) : 'none')
await browser.close()
await db.$disconnect()
