import { createContext, useContext, type ReactNode, useState } from 'react'
import { Button, Toolbar, SegmentedControl, Sheet } from 'glisse'
import { ChevronLeft, ChevronRight, History, CalendarDays } from 'lucide-react'
import {
  type Journal,
  type Range,
  local,
  fmt,
  date,
  shift,
  count,
  cap,
} from './model'
import { usePanel } from './motion'
export type StatsChoice = {
  period: number
  custom: Range
  y: number
  quarter: number
}
export type Page =
  'home' | 'attendance' | 'stats' | 'settings' | 'history' | 'people' | 'terms'
export const app = createContext<{
  j: Journal
  update: (next: Journal) => void
  today: string
  day: string
  choose: (d: string) => void
  go: (page: Page, id?: string) => void
  back: () => void
  person?: string
  stats: StatsChoice
  setStats: (v: StatsChoice) => void
}>(null!)
export const useApp = () => useContext(app)
export function Header({
  title,
  back = false,
  history = false,
  children,
}: {
  title: string
  back?: boolean
  history?: boolean
  children?: ReactNode
}) {
  const { go, back: pop } = useApp()
  return (
    <header>
      <Toolbar
        className="top"
        items={[
          ...(back
            ? [[{ label: 'Назад', icon: <ChevronLeft />, onSelect: pop }]]
            : []),
          <h1 key="title">{title}</h1>,
          'spacer',
          children,
          ...(history
            ? [
                [
                  {
                    label: 'История',
                    icon: <History />,
                    onSelect: () => go('history'),
                  },
                ],
              ]
            : []),
        ]}
      />
    </header>
  )
}
export function Segments({
  label,
  items,
  value,
  set,
}: {
  label: string
  items: string[]
  value: number
  set: (n: number) => void
}) {
  return (
    <div className="segments">
      <SegmentedControl
        aria-label={label}
        size="lg"
        style={
          {
            '--lg-tab-width': 100 / items.length + 'cqw',
          } as React.CSSProperties
        }
        items={items.map((label, i) => ({ label, value: String(i) }))}
        value={String(value)}
        onValueChange={(v) => set(+v)}
      />
    </div>
  )
}
export function Calendar({
  selected,
  onSelect,
}: {
  selected: string
  onSelect: (d: string) => void
}) {
  const { j, today } = useApp()
  const [month, move] = useState(selected.slice(0, 7) + '-01')
  const d = date(month),
    start = shift(month, -((d.getDay() + 6) % 7))
  const jump = (n: number) =>
    local(new Date(d.getFullYear(), d.getMonth() + n, 1))
  return (
    <div className="calendar">
      <div className="row">
        <Button
          icon={<ChevronLeft />}
          aria-label="Предыдущий месяц"
          onClick={() => move(jump(-1))}
        />
        <label className="calendar-month">
          {cap(
            fmt(month, { month: 'long', year: 'numeric' }).replace(/ г\.$/, ''),
          )}
          <input
            type="month"
            aria-label="Месяц"
            value={month.slice(0, 7)}
            max={today.slice(0, 7)}
            onChange={(e) => {
              if (e.target.value) move(e.target.value + '-01')
            }}
          />
        </label>
        <Button
          icon={<ChevronRight />}
          aria-label="Следующий месяц"
          disabled={jump(1) > today}
          onClick={() => move(jump(1))}
        />
      </div>
      <div className="grid7">
        {['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'].map((w) => (
          <small key={w}>{w}</small>
        ))}
        {Array.from({ length: 42 }, (_, i) => {
          const day = shift(start, i),
            c = count(j.days[day])
          return (
            <button
              key={day}
              aria-label={fmt(day, { dateStyle: 'long' })}
              aria-pressed={day === selected}
              disabled={day > today}
              className={
                (day === today ? 'today ' : '') +
                (day.slice(0, 7) !== month.slice(0, 7) ? 'outside' : '')
              }
              onClick={() => onSelect(day)}
            >
              {date(day).getDate()}
              <span>
                {!!c.present && <i className="green" />}
                {!!c.absent && <i className="red" />}
              </span>
            </button>
          )
        })}
      </div>
      <div className="legend">
        <span>
          <i className="green" />
          Присутствовали
        </span>
        <span>
          <i className="red" />
          Отсутствовали
        </span>
      </div>
    </div>
  )
}
export function DatePicker() {
  const { today, day, choose } = useApp()
  const panel = usePanel()
  const select = (s: string) => {
    choose(s)
    panel.close()
  }
  return (
    <>
      <div className="row daybar">
        <Button
          size="lg"
          icon={<ChevronLeft />}
          aria-label="Предыдущий день"
          onClick={() => choose(shift(day, -1))}
        />
        <Button
          size="lg"
          icon={<CalendarDays />}
          onClick={(e) => panel.show(e.currentTarget)}
        >
          {day === today ? 'Сегодня, ' : ''}
          {fmt(
            day,
            day.slice(0, 4) === today.slice(0, 4)
              ? undefined
              : { dateStyle: 'medium' },
          )}
        </Button>
        <Button
          size="lg"
          disabled={day >= today}
          icon={<ChevronRight />}
          aria-label="Следующий день"
          onClick={() => choose(shift(day, 1))}
        />
      </div>
      <Sheet title="Выберите дату" {...panel.props}>
        <Calendar selected={day} onSelect={select} />
        <div className="row">
          <input
            aria-label="Дата отметки"
            type="date"
            max={today}
            value={day}
            onChange={(e) => {
              if (e.target.value && e.target.value <= today)
                select(e.target.value)
            }}
          />
          <Button onClick={() => select(today)}>Сегодня</Button>
        </div>
      </Sheet>
    </>
  )
}
export function Dates({
  range,
  set,
  min,
  max,
}: {
  range: Range
  set: (r: Range) => void
  min?: string
  max?: string
}) {
  return (
    <div className="dates">
      {range.map((v, i) => (
        <label key={i}>
          {i ? 'По' : 'С'}
          <input
            type="date"
            min={min}
            max={max}
            value={v}
            onChange={(e) =>
              set(i ? [range[0], e.target.value] : [e.target.value, range[1]])
            }
          />
        </label>
      ))}
    </div>
  )
}
