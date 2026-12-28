import { defineConfig } from 'vite'

// Small host integration for Glisse 1.0.2. Keep the upstream optics and
// springs, but let app preferences stop motion and avoid polling settled
// element bounds every frame. Fail on upstream changes instead of silently
// shipping an untested adaptation.
export default defineConfig({
  root: 'src',
  base: '/-/',
  publicDir: '../public',
  optimizeDeps: { exclude: ['glisse'] },
  plugins: [
    {
      name: 'glisse-host-preferences',
      enforce: 'pre',
      transform(source, id) {
        if (!id.endsWith('/glisse/dist/index.js')) return
        const motion =
          'return matchMedia("(prefers-reduced-motion: reduce)").matches;'
        const poll = 'asking = standing.size ? requestAnimationFrame(ask) : 0;'
        if (!source.includes(motion) || !source.includes(poll))
          this.error('Review Glisse host hooks for the installed version')
        return source
          .replace(
            motion,
            'return document.documentElement.dataset.motion === "off" || matchMedia("(prefers-reduced-motion: reduce)").matches;',
          )
          .replace(poll, 'asking = 0;')
          .replace(
            'function onMoved(still) {',
            `
function checkStanding() {
 if (standing.size && !asking && !document.hidden) asking=requestAnimationFrame(ask)
}
for (const event of ['scroll','resize','visibilitychange','pointerdown','pointerup','animationend','transitionend']) {
 window.addEventListener(event,checkStanding,{capture:true,passive:true})
}
function onMoved(still) {`,
          )
      },
    },
  ],
  build: { outDir: '../dist', emptyOutDir: true, target: 'es2022' },
})
