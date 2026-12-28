// استخراج قانون‌های اختصاصی ظاهر قدیمی از فایل CSS بازیابی‌شده از کش سرویس‌ورکر مرورگر
import { readFileSync, writeFileSync } from 'node:fs'

const SRC = 'C:/Backup-sadra-recovery-20261227/ui-recovery/probe/chrome-sw-cache/css__147y2xnxjarx1.clean.css'
const OUT = 'C:/Apps/sadra 2/src/app/recovered.css'

const css = readFileSync(SRC, 'utf8')

// تجزیهٔ سطح-بالای با شمار عمق تا @media های تودرتو خراب نشوند
function statements(text) {
  const out = []
  let depth = 0
  let start = 0
  for (let i = 0; i < text.length; i++) {
    const ch = text[i]
    if (ch === '{') depth++
    else if (ch === '}') {
      depth--
      if (depth === 0) {
        out.push(text.slice(start, i + 1).trim())
        start = i + 1
      }
    }
  }
  return out.filter(Boolean)
}

// کلاس‌های یوتیلیتی تیلویند و بازنشانی‌های preflight = ظاهر اپ نیستند
const UTIL = new Set(
  'collapse invisible visible absolute fixed relative sticky container block flex grid hidden inline inline-block inline-flex size-1 h-40 h-84 h-120 min-h-screen flex-shrink border-collapse transform resize flex-wrap rounded border mask-repeat text-wrap capitalize lowercase uppercase ordinal tabular-nums line-through overline underline shadow blur drop-shadow invert filter backdrop-filter transition ease-in ease-in-out ease-out static table table-cell'.split(
    ' '
  )
)
const APP_TOKENS =
  'glow-corner stars panel card hud btn badge field label progress tbl section-title muted dim accent shell sidebar brand nav app-header header-actions hamburger user-chip avatar who page rp- kpi op- alert heat chart col- lbl val empty-chart cmp-cell row-loss row-head notice-strip ref- fb layout- chips ico bar data-theme ::selection ::-webkit-scrollbar'.split(
    ' '
  )

function isAppBlock(sel) {
  if (!/[.[]/.test(sel)) return false
  const names = sel.split(',').map((s) => s.trim())
  const bare = names.every((s) => {
    const m = s.match(/^\.([A-Za-z0-9_-]+)$/)
    return m && UTIL.has(m[1])
  })
  if (bare) return false
  if (/^\.css-/.test(sel)) return false
  return APP_TOKENS.some((t) => sel.includes(t))
}

const kept = []
for (const st of statements(css)) {
  const brace = st.indexOf('{')
  const head = st.slice(0, brace).trim()
  const body = st.slice(brace + 1, st.lastIndexOf('}'))
  if (head.startsWith('@media') || head.startsWith('@supports')) {
    const inner = statements(body).filter((r) => isAppBlock(r.slice(0, r.indexOf('{')).trim()))
    if (inner.length) kept.push(`${head}{\n${inner.join('\n')}\n}`)
    continue
  }
  if (head.startsWith('@')) continue
  if (isAppBlock(head)) kept.push(`${head}{${body}}`)
}

const header = `/* بازگردانی‌شدهٔ عینى: stylesheet کامپایل‌شدهٔ نسخهٔ منتشرشده که از کش سرویس‌ورکر کروم بیرون کشیده شد
   (kartable.silvana-co.ir — css/147y2xnxjarx1). دست نزنید مگر با مدرک. */\n`
writeFileSync(OUT, header + kept.join('\n') + '\n', 'utf8')
console.log('rules kept:', kept.length, 'bytes:', (header + kept.join('\n')).length)
