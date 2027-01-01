// Concerts that are over: listed apart from the upcoming ones, and not for sale even while the
// backend still has them as on_sale with an open campaign.
import { test, expect } from '@playwright/test'
import { mockApi, apiError, users } from './support/mockApi'

const daysFromNow = days => new Date(Date.now() + days * 24 * 3600 * 1000).toISOString()
const concert = (id, title, days, status = 'on_sale') => ({
  id, title, status, event_datetime: daysFromNow(days), doors_open_at: null, capacity: 100, venue: { id: 'v-1', name: 'Hall', city: 'Tokyo' }
})
const concerts = [
  concert('c-old', 'October Show', -80),
  concert('c-recent', 'Last Night', -0.5, 'completed'),
  concert('c-late', 'Spring Show', 60),
  concert('c-off', 'Called Off', 20, 'cancelled'),
  concert('c-next', 'Next Week', 7)
]

const detail = event => ({
  concert: event,
  venue: event.venue,
  ticket_types: [{ id: 'tt-1', concert_id: event.id, tier: 'regular', sale_method: 'direct', price: 5000, total_quantity: 10, sold_quantity: 0 }],
  direct_sale_campaigns: [{ id: 'dc-1', ticket_type_id: 'tt-1', status: 'open', sale_start_at: daysFromNow(-90), sale_end_at: daysFromNow(90) }],
  lottery_campaigns: [],
  lineup: [],
  performing_groups: [],
  has_ticket: false,
  has_won_lottery: false
})

const titles = locator => locator.locator('.event-card .title').allTextContents()

test('the events page lists upcoming events first and past ones in their own section', async ({ page }) => {
  await mockApi(page, { routes: { 'GET concerts/events-page': { body: { concerts } } } })
  await page.goto('/events')

  const past = page.locator('section', { has: page.getByRole('heading', { name: 'Past events' }) })
  await expect(past).toBeVisible()
  expect(await titles(page)).toEqual(['Next Week', 'Called Off', 'Spring Show', 'Last Night', 'October Show'])
  expect(await titles(past)).toEqual(['Last Night', 'October Show'])
  await expect(past.getByText('On Sale')).toHaveCount(0)

  await page.getByPlaceholder(/Search events/).fill('october')
  await expect(page.locator('.event-card')).toHaveCount(1)
  await expect(page.getByText('No events match those filters.')).toHaveCount(0)
})

test('with only past events, the page says nothing is scheduled', async ({ page }) => {
  await mockApi(page, { routes: { 'GET concerts/events-page': { body: { concerts: concerts.slice(0, 2) } } } })
  await page.goto('/events')

  await expect(page.getByText('No events scheduled yet')).toBeVisible()
  await expect(page.locator('.event-card')).toHaveCount(2)
})

test('the group page splits its events the same way', async ({ page }) => {
  await mockApi(page, {
    routes: { 'GET groups/g-1/detail': { body: { group: { id: 'g-1', name: 'Nova', debut_date: null }, members: [], events: concerts, products: [] } } }
  })
  await page.goto('/groups/g-1')

  const past = page.locator('section', { has: page.getByRole('heading', { name: 'Past events' }) })
  await expect(past).toBeVisible()
  expect(await titles(past)).toEqual(['Last Night', 'October Show'])
  expect(await titles(page)).toEqual(['Next Week', 'Called Off', 'Spring Show', 'Last Night', 'October Show'])
})

test('a concert that has started can\'t be bought from its pages', async ({ page }) => {
  await mockApi(page, { user: users.fan, routes: { 'GET concerts/c-old/detail': { body: detail(concerts[0]) } } })

  await page.goto('/events/c-old')
  await expect(page.getByText('Event Ended')).toBeVisible()
  await page.goto('/events/c-old/seats')
  await expect(page.getByText('This show has already happened.')).toBeVisible()
  await expect(page.getByRole('radio')).toHaveCount(0)
})

test('an upcoming concert still sells, and concert_closed has a message', async ({ page }) => {
  await mockApi(page, {
    user: users.fan,
    routes: {
      'GET concerts/c-next/detail': { body: detail(concerts[4]) },
      'POST tickets/checkout': apiError(400, 'concert_closed', 'raw server text')
    }
  })
  await page.goto('/events/c-next/seats')
  await page.getByRole('button', { name: 'Continue to payment →' }).click()
  await page.locator('input[name="gateway"][value="paypal"]').check()
  await page.locator('form button[type="submit"]').click()
  await page.locator('.place-order-btn').click()
  await expect(page.getByText('This event has started or was cancelled').first()).toBeVisible()
})
