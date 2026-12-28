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
            'following = followed.size ?',
            'following = glassMoving() && followed.size ?',
          )
          .replace(
            'ticking = lenses.size ?',
            'ticking = glassMoving() && lenses.size ?',
          )
          .replace(
            'if (!lenses$1.size) ticking$1 = 0;',
            'if (!glassMoving() || !lenses$1.size) ticking$1 = 0;',
          )
          .replace(
            'const quiet = () => document.hidden',
            'const quiet = () => document.documentElement.dataset.motion === "off" || document.hidden',
          )
          .replace(
            'function onMoved(still) {',
            `
let glassUntil = performance.now() + 750
function glassMoving() {
 return !document.hidden && (performance.now() < glassUntil || springing())
}
function checkStanding(event) {
 if (document.hidden || (event.type==='pointermove' && !event.buttons)) return
 glassUntil = performance.now()+650
 if (standing.size && !asking) asking=requestAnimationFrame(ask)
 if (followed.size && !following) following=requestAnimationFrame(follow)
 if (lenses.size && !ticking) ticking=requestAnimationFrame(tick)
 if (lenses$1.size && !ticking$1) ticking$1=requestAnimationFrame(tick$1)
}
for (const event of ['scroll','resize','visibilitychange','pointerdown','pointerup','pointermove','keydown','animationstart','animationend','transitionend']) {
 window.addEventListener(event,checkStanding,{capture:true,passive:true})
}
function onMoved(still) {`,
          )
      },
    },
  ],
  build: { outDir: '../dist', emptyOutDir: true, target: 'es2022' },
})
