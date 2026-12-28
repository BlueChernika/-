// Run from a tested build. Publish only the offline shell into the Pages root.
import {
  cpSync,
  existsSync,
  readdirSync,
  unlinkSync,
  writeFileSync,
} from 'node:fs'
if (!existsSync('dist/sw.js')) throw Error('Run npm run build first')
if (existsSync('assets'))
  for (const name of readdirSync('assets')) {
    if (/^index-[\w-]+\.(js|css)$/.test(name)) unlinkSync('assets/' + name)
  }
cpSync('dist', '.', { recursive: true })
writeFileSync('.nojekyll', '')
