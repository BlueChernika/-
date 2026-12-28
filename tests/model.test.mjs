import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  migrate,
  count,
  series,
  summary,
  roster,
  change,
  importNames,
  shift,
  yearOf,
} from '../src/model.ts'
const raw = {
  'class-attendance-v4-2026-12-04':
    '{"0":{"status":"late","time":"08:45"},"2":{"status":"absent","reason":"test"}}',
  'class-attendance-v4-2026-02-31': '{}',
  'class-attendance-v4-2026-12-05': '{}',
}
test('index mapping, raw backup and gaps', () => {
  const j = migrate([], raw)
  assert.equal(j.people.length, 30)
  assert.throws(() => importNames(j, ['A']))
  const named = importNames(
    j,
    j.people.map((_, i) => 'Test ' + i),
  )
  assert.equal(named.people[2].name, 'Test 2')
  assert.deepEqual(count(j.days['2026-12-04']), {
    present: 1,
    absent: 1,
    total: 2,
    percent: 50,
  })
  assert.equal(count({}).percent, null)
  assert.equal(series(j.days, ['2026-01-01', '2026-12-31']).length, 1)
  assert.equal(series(j.days, ['2026-01-01', '2026-12-31'], 'v4-1').length, 0)
  assert.equal(JSON.stringify(j).includes('08:45'), false)
})
test('archive, batch change and old membership', () => {
  const j = migrate([], raw)
  j.people[0].left = '2026-12-06'
  j.people[1].joined = '2026-12-07'
  assert.deepEqual(
    ['04', '06', '07'].map((d) => roster(j, '2026-12-' + d).length),
    [29, 28, 29],
  )
  const one = change({}, ['a', 'b'], 'present')
  const two = change(change(one, ['a'], 'absent'), ['b'])
  assert.deepEqual(summary(series({ a: one, b: two, c: {} }, ['a', 'c'])), {
    present: 2,
    absent: 1,
    avg: 50,
    percent: 67,
    delta: -100,
  })
  assert.equal(shift('2024-03-01', -1), '2024-02-29')
  assert.equal(yearOf('2026-08-31'), 2025)
})
test('returning to class preserves the gap and recorded archive day', async () => {
  const { toggleArchive } = await import('../src/model.ts')
  const j = migrate(['A'], {})
  const archived = toggleArchive(j.people[0], '2026-10-12')
  j.people[0] = toggleArchive(archived, '2026-10-25')
  j.days['2026-10-12'] = { 'v4-0': 'present' }
  assert.deepEqual(
    ['11', '12', '13', '24', '25'].map((d) => roster(j, '2026-10-' + d).length),
    [1, 1, 0, 0, 1],
  )
})
test('concurrent changes never silently replace a newer revision', async () => {
  await import('fake-indexeddb/auto')
  const { load, save } = await import('../src/storage.ts')
  const { openDB } = await import('idb')
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: { ...raw, getItem: (k) => raw[k] },
  })
  const j = await load()
  const db = await openDB('attendance-class-v5')
  assert.deepEqual(await db.get('local', 'original-v4'), raw)
  await save({ ...j, revision: 1, title: 'New' })
  await assert.rejects(save({ ...j, revision: 1, title: 'Stale' }))
  assert.equal((await load()).title, 'New')
  db.close()
})
