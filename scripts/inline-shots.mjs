import { readFileSync, writeFileSync } from 'node:fs'

const FILE = 'reports/rebuild-stage3.html'
let html = readFileSync(FILE, 'utf8')
html = html.replace(/<img data-shot="([^"]+)">/g, (_m, name) => {
  const b64 = readFileSync(`shots/${name}.png`).toString('base64')
  return `<img src="data:image/png;base64,${b64}" loading="lazy">`
})
writeFileSync(FILE, html)
console.log('size', (html.length / 1024).toFixed(0) + 'KB', 'images left:', (html.match(/data-shot/g) || []).length)
