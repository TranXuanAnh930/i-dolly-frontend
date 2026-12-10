import { test, expect } from '@playwright/test'
import { apiError, mockApi, users } from './support/mockApi'

// The event analytics page (/console/events/:id/analytics): headline numbers,
// tickets or revenue per Japan day by sale method, and the lottery funnel,
// from GET /analytics/concerts/{id}.

const PRICE = 8800
const days = ['2027-01-05', '2027-01-06', '2027-01-08']
const REPORT = {
  concert_id: 'c-9',
  tickets_sold: 9,
  revenue: 9 * PRICE,
  by_day: [
    { day: days[0], sale_method: 'direct', tickets_sold: 3, revenue: 3 * PRICE },
    { day: days[1], sale_method: 'direct', tickets_sold: 1, revenue: PRICE },
    { day: days[1], sale_method: 'lottery', tickets_sold: 4, revenue: 4 * PRICE },
    { day: days[2], sale_method: 'lottery', tickets_sold: 1, revenue: PRICE }
  ],
  lottery: { entries: 20, wins: 5, losses: 15, paid_wins: 5, win_rate: 0.25, payment_rate: 1 }
}
const EMPTY = { concert_id: 'c-9', tickets_sold: 0, revenue: 0, by_day: [], lottery: { entries: 0, wins: 0, losses: 0, paid_wins: 0, win_rate: null, payment_rate: null } }

const tile = (page, name) => page.locator(`[data-tile="${name}"] dd`)
const open = page => page.goto('/console/events/c-9/analytics?title=Winter%20Live')

test('shows the headline numbers', async ({ page }) => {
  await mockApi(page, { user: users.manager, routes: { 'GET analytics/concerts/c-9': { body: REPORT } } })
  await open(page)
  await expect(page.getByRole('heading', { name: 'Analytics — Winter Live' })).toBeVisible()
  await expect(tile(page, 'tickets')).toHaveText('9')
  await expect(tile(page, 'revenue')).toHaveText('¥79,200')
  await expect(tile(page, 'entries')).toHaveText('20')
  await expect(tile(page, 'win-rate')).toHaveText('25%')
  await expect(tile(page, 'payment-rate')).toHaveText('100%')
})

test('charts every day from the first sale to the last, and tells each day on hover', async ({ page }) => {
  await mockApi(page, { user: users.manager, routes: { 'GET analytics/concerts/c-9': { body: REPORT } } })
  await open(page)
  // Four days (Jan 7 had no sales), four non-empty segments.
  await expect(page.locator('.daily-chart rect.hit')).toHaveCount(4)
  await expect(page.locator('.daily-chart path.bar')).toHaveCount(4)
  await page.locator('.daily-chart rect.hit').nth(1).hover()
  const tip = page.locator('.daily-chart .tooltip')
  await expect(tip).toContainText('1Direct sale')
  await expect(tip).toContainText('4Lottery')
  await expect(tip).toContainText('5Total')
})

test('switches to revenue and to a table', async ({ page }) => {
  await mockApi(page, { user: users.manager, routes: { 'GET analytics/concerts/c-9': { body: REPORT } } })
  await open(page)
  await page.getByRole('button', { name: 'Revenue' }).click()
  await expect(page.getByRole('heading', { name: 'Revenue per day, by sale method' })).toBeVisible()
  await page.getByRole('button', { name: 'Table' }).click()
  const rows = page.locator('section table tbody tr')
  await expect(rows).toHaveCount(4)
  await expect(rows.nth(1)).toHaveText(/2027-01-06\s*¥8,800\s*¥35,200\s*¥44,000/)
  await expect(rows.nth(2)).toHaveText(/2027-01-07\s*¥0\s*¥0\s*¥0/)
})

test('shows the lottery funnel with each stage\'s share', async ({ page }) => {
  await mockApi(page, { user: users.manager, routes: { 'GET analytics/concerts/c-9': { body: REPORT } } })
  await open(page)
  await expect(page.locator('[data-stage="entries"]')).toContainText('20')
  await expect(page.locator('[data-stage="wins"]')).toContainText('25% of entries')
  await expect(page.locator('[data-stage="paid"]')).toContainText('100% of wins')
})

test('says so when there is nothing yet', async ({ page }) => {
  await mockApi(page, { user: users.manager, routes: { 'GET analytics/concerts/c-9': { body: EMPTY } } })
  await open(page)
  await expect(page.getByText('No paid tickets yet.')).toBeVisible()
  await expect(page.getByText('No lottery entries for this event.')).toBeVisible()
  await expect(tile(page, 'win-rate')).toHaveText('—')
})

test('a viewer can open it from the events table', async ({ page }) => {
  await mockApi(page, {
    user: users.viewer,
    routes: {
      'GET concerts/manager-events-page': { body: { concerts: [{ id: 'c-9', title: 'Winter Live', venue_id: 'v-1', company_id: 'c-1', status: 'on_sale', event_datetime: '2027-02-01T10:00:00Z' }], venues: [{ id: 'v-1', name: 'Hall' }] } },
      'GET analytics/concerts/c-9': { body: REPORT }
    }
  })
  await page.goto('/console/events')
  await page.getByRole('link', { name: 'Analytics' }).click()
  await expect(page).toHaveURL(/\/console\/events\/c-9\/analytics\?title=Winter/)
  await expect(tile(page, 'tickets')).toHaveText('9')
})

test('another company\'s event says it is someone else\'s, and reloads nothing', async ({ page }) => {
  const api = await mockApi(page, { user: users.manager, routes: { 'GET analytics/concerts/c-9': apiError(403, 'other_company', 'Managers can only see analytics for their own company\'s concerts') } })
  await open(page)
  await expect(page.locator('.form-error')).toHaveText('This belongs to another company (or to the platform), so you can\'t open or change it.')
  await expect(page.locator('.tiles')).toHaveCount(0)
  await expect(page).toHaveURL(/\/console\/events\/c-9\/analytics/)
  // The boot read only: the refusal didn't send the console to re-read the account.
  expect(api.callsTo('GET profile/me')).toHaveLength(1)
})

test('a fan has no analytics page', async ({ page }) => {
  await mockApi(page, { user: users.fan })
  await open(page)
  await expect(page).toHaveURL(/\/events$/)
})
