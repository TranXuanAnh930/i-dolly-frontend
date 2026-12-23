// A won entry stays "won" whatever happens to its ticket, so what the fan can still do comes from the
// ticket: pay for it, see it, or nothing once the deadline passed or the payment was declined.
import { test, expect } from '@playwright/test'
import { mockApi, users } from './support/mockApi'

const tier = { id: 'tt-vip', concert_id: 'concert-1', tier: 'vip', sale_method: 'lottery', price: 7000, total_quantity: 1, sold_quantity: 1 }
const entry = {
  id: 'entry-1',
  campaign_id: 'lc-1',
  user_id: users.fan.id,
  status: 'won',
  created_at: '2026-12-01T10:00:00Z',
  drawn_at: '2026-12-10T10:00:00Z',
  campaign: { id: 'lc-1', ticket_type_id: tier.id, ticket_type: tier }
}

const cases = [
  { status: 'pending_payment', pay: true, note: 'Complete your payment to secure it.', row: 'pay now to secure your ticket.' },
  { status: 'paid', view: true, note: 'already paid and confirmed.', row: 'paid and confirmed.' },
  { status: 'expired', badge: 'Expired', note: 'The payment deadline has passed, so this win has expired.', row: 'the payment deadline passed, so this win expired.' },
  { status: 'cancelled', badge: 'Cancelled', note: 'The payment didn\'t go through, so this win was cancelled.', row: 'the payment didn\'t go through, so this win was cancelled.' }
]

for (const { status, pay, view, badge, note, row } of cases) {
  test(`a win whose ticket is ${status}`, async ({ page }) => {
    await mockApi(page, {
      user: users.fan,
      routes: {
        'GET lottery_entries/mine': { body: [entry] },
        'GET tickets/mine': { body: [{ id: 'ticket-1', ticket_type_id: tier.id, ticket_type: tier, lottery_entry_id: entry.id, status, created_at: '2026-12-10T10:00:00Z' }] },
        'GET concerts/concert-1': { body: { id: 'concert-1', title: 'Test Concert', status: 'completed', event_datetime: '2099-01-01T18:00:00' } }
      }
    })
    await page.goto('/history')
    await expect(page.locator('.item', { hasText: 'You won the lottery!' })).toContainText(row)

    await page.locator('.item', { hasText: 'You won the lottery!' }).click()
    await expect(page.locator('.won-note')).toContainText(note)
    await expect(page.getByRole('link', { name: 'Pay for ticket' })).toHaveCount(pay ? 1 : 0)
    await expect(page.getByRole('link', { name: 'View ticket' })).toHaveCount(view ? 1 : 0)
    await expect(page.getByText('Congratulations!')).toHaveCount(badge ? 0 : 1)
    if (badge) await expect(page.locator('.status-badge')).toHaveText(badge)
  })
}
