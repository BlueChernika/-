export type Mark = 'present' | 'absent'
export type Day = Record<string, Mark>
export type Person = {
  id: string
  name: string
  joined: string
  left?: string
  gaps?: Range[]
}
export const appearance = {
  theme: 'system',
  accent: '#5958c9',
  glass: true,
  motion: true,
  haptic: true,
  strength: 80,
  font: 100,
}
export type Range = [string, string]
export type Journal = {
  revision: number
  title: string
  people: Person[]
  days: Record<string, Day>
  style: typeof appearance
  quarters: Record<string, Range[]>
  needsNames: boolean
}
export function local(d = new Date()) {
  return [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, '0'),
    String(d.getDate()).padStart(2, '0'),
  ].join('-')
}
export const date = (day: string) => new Date(day + 'T12:00:00')
export function shift(day: string, n: number) {
  const d = date(day)
  d.setDate(d.getDate() + n)
  return local(d)
}
export const fmt = (
  day: string,
  options: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'long' },
) => date(day).toLocaleDateString('ru', options)
export const cap = (s: string) => s[0].toUpperCase() + s.slice(1)
export const match = (s: string, q: string) =>
  s
    .toLowerCase()
    .replaceAll('ё', 'е')
    .includes(q.trim().toLowerCase().replaceAll('ё', 'е'))
export function pupils(n: number) {
  return (
    n +
    ' ' +
    (n % 100 >= 11 && n % 100 <= 14
      ? 'учеников'
      : n % 10 === 1
        ? 'ученик'
        : n % 10 >= 2 && n % 10 <= 4
          ? 'ученика'
          : 'учеников')
  )
}
export const yearOf = (day: string) =>
  Number(day.slice(0, 4)) - (day.slice(5) < '09-01' ? 1 : 0)
export function terms(j: Journal, y: number): Range[] {
  return (
    j.quarters[y] ?? [
      [y + '-09-01', y + '-10-31'],
      [y + '-11-01', y + '-12-31'],
      [y + 1 + '-01-01', y + 1 + '-03-31'],
      [y + 1 + '-04-01', y + 1 + '-05-31'],
    ]
  )
}
export function roster(j: Journal, day: string) {
  return j.people.filter(
    (p) =>
      (p.joined <= day &&
        (!p.left || day < p.left) &&
        !p.gaps?.some(([a, b]) => day >= a && day < b)) ||
      j.days[day]?.[p.id],
  )
}
export function toggleArchive(person: Person, today: string): Person {
  if (!person.left) return { ...person, left: today }
  const gaps = person.gaps ?? []
  return {
    ...person,
    left: undefined,
    gaps: person.left < today ? [...gaps, [person.left, today]] : gaps,
  }
}
export function change(day: Day, ids: string[], status?: Mark) {
  const next = { ...day }
  for (const id of ids) {
    if (status) next[id] = status
    else delete next[id]
  }
  return next
}
export function count(day: Day = {}, id?: string) {
  const marks = id ? [day[id]] : Object.values(day)
  const present = marks.filter((m) => m === 'present').length,
    absent = marks.filter((m) => m === 'absent').length
  const total = present + absent
  return {
    present,
    absent,
    total,
    percent: total ? Math.round((present * 100) / total) : null,
  }
}
export function series(days: Journal['days'], [a, b]: Range, id?: string) {
  return Object.keys(days)
    .filter((d) => d >= a && d <= b)
    .sort()
    .map((day) => ({ day, ...count(days[day], id) }))
    .filter((p) => p.total)
}
export type Point = ReturnType<typeof series>[number]
export function summary(data: Point[]) {
  const present = data.reduce((n, d) => n + d.present, 0),
    absent = data.reduce((n, d) => n + d.absent, 0)
  const avg = data.length
    ? Math.round(
        data.reduce((n, d) => n + (d.present * 100) / d.total, 0) / data.length,
      )
    : null
  return {
    present,
    absent,
    avg,
    percent:
      present + absent
        ? Math.round((100 * present) / (present + absent))
        : null,
    delta: data.length > 1 ? data.at(-1)!.percent! - data[0].percent! : null,
  }
}
export function migrate(
  names: string[],
  legacy: Record<string, string>,
): Journal {
  const days: Journal['days'] = {}
  let size = names.length
  for (const [key, raw] of Object.entries(legacy)) {
    const day = key.match(/^class-attendance-v4-(\d{4}-\d\d-\d\d)$/)?.[1]
    if (!day || local(date(day)) !== day) continue
    let values
    try {
      values = JSON.parse(raw)
    } catch {
      continue
    }
    if (!values || typeof values !== 'object') continue
    size = Math.max(30, size)
    for (const [i, entry] of Object.entries(values)) {
      if (!/^\d{1,4}$/.test(i)) continue
      const s = (entry as { status?: string } | null)?.status
      if (s === 'present' || s === 'late' || s === 'absent') {
        size = Math.max(size, Number(i) + 1)
        ;(days[day] ??= {})['v4-' + i] = s === 'absent' ? 'absent' : 'present'
      }
    }
  }
  const people = Array.from({ length: size }, (_, i) => ({
    id: 'v4-' + i,
    name: names[i] || 'Ученик №' + (i + 1),
    joined: '0001-01-01',
  }))
  return {
    revision: 0,
    people,
    days,
    title: 'Мой класс',
    style: appearance,
    quarters: {},
    needsNames: size > names.length,
  }
}
export function importNames(j: Journal, names: string[]) {
  const old = j.people.filter((p) => p.id.startsWith('v4-'))
  if (
    !names.length ||
    names.some((n) => !n.trim() || n.length > 120) ||
    names.length > 500
  )
    throw Error('Проверьте список. Укажите по одному полному имени на строке.')
  if (j.needsNames) {
    if (names.length !== old.length)
      throw Error(
        'Нужен прежний список в исходном порядке. Число строк — ' +
          old.length +
          '.',
      )
    return {
      ...j,
      needsNames: false,
      people: j.people.map((p) =>
        p.id.startsWith('v4-')
          ? { ...p, name: names[Number(p.id.slice(3))] }
          : p,
      ),
    }
  }
  return {
    ...j,
    people: [
      ...j.people,
      ...names.map((name) => ({
        id: crypto.randomUUID(),
        name,
        joined: j.people.length ? local() : '0001-01-01',
      })),
    ],
  }
}
