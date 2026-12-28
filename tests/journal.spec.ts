import { test, expect, type Page } from '@playwright/test'
import { local, shift } from '../src/model'

const btn = (page: Page, name: string) =>
  page.getByRole('button', { name, exact: true })
const tab = (page: Page, name: string) =>
  page
    .getByRole(['Месяц', 'Тёмная', 'Архив'].includes(name) ? 'radio' : 'tab', {
      name,
      exact: true,
    })
    .tap()
const snap = async (page: Page, name: string) => {
  if (!process.env.SNAPS) return
  await page.waitForTimeout(600)
  await page.screenshot({
    path:
      '.private/' +
      page.context().browser()?.browserType().name() +
      name +
      '.png',
  })
}
const today = local()
async function seed(page: Page) {
  const old = await page.context().newPage()
  await old.route('**/seed.html', (r) =>
    r.fulfill({ contentType: 'text/html', body: '<html></html>' }),
  )
  await old.goto('./seed.html')
  await old.evaluate(
    async (days) => {
      const names = Array.from({ length: 30 }, (_, i) => 'Тест ' + (i + 1))
      const c = await caches.open('attendance-pwa-v6')
      await c.put(
        location.origin + '/-/',
        new Response('const students = ' + JSON.stringify(names) + ';'),
      )
      for (const [i, d] of days.entries())
        localStorage.setItem(
          'class-attendance-v4-' + d,
          JSON.stringify(
            Object.fromEntries(
              names.map((_, n) => [
                n,
                {
                  status:
                    n === 0
                      ? 'late'
                      : n <= [2, 6, 3, 7, 5][i]
                        ? 'absent'
                        : 'present',
                  reason: 'hidden',
                },
              ]),
            ),
          ),
        )
    },
    [-6, -5, -4, -1, 0].map((n) => shift(today, n)),
  )
  await page.goto('./')
  await expect(page.getByText('30 учеников')).toBeVisible()
}
test.beforeEach(({ page }) => {
  page.on('pageerror', (e) => {
    throw e
  })
})
test('upgrade, fast attendance, filters, charts, offline', async ({
  page,
  context,
}) => {
  await seed(page)
  await snap(page, 'home')
  await expect(page.locator('.ring strong')).toHaveText('83%')
  await btn(page, 'Отметить посещаемость').tap()
  await snap(page, 'attendance')
  await btn(page, 'Все присутствуют').tap()
  await btn(page, 'Тест 1 — отсутствует').tap()
  await expect(btn(page, 'Тест 1 — отсутствует')).toHaveAttribute(
    'aria-pressed',
    'true',
  )
  await btn(page, 'Отменить действие').tap()
  await expect(btn(page, 'Тест 1 — присутствует')).toHaveAttribute(
    'aria-pressed',
    'true',
  )
  await btn(page, 'Тест 1 — присутствует').tap()
  await expect(page.getByText('1 не отмечено')).toBeVisible()
  await btn(page, 'Фильтр').tap()
  await page.waitForTimeout(500)
  await snap(page, 'menu')
  await page.getByRole('menuitem', { name: 'Не отмечены' }).tap()
  await expect(page.locator('.student')).toHaveCount(1)
  await btn(page, 'Тест 1 — отсутствует').tap()
  await tab(page, 'Статистика')
  await snap(page, 'stats')
  await page.locator('.chart svg').tap()
  await expect(page.locator('.tooltip')).toBeVisible()
  await tab(page, 'Месяц')
  await btn(page, 'История').tap()
  await snap(page, 'history')
  await btn(page, 'Поиск').tap()
  await page.getByPlaceholder('Дата или ученик').fill('Тест 22')
  await expect(page.getByText('Тест 22 · Присутствует').first()).toBeVisible()
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready
  })
  await context.setOffline(true)
  await page.reload()
  await expect(page.locator('.ring strong')).toHaveText('97%')
  await expect(page.locator('body')).not.toContainText('hidden')
  expect(
    await page.evaluate(() => Object.keys(localStorage).length),
  ).toBeGreaterThanOrEqual(5)
})
test('roster, form, theme, calendar, archive', async ({ page }) => {
  await page.goto('./')
  await tab(page, 'Настройки')
  await tab(page, 'Тёмная')
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
  await snap(page, 'dark')
  await page.getByText('Список класса').tap()
  await btn(page, 'Добавить ученика').tap()
  await page.getByPlaceholder('Фамилия').fill('Тест')
  await page.getByPlaceholder('Имя').fill('Один')
  await btn(page, 'Сохранить').tap()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await tab(page, 'Посещаемость')
  await btn(page, 'Все присутствуют').tap()
  await page
    .getByText(/Сегодня,/)
    .first()
    .tap()
  await snap(page, 'calendar')
  await page.getByRole('dialog').getByText('Сегодня', { exact: true }).tap()
  await tab(page, 'Настройки')
  await page.getByText('Список класса').tap()
  await btn(page, 'Тест Один').tap()
  await btn(page, 'В архив').tap()
  await btn(page, 'Подтвердить').tap()
  await tab(page, 'Архив')
  await expect(btn(page, 'Тест Один')).toBeVisible()
  await page.reload()
  await expect(page.locator('.ring strong')).toHaveText('100%')
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
})
test('import, past date, student statistics and reduced motion', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.setViewportSize({ width: 320, height: 710 })
  await page.goto('./')
  await btn(page, 'Отметить посещаемость').tap()
  await btn(page, 'Загрузить список').tap()
  await page.getByLabel('Имена').fill('Тест А\nТест Б')
  await btn(page, 'Добавить').tap()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await tab(page, 'Посещаемость')
  await btn(page, 'Предыдущий день').tap()
  await btn(page, 'Тест А — присутствует').tap()
  await btn(page, 'Тест Б — отсутствует').tap()
  await tab(page, 'Главная')
  await expect(page.locator('.ring strong')).toHaveText('—%')
  await btn(page, 'История').tap()
  await page.locator('.list button').first().tap()
  await btn(page, 'Тест Б — присутствует').tap()
  await tab(page, 'Статистика')
  await expect(page.locator('.metrics b').first()).toHaveText('100%')
  await tab(page, 'Месяц')
  await page.getByText('Тест А', { exact: false }).first().tap()
  await expect(page.getByRole('radio', { name: 'Месяц' })).toHaveAttribute(
    'aria-checked',
    'true',
  )
  await expect(page.locator('.metrics b').first()).toHaveText('100%')
})
