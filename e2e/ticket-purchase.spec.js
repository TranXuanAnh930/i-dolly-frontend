// Direct-sale ticket checkout, from the tier to the outcome screen, and what History then lists.
import { test, expect } from '@playwright/test'
import { mockApi, users } from './support/mockApi'

const CONCERT_ID = 'concert-1'
const APPROVAL_URL = 'https://www.sandbox.paypal.com/checkoutnow?token=PG-7'
const tier = { id: 'tt-direct', concert_id: CONCERT_ID, tier: 'regular', sale_method: 'direct', price: 5000, total_quantity: 100, sold_quantity: 0 }
const detail = {
  concert: { id: CONCERT_ID, title: 'Test Concert', status: 'on_sale', event_datetime: '2099-01-01T18:00:00' },
  ticket_types: [tier],
  direct_sale_campaigns: [{ id: 'dc-1', ticket_type_id: tier.id, status: 'open', sale_start_at: '2026-01-01T00:00:00Z', sale_end_at: '2099-01-01T00:00:00Z' }],
  lottery_campaigns: []
}

function ticket (status, fields = {}) {
  return { id: 'ticket-1234', ticket_type_id: tier.id, ticket_type: tier, lottery_entry_id: null, status, created_at: '2026-12-20T10:00:00Z', ...fields }
}

async function checkout (page, gateway, status) {
  const api = await mockApi(page, {
    user: users.fan,
    routes: {
      [`GET concerts/${CONCERT_ID}/detail`]: { body: detail },
      [`GET ticket_types/concert/${CONCERT_ID}`]: { body: [tier] },
      'POST tickets/checkout': { body: ticket(status) },
      'GET payment/status/ticket/ticket-1234': { body: { status: 'pending', ticket_id: 'ticket-1234', order_id: null, pg_approval_url: APPROVAL_URL } }
    }
  })
  await page.goto(`/events/${CONCERT_ID}/seats`)
  await page.getByRole('button', { name: 'Continue to payment →' }).click()
  await page.locator(`input[name="gateway"][value="${gateway}"]`).check()
  if (gateway === 'mock') {
    await page.getByPlaceholder('4242 4242 4242 4242').fill('4242 4242 4242 4242')
    await page.getByPlaceholder('MM / YY').fill('12 / 30')
    await page.getByPlaceholder('123', { exact: true }).fill('123')
  }
  await page.locator('form button[type="submit"]').click()
  await page.locator('.place-order-btn').click()
  return api
}

test('PayPal: the unpaid ticket sends the buyer to PayPal, not to "declined"', async ({ page }) => {
  await page.route('https://www.sandbox.paypal.com/**', route => route.fulfill({ contentType: 'text/html', body: '<h1>PayPal</h1>' }))
  const api = await checkout(page, 'paypal', 'pending_payment')
  await page.waitForURL(APPROVAL_URL, { timeout: 5000 })
  expect(api.callsTo('POST tickets/checkout')[0].body).toMatchObject({ amount: 5500, gateway: 'paypal' })
})

test('mock gateway: a paid ticket and a declined one show their own outcome', async ({ page }) => {
  await checkout(page, 'mock', 'paid')
  await expect(page.locator('.confirmation')).toBeVisible()
  await expect(page.locator('.confirmation--declined')).toHaveCount(0)

  await checkout(page, 'mock', 'cancelled')
  await expect(page.locator('.confirmation--declined')).toBeVisible()
})

test('History lists an unpaid PayPal ticket and an expired win as such, and leaves an unpaid win to its entry', async ({ page }) => {
  await mockApi(page, {
    user: users.fan,
    routes: {
      'GET tickets/mine': {
        body: [
          ticket('pending_payment'),
          ticket('pending_payment', { id: 'ticket-won', lottery_entry_id: 'entry-1' }),
          ticket('expired', { id: 'ticket-late', lottery_entry_id: 'entry-2' })
        ]
      }
    }
  })
  await page.goto('/history')
  await expect(page.getByText('Ticket #ticket-1 (¥5,500) is awaiting PayPal payment.')).toBeVisible()
  await expect(page.getByText('wasn\'t paid for by its deadline.')).toBeVisible()
  await expect(page.getByText('Ticket confirmed')).toHaveCount(0)
  await expect(page.locator('.item')).toHaveCount(2)
})
