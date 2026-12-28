import { useId, useState, useRef, useLayoutEffect } from 'react'
import { date, fmt, shift, type Point, type Range } from './model'
export type Metric = 'percent' | 'present' | 'absent'
export function Chart({
  points,
  range,
  metric = 'percent',
  mini = false,
}: {
  points: Point[]
  range: Range
  metric?: Metric
  mini?: boolean
}) {
  const id = useId(),
    wrap = useRef<HTMLDivElement>(null)
  const [width, size] = useState(300),
    [index, pick] = useState<number>()
  useLayoutEffect(() => {
    const obs = new ResizeObserver(([e]) =>
      size(Math.max(100, e.contentRect.width)),
    )
    obs.observe(wrap.current!)
    return () => obs.disconnect()
  }, [])
  const [a, b] = range,
    h = mini ? 121 : 192,
    right = width - 36
  const span = Math.max(0, Math.round((+date(b) - +date(a)) / 86400000))
  const max =
    metric === 'percent'
      ? 100
      : Math.max(
          2,
          Math.ceil(Math.max(0, ...points.map((d) => d[metric]!)) / 2) * 2,
        )
  const unit = metric === 'percent' ? '%' : ''
  const x = (day: string) =>
    span
      ? 10 +
        ((right - 20) * Math.round((+date(day) - +date(a)) / 86400000)) / span
      : right / 2
  const y = (n: number) => 13 + (1 - n / max) * (h - 41)
  const coords = points.map((p) => [x(p.day), y(p[metric]!)])
  const path = coords
    .map(([u, v], i) => {
      if (!i) return 'M' + u + ' ' + v
      const [px, py] = coords[i - 1],
        m = (u + px) / 2
      return 'C' + m + ' ' + py + ' ' + m + ' ' + v + ' ' + u + ' ' + v
    })
    .join(' ')
  function pointer(clientX: number) {
    const pos = clientX - wrap.current!.getBoundingClientRect().left
    if (coords.length)
      pick(
        coords.reduce(
          (best, p, i) =>
            Math.abs(p[0] - pos) < Math.abs(coords[best][0] - pos) ? i : best,
          0,
        ),
      )
  }
  const active = index !== undefined ? points[index] : undefined
  useLayoutEffect(() => pick(undefined), [a, b, metric])
  const ticks = Math.min(span + 1, span === 6 ? 7 : width < 360 ? 4 : 6)
  return (
    <div
      ref={wrap}
      className="chart"
      style={
        {
          '--line':
            metric === 'absent'
              ? 'var(--red)'
              : metric === 'present'
                ? 'var(--green)'
                : 'var(--accent)',
        } as React.CSSProperties
      }
    >
      <svg
        width="100%"
        height={h}
        role="slider"
        aria-label="График посещаемости"
        aria-valuemin={0}
        aria-valuemax={Math.max(0, points.length - 1)}
        aria-valuenow={index ?? 0}
        aria-valuetext={
          active
            ? fmt(active.day) + ' ' + active[metric] + unit
            : 'Выберите дату'
        }
        tabIndex={0}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId)
          pointer(e.clientX)
        }}
        onPointerMove={(e) => {
          if (e.buttons || e.pointerType === 'mouse') pointer(e.clientX)
        }}
        onPointerLeave={(e) => {
          if (e.pointerType === 'mouse') pick(undefined)
        }}
        onBlur={() => pick(undefined)}
        onKeyDown={(e) => {
          if (e.key === 'Escape') pick(undefined)
          if (e.key.startsWith('Arrow')) {
            e.preventDefault()
            pick(
              Math.max(
                0,
                Math.min(
                  points.length - 1,
                  (index ?? -1) + (e.key === 'ArrowLeft' ? -1 : 1),
                ),
              ),
            )
          }
        }}
      >
        <defs>
          <linearGradient id={id} x2="0" y2="1">
            <stop stopColor="var(--line)" stopOpacity=".25" />
            <stop offset="1" stopColor="var(--line)" stopOpacity=".01" />
          </linearGradient>
        </defs>
        {[max, max / 2, 0].map((n) => (
          <g key={n}>
            <path
              d={'M0 ' + y(n) + 'H' + right}
              stroke="var(--rule)"
              strokeDasharray="3 4"
            />
            <text x={width} y={y(n) + 4} textAnchor="end">
              {n + unit}
            </text>
          </g>
        ))}
        {Array.from({ length: ticks }, (_, i) => {
          const d = shift(a, Math.round((i * span) / Math.max(1, ticks - 1)))
          return (
            <text key={i} x={x(d)} y={h - 3} textAnchor="middle">
              {fmt(
                d,
                span === 6
                  ? { weekday: 'short' }
                  : { day: '2-digit', month: '2-digit' },
              )}
            </text>
          )
        })}
        {!!points.length && (
          <g className="draw" key={metric + a + b}>
            <path
              d={
                path +
                'L' +
                coords.at(-1)![0] +
                ' ' +
                y(0) +
                'H' +
                coords[0][0] +
                'Z'
              }
              fill={'url(#' + id + ')'}
            />
            <path
              d={path}
              fill="none"
              stroke="var(--line)"
              strokeLinecap="round"
              strokeWidth="3"
            />
            {coords.map(([cx, cy], i) =>
              points.length < 40 || i === index || i === points.length - 1 ? (
                <circle
                  key={i}
                  cx={cx}
                  cy={cy}
                  r={i === index ? 6 : 3.8}
                  fill="var(--card)"
                  stroke="var(--line)"
                  strokeWidth="2.4"
                />
              ) : null,
            )}
          </g>
        )}
        {active && (
          <path
            d={'M' + x(active.day) + ' 0V' + y(0)}
            stroke="var(--line)"
            strokeDasharray="3 3"
          />
        )}
      </svg>
      {active && (
        <div
          className="tooltip"
          style={{ left: Math.max(80, Math.min(width - 80, x(active.day))) }}
        >
          {fmt(active.day, { dateStyle: 'medium' })} ·{' '}
          <b>
            {active[metric]}
            {unit}
          </b>
        </div>
      )}
      {!points.length && (
        <span className="no-chart">Нет отметок за период</span>
      )}
    </div>
  )
}
