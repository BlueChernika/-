import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Button, SearchField } from 'glisse'
import { Search, X } from 'lucide-react'

const root = document.documentElement
export const quiet = () =>
  root.dataset.motion === 'off' ||
  matchMedia('(prefers-reduced-motion: reduce)').matches
const clamp = (x: number) => Math.max(0, Math.min(x))
// Move an unclipped, full-size content plane behind a growing rounded aperture.
// A smaller specular drop lags behind the body until their outlines meet.
export function morph(source: HTMLElement, target: HTMLElement) {
  if (quiet()) return
  const a = source.getBoundingClientRect(),
    b = target.getBoundingClientRect()
  if (!a.width || !b.width) return
  const x = a.left - b.left + (a.width - b.width) / 2,
    y = a.top - b.top + (a.height - b.height) / 2
  const dx = (b.width - Math.min(a.width, b.width)) / 2,
    dy = (b.height - Math.min(a.height, b.height)) / 2
  const frames: Keyframe[] = []
  for (let i = 0; i <= 36; i++) {
    const t = i / 36,
      spring = (n: number) =>
        1 - Math.exp(-7 * n) * (Math.cos(9 * n) + 0.78 * Math.sin(9 * n))
    const p = i === 36 ? 1 : spring(t),
      q = i === 36 ? 1 : spring(t ** 1.25)
    const insetX = Math.max(0, dx * (1 - p)),
      insetY = Math.max(0, dy * (1 - q))
    const radius =
      Math.min(a.height, a.width) * 0.5 +
      (28 - Math.min(a.height, a.width) * 0.5) * clamp(q)
    frames.push({
      offset: t,
      translate: x * (1 - p) + 'px ' + y * (1 - q) + 'px',
      clipPath:
        'inset(' + insetY + 'px ' + insetX + 'px round ' + radius + 'px)',
      borderRadius: radius + 'px',
    })
  }
  const options: KeyframeAnimationOptions = { duration: 485, fill: 'both' }
  const body = target.animate(frames, options)
  const content = Array.from(target.children)
    .filter((el) => el.tagName !== 'CANVAS' && el.tagName !== 'SVG')
    .map((el) =>
      el.animate(
        [
          { opacity: 0 },
          { opacity: 0, offset: 0.21 },
          { opacity: 1, offset: 0.65 },
          { opacity: 1 },
        ],
        options,
      ),
    )
  const drop = document.createElement('i')
  drop.className = 'droplet'
  drop.style.cssText =
    'left:' +
    a.left +
    'px;top:' +
    a.top +
    'px;width:' +
    a.width +
    'px;height:' +
    a.height +
    'px'
  ;(target.closest('dialog') || document.body).append(drop)
  const tail = drop.animate(
    [
      { opacity: 1, transform: 'none' },
      {
        opacity: 0.9,
        transform:
          'translate(' + -x * 0.12 + 'px,' + -y * 0.12 + 'px) scale(.87,1.08)',
        offset: 0.15,
      },
      {
        opacity: 0,
        transform:
          'translate(' + -x * 0.55 + 'px,' + -y * 0.55 + 'px) scale(.34)',
        offset: 0.38,
      },
      { opacity: 0 },
    ],
    options,
  )
  const all = [body, ...content, tail]
  const cleanup = () => {
    all.forEach((a) => a.cancel())
    drop.remove()
    target.closest('dialog')?.classList.remove('flow')
  }
  body.onfinish = cleanup
  return {
    reverse(done: () => void) {
      target.closest('dialog')?.classList.add('flow')
      body.onfinish = () => {
        cleanup()
        done()
      }
      all.forEach((a) => {
        if (a.playState === 'idle') {
          a.currentTime = 485
          if (!drop.isConnected)
            (target.closest('dialog') || document.body).append(drop)
        }
        a.playbackRate = -1.38
        a.play()
      })
    },
    cleanup,
  }
}

