// 在项目根目录运行 node scripts/standalone.mjs。直接使用 Vite 的生产构建结果。
import { mkdir, writeFile } from 'node:fs/promises'
import { posix } from 'node:path'
import { build } from 'vite'

const { output } = await build({ build: { write: false } })
const files = new Map(
  output.map((part) => [part.fileName, Buffer.from(part.type === 'chunk' ? part.code : part.source)]),
)
const used = new Set()
const types = { '.svg': 'image/svg+xml', '.woff': 'font/woff', '.woff2': 'font/woff2' }

function get(name) {
  const key = posix.normalize(name)
  if (!files.has(key)) throw new Error('找不到构建资源 ' + name)
  used.add(key)
  return files.get(key)
}

function dataURL(name) {
  const type = types[posix.extname(name)]
  if (!type) throw new Error('暂不支持内嵌此类资源 ' + name)
  return 'data:' + type + ';base64,' + get(name).toString('base64')
}

// 只处理当前 vite.config.js 生成的单脚本和单样式表，构建结构变化时明确报错。
let html = get('index.html').toString('utf8')
let script
html = html.replace(/<script defer src="([^"]+)"><\/script>/, (_, name) => {
  script = get(name).toString('utf8')
  return ''
})
if (!script || /<\/script|<!--/i.test(script) || !html.includes('</body>')) {
  throw new Error('无法内嵌主脚本，请检查生产构建的 HTML 结构')
}
html = html.replace(/<link rel="icon"[^>]* href="([^"]+)"[^>]*>/, (tag, name) =>
  tag.replace(name, dataURL(name)),
)
html = html.replace(/<link rel="stylesheet" href="([^"]+)"[^>]*>/, (_, name) => {
  const css = get(name)
    .toString('utf8')
    .replace(/url\((["']?)([^)'"]+)\1\)/g, (raw, quote, file) => {
      if (file.startsWith('data:') || file.startsWith('#')) return raw
      return 'url("' + dataURL(posix.join(posix.dirname(name), file)) + '")'
    })
  if (/<\/style/i.test(css)) throw new Error('无法内嵌样式表')
  return '<style>\n' + css + '\n</style>'
})

// 许可作为非执行文本保留。把脚本放在正文末尾，确保页面元素已创建。
const licenses = [...files.keys()]
  .filter((name) => name.startsWith('licenses/'))
  .sort()
  .map((name) => {
    const text = get(name).toString('utf8')
    if (/<\/script/i.test(text)) throw new Error('无法内嵌许可文件 ' + name)
    return (
      '<script type="text/plain" data-license="' +
      posix.basename(name, '.txt') +
      '">\n' +
      text +
      '\n</script>'
    )
  })
const missing = [...files.keys()].filter((name) => !used.has(name))
if (missing.length) throw new Error('还有未打包的资源 ' + missing.join(', '))
if (!licenses.length) throw new Error('构建中缺少第三方许可')
html = html.replace(
  '</body>',
  () => licenses.join('\n') + '\n<script>\n' + script + '\n</script>\n  </body>',
)

await mkdir('release', { recursive: true })
await writeFile('release/LAST-TIGER.html', html, 'utf8')
console.log('已生成 release/LAST-TIGER.html')
