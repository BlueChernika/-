import sharp from 'sharp'
for (const [file, size] of [
  ['icon-192', 192],
  ['icon-512', 512],
  ['maskable', 512],
  ['apple-touch-icon', 180],
]) {
  const pad = file === 'maskable' ? 36 : 0
  await sharp('public/mark.svg')
    .resize(size - 2 * pad)
    .extend({
      top: pad,
      bottom: pad,
      right: pad,
      left: pad,
      extendWith: 'copy',
    })
    .png()
    .toFile('public/' + file + '.png')
}
