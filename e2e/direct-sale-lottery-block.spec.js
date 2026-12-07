// A fan with a pending or won lottery entry for a concert can't buy a direct-sale ticket for it
// (backend: lottery_entry_unresolved). The purchase page applies the same rule at tier selection.
import { test, expect } from '@playwright/test'
import { mockApi, users } from './support/mockApi'

const CONCERT_ID = 'concert-1'
const past = '2026-01-01T00:00:00Z'
const future = '2099-01-01T00:00:00Z'

const directTier = { id: 'tt-direct', concert_id: CONCERT_ID, tier: 'regular', sale_method: 'direct', price: 5000, total_quantity: 100, sold_quantity: 0 }
const lotteryTier = { id: 'tt-lottery', concert_id: CONCERT_ID, tier: 'vip', sale_method: 'lottery', price: 9000, total_quantity: 50, sold_quantity: 0 }

const detail = {
  concert: { id: CONCERT_ID, title: 'Test Concert', status: 'on_sale', event_datetime: '2099-01-01T18:00:00' },
  ticket_types: [directTier, lotteryTier],
  direct_sale_campaigns: [{ id: 'dc-1', ticket_type_id: directTier.id, status: 'open', sale_start_at: past, sale_end_at: future }],
  lottery_campaigns: [{ id: 'lc-1', ticket_type_id: lotteryTier.id, status: 'open', entry_start_at: past, entry_end_at: future }]
}

function entry (status, concertId = CONCERT_ID) {
  return {
    id: `entry-${status}`,
    campaign_id: 'lc-1',
    user_id: users.fan.id,
    status,
    created_at: past,
    drawn_at: null,
    campaign: { id: 'lc-1', ticket_type_id: lotteryTier.id, ticket_type: { ...lotteryTier, concert_id: concertId } }
  }
}

async function openPage (page, entries) {
  const api = await mockApi(page, {
    user: users.fan,
    routes: {
      [`GET concerts/${CONCERT_ID}/detail`]: { body: detail },
      'GET lottery_entries/mine': { body: entries }
    }
  })
  await page.goto(`/events/${CONCERT_ID}/seats`)
  await expect(page.getByText('Regular', { exact: false }).first()).toBeVisible()
  return api
}

const blockedText = 'You have a lottery entry for this show that\'s still pending or won'

for (const status of ['pending', 'won']) {
  test(`a ${status} entry blocks the direct-sale tier and links to the entry`, async ({ page }) => {
    await openPage(page, [entry(status)])
    await page.getByRole('radio').first().check()

    await expect(page.getByText(blockedText)).toBeVisible()
    await expect(page.getByRole('link', { name: /View your entry/ })).toHaveAttribute('href', `/history/lottery/entry-${status}`)
    await expect(page.getByRole('button', { name: 'Continue to payment →' })).toBeDisabled()
  })
}

test('the lottery tier stays selectable', async ({ page }) => {
  await openPage(page, [entry('pending')])
  await page.getByRole('radio').nth(1).check()

  await expect(page.getByText(blockedText)).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Apply for Lottery →' })).toBeEnabled()
})

test('a lost entry, or an entry for another concert, does not block', async ({ page }) => {
  await openPage(page, [entry('lost'), entry('pending', 'other-concert')])
  await page.getByRole('radio').first().check()

  await expect(page.getByText(blockedText)).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Continue to payment →' })).toBeEnabled()
})

test('arriving in-app after boot refetches the entries, so a stale "pending" does not block', async ({ page }) => {
  // The header loads the entries at boot (still pending); the draw happens; the fan then opens the
  // purchase page without a reload. The page must ask again and see the entry as lost.
  let drawn = false
  const api = await mockApi(page, {
    user: users.fan,
    routes: {
      [`GET concerts/${CONCERT_ID}/detail`]: { body: detail },
      'GET lottery_entries/mine': () => ({ body: [entry(drawn ? 'lost' : 'pending')] })
    }
  })
  await page.goto('/')
  await expect.poll(() => api.callsTo('GET lottery_entries/mine').length).toBe(1)
  drawn = true
  await page.evaluate(path => document.querySelector('#app').__vue_app__.config.globalProperties.$router.push(path), `/events/${CONCERT_ID}/seats`)
  await expect(page.getByText('Regular', { exact: false }).first()).toBeVisible()
  await page.getByRole('radio').first().check()

  await expect.poll(() => api.callsTo('GET lottery_entries/mine').length).toBe(2)
  await expect(page.getByText(blockedText)).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Continue to payment →' })).toBeEnabled()
})
