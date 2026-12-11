// Live: the event analytics page over the real pipeline. Sales and lottery entries write the
// backend's domain_events outbox, the worker's ETL (every minute) turns them into facts, and
// GET /analytics/concerts/{id} serves them to the page. One new Nova event per run, with a
// direct-sale tier and a one-seat lottery tier. Serial: each test builds on the one before.
import { test, expect } from '@playwright/test'
import { api, apiLogin, registerFan, resetRateLimits, seeded, sql, uiLogin } from './support/backend'

test.describe.configure({ mode: 'serial' })
test.beforeEach(() => resetRateLimits())

const DIRECT_PRICE = 5000
const LOTTERY_PRICE = 7000
const withTax = price => Math.round(price * 1.1)
const hours = n => new Date(Date.now() + n * 3600 * 1000).toISOString()
const japanToday = () => new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Tokyo' })

const event = { title: `E2E Analytics ${Date.now()}`, id: null, directTier: null, lotteryTier: null, lotteryCampaign: null }

async function ok (promise, what) {
  const response = await promise
  if (response.status >= 400) throw new Error(`${what}: ${response.status} ${JSON.stringify(response.data)}`)
  return response.data
}

async function fanToken (prefix) {
  const fan = await registerFan(prefix)
  return apiLogin(fan.email, fan.password)
}

test.beforeAll(async () => {
  const owner = await apiLogin(seeded.managerNova)
  const me = await ok(api('GET', 'profile/me', { token: owner }), 'profile')
  const page = await ok(api('GET', 'concerts/manager-events-page', { token: owner }), 'events page')
  const concert = await ok(api('POST', 'concerts/add', {
    token: owner,
    json: { venue_id: page.venues[0].id, title: event.title, capacity: 100, event_datetime: hours(24 * 30), company_id: me.company_id }
  }), 'add concert')
  event.id = concert.id
  const direct = await ok(api('POST', 'ticket_types/add', {
    token: owner, json: { tier: 'regular', price: DIRECT_PRICE, total_quantity: 10, sale_method: 'direct', concert_id: event.id }
  }), 'direct tier')
  event.directTier = direct.id
  await ok(api('POST', 'direct_sale_campaigns/add', {
    token: owner, json: { ticket_type_id: direct.id, sale_start_at: hours(-1), sale_end_at: hours(24 * 7) }
  }), 'direct campaign')
  const lottery = await ok(api('POST', 'ticket_types/add', {
    token: owner, json: { tier: 'vip', price: LOTTERY_PRICE, total_quantity: 1, sale_method: 'lottery', concert_id: event.id }
  }), 'lottery tier')
  event.lotteryTier = lottery.id
  const campaign = await ok(api('POST', 'lottery_campaigns/add', {
    token: owner, json: { ticket_type_id: lottery.id, entry_start_at: hours(-1), entry_end_at: hours(24), payment_deadline_hours: 48 }
  }), 'lottery campaign')
  event.lotteryCampaign = campaign.id
})

