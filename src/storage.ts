import { openDB } from 'idb'
import { migrate, type Journal } from './model.ts'

const key = 'journal'
const db = openDB('attendance-class-v5', 1, {
  upgrade(db) {
    db.createObjectStore('local')
  },
})
export async function cachedNames() {
  try {
    const cacheName = 'attendance-pwa-v6'
    if (!(await caches.has(cacheName))) return []
    const cache = await caches.open(cacheName)
    for (const path of ['./', './index.html']) {
      const response = await cache.match(new URL(path, location.href))
      const raw = (await response?.text())?.match(
        /const\s+students\s*=\s*(\[[^;]+?\])\s*;/,
      )?.[1]
      if (!raw) continue
      const names = JSON.parse(raw)
      if (
        Array.isArray(names) &&
        names.length === 30 &&
        names.every((s) => typeof s === 'string' && s.trim())
      )
        return names as string[]
    }
  } catch {
    /* CacheStorage may be unavailable in private mode. */
  }
  return []
}
export async function load(): Promise<Journal> {
  const database = await db
  const current = await database.get('local', key)
  if (current) return current
  const raw: Record<string, string> = {}
  for (const k of Object.keys(localStorage))
    if (k.startsWith('class-attendance-v4-')) raw[k] = localStorage.getItem(k)!
  const j = migrate(await cachedNames(), raw)
  const tx = database.transaction('local', 'readwrite')
  const existing = await tx.store.get(key)
  if (existing) return existing
  await tx.store.add(raw, 'original-v4')
  await tx.store.add(j, key)
  await tx.done
  return j
}
// Serialize rapid taps and reject a stale tab before it can replace newer data.
export async function save(next: Journal) {
  const tx = (await db).transaction('local', 'readwrite')
  const current: Journal = await tx.store.get(key)
  if (next.revision !== current.revision + 1)
    throw Error('Список изменился в другом окне. Обновите страницу.')
  await tx.store.put(next, key)
  await tx.done
}
