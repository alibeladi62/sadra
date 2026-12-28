// اسکرین‌شاتِ صفحه‌های بازسازی‌شده با کرومِ سیستم (بدون دانلود مرورگر)
import { chromium } from 'playwright-core'
import { mkdirSync } from 'node:fs'

const BASE = process.env.BASE || 'http://127.0.0.1:3110'
const OUT = 'shots'
mkdirSync(OUT, { recursive: true })

const browser = await chromium.launch({
  executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe',
})
const ctx = await browser.newContext({ viewport: { width: 1360, height: 900 }, deviceScaleFactor: 1 })
const page = await ctx.newPage()

const errors = []
page.on('pageerror', (e) => errors.push('pageerror: ' + e.message))
page.on('console', (m) => m.type() === 'error' && errors.push('console: ' + m.text().slice(0, 160)))

await page.goto(BASE + '/login', { waitUntil: 'networkidle' })
await page.screenshot({ path: `${OUT}/01-login.png` })

await page.fill('#username', process.env.TEST_USER || 'admin')
await page.fill('#password', process.env.ADMIN_PASSWORD || '')
await Promise.all([
  page.waitForURL(/\/(taskbox|)$/, { timeout: 20000 }).catch(() => {}),
  page.click('button[type="submit"]'),
])
await page.waitForLoadState('networkidle')
console.log('after login url =', page.url())
await page.screenshot({ path: `${OUT}/02-taskbox.png` })

for (const [name, path] of [
  ['03-dashboard', '/'],
  ['04-letters', '/technical/letters'],
  ['05-audit', '/reports/audit'],
  ['07-users', '/settings/users'],
  ['08-reports', '/reports'],
  ['09-wbs', '/technical/wbs'],
  ['10-templates', '/technical/metreh/templates'],
  ['11-permits', '/supervision/permits'],
  ['12-change-password', '/change-password'],
]) {
  await page.goto(BASE + path, { waitUntil: 'networkidle' })
  await page.screenshot({ path: `${OUT}/${name}.png`, fullPage: ['05-audit', '07-users', '09-wbs', '10-templates'].includes(name) })
}

// موبایل
const mob = await ctx.newPage()
await mob.setViewportSize({ width: 390, height: 844 })
await mob.goto(BASE + '/taskbox', { waitUntil: 'networkidle' })
await mob.screenshot({ path: `${OUT}/06-mobile-taskbox.png` })

console.log('errors:', errors.length ? errors.slice(0, 6) : 'none')
console.log('shots written to', OUT)
await browser.close()
