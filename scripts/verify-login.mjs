// دودستِ ورود: جریان واقعی NextAuth را روی سرور محلی می‌زند و صفحه‌ها را با کوکی جلسه می‌خواند
const BASE = process.env.BASE || 'http://127.0.0.1:3110'
const username = process.argv[2] || 'admin'
const password = process.argv[3] || process.env.ADMIN_PASSWORD
if (!password) {
  console.error('password is required: node scripts/verify-login.mjs <user> <password>  (or ADMIN_PASSWORD env)')
  process.exit(1)
}
const paths = (process.argv[4] || '/,/taskbox,/technical/letters,/reports/audit,/healthz,/nope').split(',')

const jar = new Map()
const cookieHeader = () => [...jar].map(([k, v]) => `${k}=${v}`).join('; ')

function absorb(res) {
  for (const raw of res.headers.getSetCookie?.() ?? []) {
    const [pair] = raw.split(';')
    const i = pair.indexOf('=')
    if (i > 0) jar.set(pair.slice(0, i).trim(), pair.slice(i + 1).trim())
  }
}

async function main() {
  const csrfRes = await fetch(`${BASE}/api/auth/csrf`)
  absorb(csrfRes)
  const { csrfToken } = await csrfRes.json()

  const body = new URLSearchParams({ csrfToken, username, password, json: 'true' })
  const cb = await fetch(`${BASE}/api/auth/callback/credentials`, {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded', cookie: cookieHeader() },
    body,
    redirect: 'manual',
  })
  absorb(cb)
  console.log(`1) callback ${cb.status} -> ${cb.headers.get('location') ?? '-'}`)

  const s = await fetch(`${BASE}/api/auth/session`, { headers: { cookie: cookieHeader() } })
  console.log(`2) session ${s.status} ${JSON.stringify(await s.json())}`)

  for (const p of paths) {
    const r = await fetch(BASE + p, { headers: { cookie: cookieHeader() }, redirect: 'manual' })
    const len = (await r.text()).length
    console.log(`3) ${p.padEnd(22)} ${r.status} ${String(len).padStart(7)}B -> ${r.headers.get('location') ?? '-'}`)
  }
}

main().catch((e) => {
  console.error('FAILED', e)
  process.exit(1)
})
