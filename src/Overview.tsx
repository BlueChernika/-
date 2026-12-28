import { useState } from 'react'
import { Button, Glass, Select } from 'glisse'
import {
  Check,
  ChevronRight,
  History,
  UsersRound,
  ArrowUpRight,
  ArrowDownRight,
} from 'lucide-react'
import {
  fmt,
  cap,
  pupils,
  roster,
  count,
  shift,
  series,
  summary,
  terms,
  yearOf,
  type Range,
  type Point,
  match,
} from './model'
import { Header, useApp, Segments, Dates } from './shared'
import { Chart, type Metric } from './Chart'
import { SearchBox } from './motion'

const labels = ['Присутствуют', 'Отсутствуют', 'Не отмечены']
function Ring({
  values,
  percent,
}: {
  values: number[]
  percent: number | null
}) {
  const total = values.reduce((a, b) => a + b, 0)
  let offset = 0
  return (
    <div className="ring">
      <svg viewBox="0 0 128 128" aria-hidden="true">
        <circle
          cx="64"
          cy="64"
          r="55"
          pathLength="100"
          stroke="var(--neutral)"
        />
        {values.slice(0, 2).map((v, i) => {
          const start = offset,
            len = total ? (v * 100) / total : 0
          offset += len
          const gap = len === 100 ? 0 : Math.min(len * 0.6, 3.8)
          return v ? (
            <circle
              key={i}
              cx="64"
              cy="64"
              r="55"
              stroke={i ? 'var(--red)' : 'var(--green)'}
              pathLength="100"
              strokeDasharray={
                Math.max(0.05, len - gap) + ' ' + (100 - len + gap)
              }
              strokeDashoffset={-start - gap / 2}
            />
          ) : null
        })}
      </svg>
      <div>
        <strong>
          {percent === null ? '—' : percent}
          <em>%</em>
        </strong>
        <small>за сегодня</small>
      </div>
    </div>
  )
}
function Trend({ data }: { data: Point[] }) {
  const delta = summary(data).delta
  return delta === null ? null : (
    <span className={'trend ' + (delta < 0 ? 'negative' : '')}>
      {delta !== 0 && (delta > 0 ? <ArrowUpRight /> : <ArrowDownRight />)}
      {Math.abs(delta)} п. п.
    </span>
  )
}
export function Home() {
  const { j, today, go, choose } = useApp()
  const n = roster(j, today).length,
    c = count(j.days[today])
  const nums = [c.present, c.absent, n - c.total],
    range: Range = [shift(today, -6), today],
    data = series(j.days, range)
  return (
    <>
      <div className="hero">
        <div className="row">
          <span className="weekday">
            {cap(
              fmt(today, { weekday: 'long', day: 'numeric', month: 'long' }),
            )}
          </span>
          <Button
            size="lg"
            aria-label="История"
            icon={<History />}
            onClick={() => go('history')}
          />
        </div>
        <h1>{j.title}</h1>
        <div className="class-size">
          <UsersRound size={18} />
          {pupils(n)}
        </div>
      </div>
      <div className="dashboard">
        <section className="card overview">
          <h2>Сегодня</h2>
          <div className="counts">
            <Ring values={nums} percent={c.percent} />
            <div>
              {labels.map((s, i) => (
                <div key={s}>
                  <i className={['green', 'red', 'gray'][i]} />
                  <span>{s}</span>
                  <b>{nums[i]}</b>
                </div>
              ))}
            </div>
          </div>
          <Button
            className="primary cta"
            variant="filled"
            icon={<Check />}
            onClick={() => (n ? choose(today) : go('people'))}
          >
            Отметить посещаемость
          </Button>
        </section>
        <section className="card weekly">
          <div className="row">
            <h2>За неделю</h2>
            <button className="link" onClick={() => go('stats')}>
              Статистика <ChevronRight />
            </button>
          </div>
          <div className="week-number">
            <b>{data.length ? summary(data).percent + '%' : '—'}</b>
            <Trend data={data} />
          </div>
          <Chart mini points={data} range={range} />
        </section>
      </div>
      {(!n || j.needsNames) && (
        <button className="line card import" onClick={() => go('people')}>
          <UsersRound />
          <span>
            {j.needsNames ? 'Восстановить имена' : 'Добавить учеников'}
            <small>
              {j.needsNames
                ? 'Отметки сохранены по номерам строк'
                : 'По одному или списком из файла'}
            </small>
          </span>
          <ChevronRight />
        </button>
      )}
      <Glass
        interactive
        className="quick"
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') go('history')
        }}
        onClick={() => go('history')}
      >
        <History />
        История посещаемости
        <ChevronRight />
      </Glass>
    </>
  )
}

