import { useRef, useState } from 'react'
import { Button, ContextMenu, Menu } from 'glisse'
import {
  Check,
  X,
  Filter,
  Ellipsis,
  Undo2,
  Users,
  ChevronRight,
  UserPlus,
  CalendarDays,
  ChartSpline,
  UserRoundCheck,
} from 'lucide-react'
import {
  type Mark,
  type Day,
  type Person,
  roster,
  count,
  change,
  match,
  fmt,
} from './model'
import { useApp, Header, DatePicker, Calendar } from './shared'
import { SearchBox } from './motion'

const filters = ['Все ученики', 'Не отмечены', 'Присутствуют', 'Отсутствуют']
const status = ['', '', 'present', 'absent']
function SwipeRow({
  p,
  mark,
  set,
}: {
  p: Person
  mark?: Mark
  set: (s?: Mark) => void
}) {
  const start = useRef<{ x: number; y: number }>(null)
  const { go } = useApp()
  return (
    <div className="swipe">
      <div className="swipe-under">
        <Check />
        <X />
      </div>
      <div
        className="student"
        data-mark={mark}
        onPointerDown={(e) => {
          if ((e.target as HTMLElement).closest('button')) return
          start.current = { x: e.clientX, y: e.clientY }
          e.currentTarget.setPointerCapture(e.pointerId)
        }}
        onPointerMove={(e) => {
          if (!start.current) return
          const x = e.clientX - start.current.x,
            y = e.clientY - start.current.y
          if (Math.abs(y) > Math.abs(x) && Math.abs(y) > 8) {
            start.current = null
            e.currentTarget.style.translate = ''
            return
          }
          e.currentTarget.style.translate =
            Math.max(-85, Math.min(x * 0.78, 85)) + 'px'
        }}
        onPointerCancel={(e) => {
          start.current = null
          e.currentTarget.style.translate = ''
        }}
        onPointerUp={(e) => {
          e.currentTarget.style.translate = ''
          if (!start.current) return
          const x = e.clientX - start.current.x
          if (Math.abs(x) > 62) set(x > 0 ? 'present' : 'absent')
          start.current = null
        }}
      >
        <ContextMenu
          className="name"
          aria-label={p.name}
          items={[
            {
              label: 'Статистика',
              icon: <ChartSpline />,
              onSelect: () => go('stats', p.id),
            },
            { label: 'Снять отметку', disabled: !mark, onSelect: () => set() },
          ]}
        >
          <strong>{p.name}</strong>
          <small key={mark}>
            {mark === 'present'
              ? 'Присутствует'
              : mark
                ? 'Отсутствует'
                : 'Не отмечен'}
          </small>
        </ContextMenu>
        {(['present', 'absent'] as const).map((s) => (
          <Button
            key={s}
            size="lg"
            className={'mark ' + s}
            aria-label={
              p.name +
              ' — ' +
              (s === 'present' ? 'присутствует' : 'отсутствует')
            }
            aria-pressed={mark === s}
            variant={mark === s ? 'filled' : 'glass'}
            tint={s === 'present' ? 'var(--green)' : 'var(--red)'}
            icon={s === 'present' ? <Check /> : <X />}
            onClick={() => set(mark === s ? undefined : s)}
          />
        ))}
      </div>
    </div>
  )
}
export function Attendance() {
  const { j, update, day, go } = useApp()
  const [query, search] = useState(''),
    [filter, filterBy] = useState(0)
  const [history, push] = useState<{ day: string; before: Day }[]>([])
  const people = roster(j, day),
    marks = j.days[day] ?? {},
    c = count(marks)
  const visible = people.filter(
    (p) =>
      match(p.name, query) &&
      (!filter ||
        (filter === 1 ? !marks[p.id] : marks[p.id] === status[filter])),
  )
  const save = (date: string, next: Day) => {
    const days = { ...j.days }
    if (Object.keys(next).length) days[date] = next
    else delete days[date]
    update({ ...j, days })
  }
  function edit(ids: string[], s?: Mark) {
    if (!ids.some((id) => marks[id] !== s)) return
    push([...history.slice(-39), { day, before: marks }])
    save(day, change(marks, ids, s))
  }
  const index = history.findLastIndex((h) => h.day === day)
  const undo = () => {
    const last = history[index]
    if (last) {
      save(day, last.before)
      push(history.filter((_, i) => i !== index))
    }
  }
  const all = (s?: Mark) =>
    edit(
      visible.map((p) => p.id),
      s,
    )
  return (
    <>
      <Header title="Посещаемость" history />
      <DatePicker />
      <div className="row tools">
        <SearchBox value={query} set={search} />
        <div className="grow">
          <strong>{people.length - c.total} не отмечено</strong>
          <small>
            {c.present} здесь · {c.absent} нет
          </small>
        </div>
        <Menu
          aria-label="Фильтр"
          icon={<Filter color={filter ? 'var(--accent)' : undefined} />}
          items={filters.map((label, i) => ({
            label,
            icon: i === filter ? <Check /> : null,
            onSelect: () => filterBy(i),
          }))}
        />
        <Menu
          aria-label="Действия"
          icon={<Ellipsis />}
          items={[
            {
              label: 'Отметить видимых',
              icon: <Check />,
              disabled: !visible.length,
              onSelect: () => all('present'),
            },
            {
              label: 'Все видимые отсутствуют',
              icon: <X />,
              disabled: !visible.length,
              onSelect: () => all('absent'),
            },
            'separator',
            {
              label: 'Снять отметки видимых',
              onSelect: () => all(),
              disabled: !visible.length,
            },
            {
              label: 'Список класса',
              icon: <Users />,
              onSelect: () => go('people'),
            },
          ]}
        />
      </div>
      {filter !== 0 && (
        <Button size="md" icon={<X />} onClick={() => filterBy(0)}>
          {filters[filter]}
        </Button>
      )}
      {people.length > 0 ? (
        <>
          <div className="row batch">
            <Button
              className="primary"
              variant="filled"
              icon={<UserRoundCheck />}
              onClick={() =>
                edit(
                  people.map((p) => p.id),
                  'present',
                )
              }
            >
              Все присутствуют
            </Button>
            <Button
              size="lg"
              aria-label="Отменить действие"
              disabled={index < 0}
              icon={<Undo2 />}
              onClick={undo}
            />
          </div>
          <div className="card list">
            {visible.map((p) => (
              <SwipeRow
                key={p.id}
                p={p}
                mark={marks[p.id]}
                set={(s) => edit([p.id], s)}
              />
            ))}
            {!visible.length && (
              <p className="empty">
                {filter === 1 && !query
                  ? 'Все ученики отмечены'
                  : 'Нет совпадений'}
              </p>
            )}
          </div>
          <p className="hint">
            Смахните вправо, если ученик здесь, и влево, если его нет. Повторное
            нажатие снимает отметку.
          </p>
        </>
      ) : (
        <div className="empty card">
          <Users />
          <h2>Список пока пуст</h2>
          <p>Добавьте учеников или загрузите список класса с устройства.</p>
          <Button
            variant="filled"
            icon={<UserPlus />}
            onClick={() => go('people')}
          >
            Список класса
          </Button>
        </div>
      )}
    </>
  )
}
export function HistoryPage() {
  const { j, choose, day, today } = useApp()
  const [selected, select] = useState(day),
    [query, search] = useState('')
  const q = query.trim()
  const matches = Object.keys(j.days)
    .sort()
    .reverse()
    .filter(
      (d) =>
        !q ||
        match(d, q) ||
        match(fmt(d, { dateStyle: 'long' }), q) ||
        match(fmt(d, { dateStyle: 'short' }), q) ||
        j.people.some((p) => j.days[d][p.id] && match(p.name, q)),
    )
  return (
    <>
      <Header title="История" back>
        <SearchBox value={query} set={search} placeholder="Дата или ученик" />
      </Header>
      {!q && (
        <div className="card">
          <Calendar
            key={selected.slice(0, 7)}
            selected={selected}
            onSelect={select}
          />
          <div className="row">
            <input
              aria-label="Дата"
              type="date"
              max={today}
              value={selected}
              onChange={(e) => {
                const v = e.target.value
                if (v && v <= today) select(v)
              }}
            />
            <Button variant="filled" onClick={() => choose(selected)}>
              {j.days[selected] ? 'Изменить' : 'Отметить'}
            </Button>
          </div>
          {j.days[selected] && (
            <p className="hint">
              Присутствуют {count(j.days[selected]).present} · Отсутствуют{' '}
              {count(j.days[selected]).absent}
            </p>
          )}
        </div>
      )}
      <h2>{q ? 'Результаты' : 'Сохранённые дни'}</h2>
      <div className="card list">
        {matches.map((d) => {
          const c = count(j.days[d])
          return (
            <button className="line" key={d} onClick={() => choose(d)}>
              <CalendarDays />
              <span>
                {fmt(d, { dateStyle: 'long' })}
                <small>
                  {c.present} здесь · {c.absent} нет
                </small>
                {q &&
                  j.people
                    .filter((p) => j.days[d][p.id] && match(p.name, q))
                    .map((p) => (
                      <small key={p.id}>
                        {p.name} ·{' '}
                        {j.days[d][p.id] === 'present'
                          ? 'Присутствует'
                          : 'Отсутствует'}
                      </small>
                    ))}
              </span>
              <b>{c.percent}%</b>
              <ChevronRight />
            </button>
          )
        })}
        {!matches.length && (
          <p className="empty">{q ? 'Нет совпадений' : 'Пока нет отметок'}</p>
        )}
      </div>
    </>
  )
}