export function usePanel() {
  const ref = useRef<HTMLDialogElement>(null),
    from = useRef<HTMLElement | null>(null)
  const [open, setOpen] = useState(false)
  const transition = useRef<ReturnType<typeof morph>>(undefined)
  const closing = useRef(false)
  // The Glisse card calls showModal in its passive effect. Measure after that
  // effect so the native dialog is in the top layer and has a real rectangle.
  useEffect(() => {
    if (!open) return
    ref.current
      ?.querySelectorAll('[aria-label="Close"]')
      .forEach((button) => button.setAttribute('aria-label', 'Закрыть'))
    const panel = ref.current?.querySelector<HTMLElement>(
      '.lg-dialog-card,.lg-sheet-panel',
    )
    if (!panel || !from.current || quiet()) return
    ref.current!.classList.add('flow')
    transition.current = morph(from.current, panel)
    return () => {
      transition.current?.cleanup()
      transition.current = undefined
    }
  }, [open])
  function show(origin: HTMLElement) {
    from.current = origin
    closing.current = false
    ref.current?.classList.remove('departed', 'flow')
    setOpen(true)
  }
  function close() {
    if (closing.current) return
    if (!transition.current || quiet() || !from.current?.isConnected) {
      setOpen(false)
      return
    }
    closing.current = true
    transition.current.reverse(() => {
      ref.current?.classList.add('departed')
      setOpen(false)
      closing.current = false
    })
  }
  return {
    show,
    close,
    props: {
      ref,
      open,
      onOpenChange: (v: boolean) => {
        if (!v) close()
      },
    },
  }
}
export function SearchBox({
  value,
  set,
  placeholder = 'Поиск учеников',
}: {
  value: string
  set: (s: string) => void
  placeholder?: string
}) {
  const source = useRef<HTMLButtonElement>(null),
    field = useRef<HTMLDivElement>(null)
  const [expanded, expand] = useState(false)
  const transition = useRef<ReturnType<typeof morph>>(undefined)
  useLayoutEffect(() => {
    if (!expanded) return
    transition.current = morph(source.current!, field.current!)
    field.current?.querySelector('input')?.focus({ preventScroll: true })
    return () => transition.current?.cleanup()
  }, [expanded])
  const hide = () => {
    set('')
    if (!transition.current || quiet()) expand(false)
    else transition.current.reverse(() => expand(false))
  }
  return (
    <div className={'finder ' + (expanded ? 'expanded' : '')}>
      <Button
        size="lg"
        ref={source}
        icon={<Search />}
        aria-label="Поиск"
        onClick={() => expand(true)}
      />
      {expanded && (
        <div
          className="searchbox"
          ref={field}
          onKeyDown={(e) => {
            if (e.key === 'Escape') hide()
          }}
        >
          <SearchField
            size="lg"
            aria-label={placeholder}
            placeholder={placeholder}
            value={value}
            onValueChange={set}
          />
          <Button
            size="lg"
            icon={<X />}
            aria-label="Закрыть поиск"
            onClick={hide}
          />
        </div>
      )}
    </div>
  )
}

export function useAdaptiveGlass(enabled: boolean, strength: number) {
  useLayoutEffect(() => {
    const android = /Android/i.test(navigator.userAgent)
    const reduced = matchMedia('(prefers-reduced-transparency: reduce)')
    let slow = android && navigator.hardwareConcurrency <= 4,
      frame = 0,
      last = 0
    function apply() {
      const off = !enabled || reduced.matches || strength === 0
      root.dataset.glisseRefraction = off || slow ? 'off' : 'on'
      root.dataset.flat = String(off)
      root.style.setProperty(
        '--lg-blur',
        off ? '0px' : ((slow ? 4 : android ? 8 : 14) * strength) / 100 + 'px',
      )
      root.style.setProperty('--lg-glass-bend', String(strength * 0.009))
      root.style.setProperty(
        '--lg-glass-dispersion',
        slow || android ? '0' : String(strength * 0.006),
      )
    }
    function check() {
      if (
        !enabled ||
        frame ||
        performance.now() - last < 1600 ||
        document.hidden
      )
        return
      let n = 0,
        late = 0,
        prev = 0
      function tick(t: number) {
        if (prev && t - prev > 25) late++
        prev = t
        if (++n < 22) {
          frame = requestAnimationFrame(tick)
          return
        }
        frame = 0
        last = t
        if (late >= 5) slow = true
        else if (late < 2) slow = false
        apply()
      }
      frame = requestAnimationFrame(tick)
    }
    apply()
    reduced.addEventListener('change', apply)
    window.addEventListener('pointerdown', check, { passive: true })
    return () => {
      window.removeEventListener('pointerdown', check)
      reduced.removeEventListener('change', apply)
      cancelAnimationFrame(frame)
    }
  }, [enabled, strength])
}