test('a direct purchase and a drawn, paid lottery reach the analytics', async () => {
  test.setTimeout(240000)
  const buyer = await fanToken('analytics-buyer')
  await ok(api('POST', 'tickets/checkout', {
    token: buyer,
    json: { ticket_type_id: event.directTier, amount: withTax(DIRECT_PRICE), gateway: 'mock', simulate_succ: true, idempotency_key: crypto.randomUUID() }
  }), 'direct checkout')

  const entrants = [await fanToken('analytics-fan-a'), await fanToken('analytics-fan-b')]
  for (const token of entrants) {
    await ok(api('POST', 'lottery_preferences/set', { token, json: { concert_id: event.id, ticket_type_ids_in_order: [event.lotteryTier] } }), 'preferences')
    await ok(api('POST', 'lottery_entries/apply', { token, json: { campaign_id: event.lotteryCampaign } }), 'apply')
  }

  // Close the entry window (the draw refuses an open one), then draw.
  await sql(`update lottery_campaigns set entry_end_at = now() - interval '1 minute' where id = '${event.lotteryCampaign}'`)
  const owner = await apiLogin(seeded.managerNova)
  await ok(api('PUT', `concerts/lottery-draw/${event.id}`, { token: owner }), 'draw')

  // One seat, two entrants: find the winner's pending ticket and pay it.
  let win = null
  await expect.poll(async () => {
    for (const token of entrants) {
      const tickets = await ok(api('GET', 'tickets/mine', { token }), 'my tickets')
      const pending = tickets.find(t => t.ticket_type_id === event.lotteryTier && t.status === 'pending_payment')
      if (pending) win = { token, ticket: pending }
    }
    return win
  }, { timeout: 60000, message: 'the draw issues a winning ticket' }).not.toBeNull()
  await ok(api('POST', `tickets/${win.ticket.id}/checkout`, {
    token: win.token,
    json: { amount: withTax(LOTTERY_PRICE), gateway: 'mock', simulate_succ: true, idempotency_key: crypto.randomUUID() }
  }), 'pay the win')

  // The ETL runs every minute; wait for it to apply all of the above.
  let report = null
  await expect.poll(async () => {
    report = await ok(api('GET', `analytics/concerts/${event.id}`, { token: owner }), 'analytics')
    return [report.tickets_sold, report.lottery.paid_wins]
  }, { timeout: 150000, intervals: [5000], message: 'the ETL applies the sales' }).toEqual([2, 1])

  expect(report.revenue).toBe(withTax(DIRECT_PRICE) + withTax(LOTTERY_PRICE))
  expect(report.by_day).toEqual(expect.arrayContaining([
    { day: japanToday(), sale_method: 'direct', tickets_sold: 1, revenue: withTax(DIRECT_PRICE) },
    { day: japanToday(), sale_method: 'lottery', tickets_sold: 1, revenue: withTax(LOTTERY_PRICE) }
  ]))
  expect(report.lottery).toEqual({ entries: 2, wins: 1, losses: 1, paid_wins: 1, win_rate: 0.5, payment_rate: 1 })
})

test('the owner reads it on the page, from the events table', async ({ page }) => {
  await uiLogin(page, seeded.managerNova)
  await page.goto('/console/events')
  await page.locator('tbody tr', { hasText: event.title }).getByRole('link', { name: 'Analytics' }).click()
  await expect(page).toHaveURL(new RegExp(`/console/events/${event.id}/analytics`))

  await expect(page.locator('[data-tile="tickets"] dd')).toHaveText('2')
  await expect(page.locator('[data-tile="revenue"] dd')).toHaveText(`¥${(withTax(DIRECT_PRICE) + withTax(LOTTERY_PRICE)).toLocaleString('en-US')}`)
  await expect(page.locator('[data-tile="entries"] dd')).toHaveText('2')
  await expect(page.locator('[data-tile="win-rate"] dd')).toHaveText('50%')
  await expect(page.locator('[data-tile="payment-rate"] dd')).toHaveText('100%')

  await page.locator('.daily-chart rect.hit').last().hover()
  await expect(page.locator('.daily-chart .tooltip')).toContainText('2Total')
  await expect(page.locator('[data-stage="wins"]')).toContainText('50% of entries')
  await expect(page.locator('[data-stage="paid"]')).toContainText('100% of wins')

  await page.getByRole('button', { name: 'Table' }).click()
  await expect(page.locator('section table tbody tr')).toHaveText([new RegExp(`${japanToday()}\\s*1\\s*1\\s*2`)])
})

test('an admin reads it too; another company\'s owner is refused', async ({ browser }) => {
  const starlight = await apiLogin(seeded.managerStarlight)
  const refused = await api('GET', `analytics/concerts/${event.id}`, { token: starlight })
  expect(refused.status).toBe(403)
  expect(refused.data.code).toBe('other_company')
  expect(refused.data).not.toHaveProperty('permission')

  const adminPage = await (await browser.newContext()).newPage()
  await uiLogin(adminPage, seeded.admin)
  await adminPage.goto(`/console/events/${event.id}/analytics?title=x`)
  await expect(adminPage.locator('[data-tile="tickets"] dd')).toHaveText('2')

  const otherPage = await (await browser.newContext()).newPage()
  await uiLogin(otherPage, seeded.managerStarlight)
  await otherPage.goto(`/console/events/${event.id}/analytics?title=x`)
  await expect(otherPage.locator('.form-error')).toHaveText(/belongs to another company/)
  await expect(otherPage.locator('.tiles')).toHaveCount(0)
})