export function Statistics() {
  const { j, today, person, go, stats, setStats } = useApp()
  const [metric, setMetric] = useState<Metric>('percent'),
    [q, search] = useState('')
  const { custom, period, y, quarter } = stats
  const year = yearOf(today)

  const qs = terms(j, y)

  const range: Range =
    period === 0
      ? [shift(today, -6), today]
      : period === 1
        ? [shift(today, -29), today]
        : period === 2
          ? qs[quarter]
          : period === 3
            ? [y + '-09-01', y + 1 + '-08-31']
            : custom
  const valid =
    !!range[0] &&
    !!range[1] &&
    range[0] <= range[1] &&
    range[1] <= (period === 2 || period === 3 ? '9999' : today)
  const points = valid ? series(j.days, range, person) : [],
    s = summary(points)
  const subject = j.people.find((p) => p.id === person)
  const first = Math.min(year - 1, ...Object.keys(j.days).map(yearOf))
  const axes: Metric[] = ['percent', 'present', 'absent']
  return (
    <>
      <Header title="Статистика" back={!!subject} history />
      {subject && <h2>{subject.name}</h2>}
      <Segments
        label="Период"
        value={period}
        set={(period) => setStats({ ...stats, period })}
        items={['Неделя', 'Месяц', 'Четв.', 'Год', 'Даты']}
      />
      {(period === 2 || period === 3) && (
        <div className="row">
          <Select
            size="lg"
            aria-label="Учебный год"
            value={String(y)}
            onValueChange={(v) => setStats({ ...stats, y: +v })}
            items={Array.from({ length: year - first + 1 }, (_, i) => ({
              label: year - i + ' / ' + (year - i + 1),
              value: String(year - i),
            }))}
          />
          {period === 2 && (
            <Select
              size="lg"
              aria-label="Четверть"
              value={String(quarter)}
              onValueChange={(v) => setStats({ ...stats, quarter: +v })}
              items={qs.map((_, i) => ({
                label: i + 1 + ' четверть',
                value: String(i),
              }))}
            />
          )}
        </div>
      )}
      {period === 4 && (
        <Dates
          range={custom}
          set={(custom) => setStats({ ...stats, custom })}
          max={today}
        />
      )}
      {!valid ? (
        <p className="warning">Проверьте границы периода</p>
      ) : (
        <>
          <section className="card stat" key={period}>
            <div className="row">
              <span className="eyebrow">
                {fmt(range[0], { dateStyle: 'medium' })} —{' '}
                {fmt(range[1], { dateStyle: 'medium' })}
              </span>
              <Trend data={points} />
            </div>
            <div className="metrics">
              {axes.map((m, i) => (
                <button
                  key={m}
                  onClick={() => setMetric(m)}
                  aria-pressed={metric === m}
                >
                  <small>{['Посещаемость', 'Здесь', 'Нет'][i]}</small>
                  <b>{s[m] === null ? '—' : s[m] + (i ? '' : '%')}</b>
                </button>
              ))}
            </div>
            <Chart range={range} points={points} metric={metric} />
            <p className="hint">
              Дней с отметками — {points.length}. Среднее за день —{' '}
              {s.avg === null ? '—' : s.avg + '%'}.
            </p>
          </section>
          <p className="hint">
            Доля присутствий рассчитана по всем отметкам. Изменение показано от
            первого до последнего отмеченного дня.
          </p>
          {!person ? (
            <>
              <div className="row tools">
                <h2>Ученики</h2>
                <SearchBox value={q} set={search} />
              </div>
              <div className="card list">
                {j.people
                  .filter((p) => match(p.name, q))
                  .map((p) => {
                    const student = summary(series(j.days, range, p.id))
                    return (
                      <button
                        className="line"
                        key={p.id}
                        onClick={() => go('stats', p.id)}
                      >
                        <span>
                          {p.name}
                          {p.left ? ' · архив' : ''}
                          <small>
                            {student.present} здесь · {student.absent} нет
                          </small>
                        </span>
                        <b>
                          {student.percent === null
                            ? '—'
                            : student.percent + '%'}
                        </b>
                        <ChevronRight />
                      </button>
                    )
                  })}
                {!j.people.length && (
                  <p className="empty">Список класса пока пуст</p>
                )}
              </div>
            </>
          ) : (
            <div className="card list">
              {points.toReversed().map((d) => (
                <div key={d.day} className="line">
                  <i className={d.present ? 'green' : 'red'} />
                  <span>{fmt(d.day, { dateStyle: 'medium' })}</span>
                  {d.present ? 'Присутствует' : 'Отсутствует'}
                </div>
              ))}
            </div>
          )}
        </>
      )}
    </>
  )
}
