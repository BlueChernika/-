import { useState, type ReactNode } from 'react'
import {
  Button,
  Modal,
  Dialog,
  Switch,
  Slider,
  Select,
  Menu,
  Input,
} from 'glisse'
import {
  UsersRound,
  GraduationCap,
  CalendarDays,
  ChevronRight,
  Check,
  Plus,
  ArrowDownAZ,
  FileUp,
  Archive,
  ChartSpline,
  Palette,
  RotateCcw,
  Download,
} from 'lucide-react'
import {
  type Person,
  type Range,
  terms,
  yearOf,
  pupils,
  appearance,
  toggleArchive,
  match,
  importNames,
} from './model'
import { Header, useApp, Segments, Dates } from './shared'
import { SearchBox, usePanel } from './motion'
function Row({
  icon,
  label,
  children,
  onClick,
}: {
  icon?: ReactNode
  label: string
  children?: ReactNode
  onClick?: (el: HTMLElement) => void
}) {
  const content = (
    <>
      {icon}
      <span>{label}</span>
      {children}
      {onClick && <ChevronRight />}
    </>
  )
  return onClick ? (
    <button className="line" onClick={(e) => onClick(e.currentTarget)}>
      {content}
    </button>
  ) : (
    <div className="line">{content}</div>
  )
}
export function Settings() {
  const { j, update, go } = useApp()
  const s = j.style,
    edit = (value: Partial<typeof appearance>) =>
      update({ ...j, style: { ...s, ...value } })
  const [title, name] = useState(j.title)
  const form = usePanel(),
    reset = usePanel(),
    install = usePanel()
  const toggle = (key: 'glass' | 'motion' | 'haptic', label: string) => (
    <Row label={label}>
      <Switch
        aria-label={label}
        checked={s[key]}
        onCheckedChange={(v) => edit({ [key]: v })}
      />
    </Row>
  )
  const slider = (
    key: 'font' | 'strength',
    label: string,
    min: number,
    max: number,
  ) => (
    <div className="slider">
      <div className="row">
        {label}
        <b>{s[key]}%</b>
      </div>
      <Slider
        aria-label={label}
        min={min}
        max={max}
        step={5}
        value={s[key]}
        onValueChange={(v) => edit({ [key]: v })}
      />
    </div>
  )
  const modes = ['light', 'dark', 'system']
  return (
    <>
      <Header title="Настройки" />
      <h3>Класс</h3>
      <section className="card list">
        <Row
          label="Название"
          icon={<GraduationCap />}
          onClick={(el) => {
            name(j.title)
            form.show(el)
          }}
        >
          <small>{j.title}</small>
        </Row>
        <Row
          label="Список класса"
          icon={<UsersRound />}
          onClick={() => go('people')}
        >
          <small>{j.people.filter((p) => !p.left).length}</small>
        </Row>
        <Row
          label="Учебные четверти"
          icon={<CalendarDays />}
          onClick={() => go('terms')}
        />
      </section>
      <h3>Оформление</h3>
      <section className="card settings">
        <Segments
          label="Тема"
          items={['Светлая', 'Тёмная', 'Система']}
          value={modes.indexOf(s.theme)}
          set={(i) => edit({ theme: modes[i] })}
        />
        <div className="row color-title">
          <Palette size={19} />
          Цвет акцента
        </div>
        <div className="colors">
          {[
            '#5958c9',
            '#34343d',
            '#477869',
            '#8254ac',
            '#b04e74',
            '#3064b6',
          ].map((color, i) => (
            <button
              key={color}
              style={{ background: color }}
              aria-label={
                [
                  'Индиго',
                  'Графит',
                  'Шалфей',
                  'Фиолетовый',
                  'Розовый',
                  'Синий',
                ][i]
              }
              aria-pressed={s.accent === color}
              onClick={() => edit({ accent: color })}
            >
              {s.accent === color && <Check />}
            </button>
          ))}
        </div>
        {slider('font', 'Размер текста', 90, 125)}
      </section>
      <h3>Эффекты</h3>
      <section className="card list">
        {toggle('glass', 'Liquid Glass')}
        {s.glass && slider('strength', 'Интенсивность', 0, 100)}
        {toggle('motion', 'Анимации')}
        {toggle('haptic', 'Тактильная отдача')}
      </section>
      <p className="hint">
        Эффекты зависят от производительности устройства и системных настроек.
      </p>
      <section className="card list">
        <Row
          icon={<RotateCcw />}
          label="Сбросить оформление"
          onClick={reset.show}
        />
        {import.meta.env.MODE !== 'apk' && (
          <Row
            icon={<Download />}
            label="Установить приложение"
            onClick={install.show}
          />
        )}
      </section>
      <p className="hint">
        {import.meta.env.MODE === 'apk'
          ? 'Список и отметки хранятся на устройстве. При удалении приложения или очистке его данных записи будут потеряны.'
          : 'Список и отметки хранятся в этом браузере на устройстве. Очистка данных сайта удалит их.'}
      </p>
      <Modal {...form.props} title="Название класса" size="lg">
        <form
          onSubmit={(e) => {
            e.preventDefault()
            if (title.trim()) {
              update({ ...j, title: title.trim() })
              form.close()
            }
          }}
        >
          <Input
            value={title}
            aria-label="Название класса"
            maxLength={36}
            onValueChange={name}
          />
          <Button type="submit" disabled={!title.trim()} variant="filled">
            Сохранить
          </Button>
        </form>
      </Modal>
      <Dialog
        {...reset.props}
        title="Сбросить оформление?"
        description="Список, отметки и границы четвертей сохранятся."
        actions={
          <>
            <Button onClick={reset.close}>Отмена</Button>
            <Button
              variant="filled"
              onClick={() => {
                edit(appearance)
                reset.close()
              }}
            >
              Сбросить
            </Button>
          </>
        }
      />
      {import.meta.env.MODE !== 'apk' && (
        <Modal {...install.props} title="На главный экран">
          <p>
            На iPhone откройте сайт в Safari, нажмите «Поделиться» и выберите
            «На экран Домой».
          </p>
          <p>
            На Android откройте меню Chrome и выберите «Установить приложение»
            или «Добавить на главный экран».
          </p>
          <p>
            Перед работой без интернета один раз откройте приложение онлайн.
            Установленная копия может иметь отдельное хранилище.
          </p>
        </Modal>
      )}
    </>
  )
}
export function People() {
  const { j, today, update, go } = useApp()
  const [query, search] = useState(''),
    [archived, archive] = useState(0),
    [sort, order] = useState(0)
  const [person, pick] = useState<Person>(),
    [first, given] = useState(''),
    [last, family] = useState(''),
    [joined, since] = useState(today)
  const form = usePanel(),
    confirm = usePanel(),
    file = usePanel()
  const [lines, input] = useState(''),
    [error, fail] = useState('')
  function show(el: HTMLElement, p?: Person) {
    pick(p)
    const [surname, ...rest] = p?.name.split(' ') ?? []
    family(surname ?? '')
    given(rest.join(' '))
    since(p?.joined ?? today)
    form.show(el)
  }
  const edit = (p: Person) =>
    update({
      ...j,
      people: person
        ? j.people.map((old) => (old.id === person.id ? p : old))
        : [...j.people, p],
    })
  function save() {
    if ((first.trim() || person) && last.trim() && joined && joined <= today) {
      edit({
        id: person?.id ?? crypto.randomUUID(),
        joined,
        left: person?.left,
        name: (last.trim() + ' ' + first.trim()).trim(),
      })
      form.close()
    }
  }
  const people = j.people.filter(
    (p) => Number(!!p.left) === archived && match(p.name, query),
  )
  if (sort)
    people.sort(
      (a, b) => a.name.localeCompare(b.name, 'ru') * (sort === 1 ? 1 : -1),
    )
  function importList() {
    try {
      const names = lines
        .trim()
        .split(/\r?\n/)
        .map((s) => s.trim())
      update(importNames(j, names))
      file.close()
      archive(0)
      search('')
    } catch (e) {
      fail((e as Error).message)
    }
  }
  return (
    <>
      <Header title="Ученики" back>
        <Button
          size="lg"
          aria-label="Добавить ученика"
          icon={<Plus />}
          onClick={(e) => show(e.currentTarget)}
        />
      </Header>
      <Segments
        label="Состав"
        items={['В классе', 'Архив']}
        value={archived}
        set={archive}
      />
      <div className="row tools">
        <SearchBox value={query} set={search} />
        <strong className="grow">{pupils(people.length)}</strong>
        <Menu
          aria-label="Сортировка"
          icon={<ArrowDownAZ />}
          items={['По порядку', 'От А до Я', 'От Я до А'].map((label, i) => ({
            label,
            icon: i === sort ? <Check /> : null,
            onSelect: () => order(i),
          }))}
        />
      </div>
      {(!archived || j.needsNames) && (
        <Button
          className="wide"
          size="lg"
          icon={<FileUp />}
          onClick={(e) => {
            input('')
            fail('')
            file.show(e.currentTarget)
          }}
        >
          {j.needsNames ? 'Восстановить имена' : 'Загрузить список'}
        </Button>
      )}
      <section className="card list">
        {people.map((p) => (
          <div key={p.id} className="line">
            <button
              className="person"
              onClick={(e) => show(e.currentTarget, p)}
            >
              {p.name}
            </button>
            <Button
              aria-label={'Статистика — ' + p.name}
              icon={<ChartSpline />}
              onClick={() => go('stats', p.id)}
            />
          </div>
        ))}
        {!people.length && (
          <p className="empty">
            {query
              ? 'Нет совпадений'
              : archived
                ? 'Архив пуст'
                : 'Нажмите «+» или загрузите список'}
          </p>
        )}
      </section>
      <Modal
        {...form.props}
        title={person ? 'Ученик' : 'Новый ученик'}
        size="lg"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault()
            save()
          }}
        >
          <Input
            required
            maxLength={60}
            placeholder="Фамилия"
            aria-label="Фамилия"
            value={last}
            onValueChange={family}
          />
          <Input
            required={!person}
            maxLength={60}
            placeholder="Имя"
            aria-label="Имя"
            value={first}
            onValueChange={given}
          />
          {!person && (
            <label>
              В классе с{' '}
              <input
                type="date"
                required
                value={joined}
                max={today}
                onChange={(e) => since(e.target.value)}
              />
            </label>
          )}
          <Button
            type="submit"
            variant="filled"
            disabled={!last.trim() || (!person && !first.trim())}
          >
            Сохранить
          </Button>
          {person && (
            <Button
              type="button"
              icon={<Archive />}
              onClick={(e) => confirm.show(e.currentTarget)}
            >
              {person.left ? 'Вернуть в класс' : 'В архив'}
            </Button>
          )}
        </form>
      </Modal>
      <Dialog
        {...confirm.props}
        title={person?.left ? 'Вернуть ученика?' : 'Перенести в архив?'}
        description="Все прошлые отметки сохранятся."
        actions={
          <>
            <Button onClick={confirm.close}>Отмена</Button>
            <Button
              variant="filled"
              onClick={() => {
                if (person) {
                  edit(toggleArchive(person, today))
                  confirm.close()
                  form.close()
                }
              }}
            >
              Подтвердить
            </Button>
          </>
        }
      />
      <Modal {...file.props} title="Список класса" size="lg">
        <p>
          {j.needsNames
            ? 'Укажите имена строго в порядке прежнего списка. Они заменят номера в сохранённых отметках.'
            : 'Каждая строка добавит ученика. Укажите фамилию и имя через пробел.'}
        </p>
        <form
          onSubmit={(e) => {
            e.preventDefault()
            importList()
          }}
        >
          <input
            aria-label="Файл списка"
            type="file"
            accept=".txt,text/plain"
            onChange={async (e) => {
              const f = e.target.files?.[0]
              if (f)
                try {
                  input(await f.text())
                } catch {
                  fail('Не удалось прочитать файл')
                }
            }}
          />
          <textarea
            rows={6}
            value={lines}
            onChange={(e) => input(e.target.value)}
            aria-label="Имена"
            placeholder="Фамилия Имя"
          />
          {error && <p role="alert">{error}</p>}
          <Button type="submit" disabled={!lines.trim()} variant="filled">
            {j.needsNames ? 'Восстановить' : 'Добавить'}
          </Button>
        </form>
      </Modal>
    </>
  )
}
export function Terms() {
  const { today, j, update, back } = useApp()
  const year = yearOf(today)
  const [y, choose] = useState(year),
    [ranges, edit] = useState<Range[]>(terms(j, y))
  const min = y + '-09-01',
    max = y + 1 + '-08-31'
  const valid = ranges.every(
    ([a, b], i) =>
      a >= min && a <= b && b <= max && (!i || a > ranges[i - 1][1]),
  )
  return (
    <>
      <Header title="Четверти" back />
      <Select
        size="lg"
        aria-label="Учебный год"
        value={String(y)}
        onValueChange={(v) => {
          choose(+v)
          edit(terms(j, +v))
        }}
        items={[year - 1, year, year + 1].map((n) => ({
          label: n + ' / ' + (n + 1),
          value: String(n),
        }))}
      />
      {ranges.map((range, i) => (
        <section key={i} className="card">
          <h2>{i + 1} четверть</h2>
          <Dates
            range={range}
            min={min}
            max={max}
            set={(r) => edit(ranges.map((v, k) => (k === i ? r : v)))}
          />
        </section>
      ))}
      {!valid && <p role="alert">Проверьте даты и пересечения четвертей</p>}
      <Button
        className="primary"
        variant="filled"
        disabled={!valid}
        onClick={() => {
          update({ ...j, quarters: { ...j.quarters, [y]: ranges } })
          back()
        }}
      >
        Сохранить
      </Button>
    </>
  )
}
