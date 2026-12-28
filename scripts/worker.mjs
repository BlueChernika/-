import { readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
const files = readdirSync('dist', { recursive: true, withFileTypes: true })
  .filter((e) => e.isFile())
  .map(
    (e) =>
      e.parentPath.replace(/^dist\/?/, '') +
      (e.parentPath === 'dist' ? '' : '/') +
      e.name,
  )
  .sort()
const worker = readFileSync('scripts/sw.template.js', 'utf8')
const hash = createHash('sha256').update(worker)
for (const f of files) hash.update(f).update(readFileSync('dist/' + f))
writeFileSync(
  'dist/sw.js',
  worker
    .replace('VERSION', hash.digest('hex').slice(0, 14))
    .replace('FILES', JSON.stringify(files)),
)
