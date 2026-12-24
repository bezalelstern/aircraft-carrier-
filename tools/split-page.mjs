// Split a built offline page into a small HTML file, its script and data files,
// for hosts that limit the size of one file.
//   node tools/split-page.mjs Ocean/dist/Ford-Experience.html OUT_DIR
import fs from 'node:fs'
import path from 'node:path'

const [page, out] = process.argv.slice(2)
fs.mkdirSync(out, { recursive: true })
const html = fs.readFileSync(page, 'utf8'),
  from = html.lastIndexOf('<script>'),
  to = html.lastIndexOf('</script>')
const names = []
// Large base64 strings are the models, textures and sounds. A regular expression
// overflows on them, so look at each stretch between two quotes.
const code = html.slice(from + 8, to),
  parts = []
const plain = (a, b) => {
  const head = /^data:[\w/+-]+;base64,/.exec(code.slice(a, a + 60))
  for (let i = a + (head ? head[0].length : 0); i < b; i += 5000)
    if (!/^[A-Za-z0-9+/=]*$/.test(code.slice(i, Math.min(b, i + 5000)))) return false
  return true
}
let done = 0
for (let a = code.indexOf('"'); a >= 0; ) {
  const b = code.indexOf('"', a + 1)
  if (b < 0) break
  if (b - a > 400000 && plain(a + 1, b)) {
    const n = names.length
    names.push(`data-${n}.js`)
    fs.writeFileSync(path.join(out, names[n]), `(self.PAGE_DATA??=[])[${n}]=${code.slice(a, b + 1)}\n`)
    parts.push(code.slice(done, a), `self.PAGE_DATA[${n}]`)
    done = b + 1
    a = code.indexOf('"', done)
  } else a = b
}
const app = parts.join('') + code.slice(done)
fs.writeFileSync(path.join(out, 'app.js'), app)
const tags = [...names, 'app.js'].map((n) => `<script src="${n}"></script>`).join('\n')
fs.writeFileSync(path.join(out, 'index.html'), html.slice(0, from) + tags + html.slice(to + 9))
console.log(['index.html', 'app.js', ...names].map((n) => `${n} ${(fs.statSync(path.join(out, n)).size / 1e6).toFixed(2)} MB`).join('\n'))
