// بررسی اینکه هیچ مقدارِ رازِ .env وارد فایل‌های stage‌شده نشده باشد. فقط PASS/FAIL چاپ می‌کند.
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'

const pairs = []
for (const f of ['.env', '.env.development']) {
  try {
    for (const line of readFileSync(f, 'utf8').split(/\r?\n/)) {
      const m = line.match(/^\s*([A-Z_][A-Z0-9_]*)\s*=\s*(.*)$/)
      if (m) pairs.push([m[1], m[2].replace(/^["']|["']$/g, '')])
    }
  } catch {}
}
let bad = 0
for (const [k, v] of pairs) {
  if (!v || v.length < 5) continue
  let hits = ''
  try {
    hits = execFileSync('git', ['grep', '--cached', '-l', '-F', v], { encoding: 'utf8' }).trim()
  } catch {
    hits = ''
  }
  if (hits) {
    bad++
    console.log(`LEAK ${k} -> ${hits.split('\n').join(', ')}`)
  } else {
    console.log(`clean ${k}`)
  }
}
const weak = pairs.filter(([, v]) => /^(123456|password|admin)$/i.test(v)).map(([k]) => k)
console.log(weak.length ? `note weak-default keys in .env: ${weak.join(', ')}` : 'note: no trivially weak .env passwords')
console.log(bad ? 'RESULT: BLOCKED' : 'RESULT: no .env values in staged files')
