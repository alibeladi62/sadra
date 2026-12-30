// ورود واقعی + پیاده‌روی روی همهٔ مسیرها + اسکرین‌شات از صفحه‌های کلیدی
import { chromium } from 'playwright-core'
import { mkdirSync } from 'node:fs'

const BASE = process.env.BASE || 'http://127.0.0.1:3110'
const USER = process.env.TEST_USER || 'admin'
const PASS = process.env.ADMIN_PASSWORD
if (!PASS) {
  console.error('ADMIN_PASSWORD is required — e.g. ADMIN_PASSWORD=... node scripts/walk.mjs')
  process.exit(1)
}
const SHOT = process.env.SHOT === '1'
const OUT = 'shots'
mkdirSync(OUT, { recursive: true })

const ROUTES = [
  '/',
  '/taskbox',
  '/change-password',
  '/execution/requests/permit',
  '/execution/requests/purchase',
  '/execution/requests/warehouse',
  '/execution/requests/statement',
  '/execution/requests/contractor',
  '/execution/requests/letter',
  '/execution/requests/new-work',
  '/execution/requests/work-order',
  '/execution/requests/contract-end',
  '/execution/requests/extension',
  '/execution/daily-report',
  '/technical/letters',
  '/technical/wbs',
  '/technical/progress',
  '/technical/gantt',
  '/technical/estimates/materials',
  '/technical/estimates/execution',
  '/technical/metreh/templates',
  '/technical/metreh/materials',
  '/technical/metreh/execution',
  '/technical/purchase/requests',
  '/technical/contracts/contractors',
  '/technical/contracts/statements',
  '/technical/contracts/end',
  '/supervision/permits',
  '/supervision/qc',
  '/supervision/work-orders',
  '/supervision/handover',
  '/support/warehouse-in',
  '/support/warehouse-out',
  '/support/purchase',
  '/support/labor',
  '/reports',
  '/reports/progress',
  '/reports/financial',
  '/reports/daily',
  '/reports/permits',
  '/reports/contractors',
  '/reports/warehouse',
  '/reports/bottleneck',
  '/reports/profitability',
  '/reports/forecast',
  '/reports/users',
  '/reports/audit',
  '/settings/users',
  '/archive',
  '/contractor',
  '/contractor/archive',
]

const SHOTS = [
  ['30-taskbox', '/taskbox'],
  ['31-dashboard', '/'],
  ['32-permit', '/execution/requests/permit'],
  ['33-gantt', '/technical/gantt'],
  ['34-estimates', '/technical/estimates/materials'],
  ['35-metreh', '/technical/metreh/materials'],
  ['36-warehouse-in', '/support/warehouse-in'],
  ['37-purchase-special', '/support/purchase'],
  ['38-archive', '/archive'],
  ['39-contractor', '/contractor'],
  ['40-reports', '/reports'],
  ['41-users', '/settings/users'],
  ['50-daily-report', '/execution/daily-report'],
  ['51-purchase-req', '/execution/requests/purchase'],
  ['52-warehouse-req', '/execution/requests/warehouse'],
  ['53-statement-req', '/execution/requests/statement'],
  ['54-contractor-req', '/execution/requests/contractor'],
  ['55-letter-req', '/execution/requests/letter'],
  ['56-new-work', '/execution/requests/new-work'],
  ['57-work-order', '/execution/requests/work-order'],
  ['58-contract-end-req', '/execution/requests/contract-end'],
  ['59-extension', '/execution/requests/extension'],
  ['60-letters', '/technical/letters'],
  ['61-wbs', '/technical/wbs'],
  ['79-tp-progress', '/technical/progress'],
  ['62-est-exec', '/technical/estimates/execution'],
  ['63-metreh-exec', '/technical/metreh/execution'],
  ['64-metreh-templates', '/technical/metreh/templates'],
  ['65-purchase-requests', '/technical/purchase/requests'],
  ['66-contractors', '/technical/contracts/contractors'],
  ['67-statements', '/technical/contracts/statements'],
  ['68-contract-end', '/technical/contracts/end'],
  ['69-sup-permits', '/supervision/permits'],
  ['70-qc', '/supervision/qc'],
  ['71-defects', '/supervision/work-orders'],
  ['72-handover', '/supervision/handover'],
  ['73-warehouse-out', '/support/warehouse-out'],
  ['74-labor', '/support/labor'],
  ['75-rep-progress', '/reports/progress'],
  ['76-rep-financial', '/reports/financial'],
  ['77-rep-bottleneck', '/reports/bottleneck'],
  ['78-change-pw', '/change-password'],
]

const browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe' })
const ctx = await browser.newContext({ viewport: { width: 1440, height: 950 }, serviceWorkers: 'block' })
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
await page.waitForTimeout(1200)
console.log('logged in at', page.url())

const rows = []
const SHOT_NAMES = new Set(SHOTS.map((s) => s[1]))
for (const route of ROUTES) {
  let status = 'ERR'
  let len = 0
  let redir = ''
  let marks = ''
  try {
    const res = await page.goto(BASE + route, { waitUntil: 'domcontentloaded', timeout: 60000 })
    status = res ? res.status() : 'NO-RESP'
    len = (await res.text()).length
    await page.waitForTimeout(400)
    const final = new URL(page.url()).pathname
    if (final !== route) redir = ' ->REDIR ' + final
    marks = await page.evaluate(() => {
      const n = (s) => document.querySelectorAll(s).length
      return `h1=${n('.page-head h1')} table=${n('.ant-table')} panel=${n('.panel')} rp=${n('.rp-panel')} kpi=${n('.kpi')} alert=${n('.alert-item')} form=${n('.ant-form-item')} empty=${n('.ant-empty')}`
    })
  } catch (e) {
    status = 'ABORT:' + String(e.message).split('\n')[0].slice(0, 40)
  }
  rows.push([route, status, len, redir])
  if (status !== 200) console.log('BAD', status, route + redir)
  else if (redir) console.log('RED', route + redir, marks)
  else if (len < 3000) console.log('THIN', route, len)
  else if (SHOT_NAMES.has(route)) console.log('OK ', route, marks)
}

if (SHOT) {
  for (const [name, route] of SHOTS) {
    try {
      await page.goto(BASE + route, { waitUntil: 'load', timeout: 60000 })
      await page.waitForTimeout(700)
      await page.screenshot({ path: `${OUT}/${USER}-${name}.png`, fullPage: true })
    } catch (e) {
      console.log('shot failed', name, String(e.message).split('\n')[0].slice(0, 60))
    }
  }
  const mob = await ctx.newPage()
  mob.setViewportSize({ width: 390, height: 844 })
  await mob.goto(BASE + '/taskbox', { waitUntil: 'load' })
  await mob.waitForTimeout(700)
  await mob.screenshot({ path: `${OUT}/${USER}-42-mobile-taskbox.png` })
  await mob.click('.hamburger').catch(() => {})
  await mob.waitForTimeout(600)
  await mob.screenshot({ path: `${OUT}/${USER}-43-mobile-nav.png` })
}

const ok = rows.filter((r) => r[1] === 200).length
console.log(`\nroutes 200: ${ok}/${rows.length}`)
console.log('problems:', problems.length ? [...new Set(problems)].slice(0, 10) : 'none')
await browser.close()
