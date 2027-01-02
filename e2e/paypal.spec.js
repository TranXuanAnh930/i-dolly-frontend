// Handover: paypal-cancel-page.md (#12, #27) and paypal-capture-failed.md (#31, #33).
import { test, expect } from '@playwright/test'
import { mockApi, users, apiError } from './support/mockApi'

const pendingOrder = { id: 'o-1', status: 'pending', created_at: '2026-11-10T10:00:00', items: [] }
const cancelledOrder = { ...pendingOrder, status: 'cancelled' }

// The orders store is fetched by the header on boot; the page under test
// must refetch it after the PayPal call so History isn't stale. The PayPal
// call is delayed so the boot fetch has finished first, as it would have
// in real life (the fan spent time on PayPal's site).
function ordersRefetchedAfter (api, key) {
  const [paypalCall] = api.callsTo(key)
  if (!paypalCall || !paypalCall.respondedAt) return false
  return api.callsTo('GET order/fetch_placed_order').some(call => call.at >= paypalCall.respondedAt)
}

test.describe('PayPal cancel page', () => {
  test('cancels the checkout and refreshes History', async ({ page }) => {
    let cancelled = false
    const api = await mockApi(page, {
      user: users.fan,
      routes: {
        'GET order/fetch_placed_order': () => ({ body: [cancelled ? cancelledOrder : pendingOrder] }),
        'POST payment/paypal/cancel/PG-123': () => {
          cancelled = true
          return { delay: 300, body: { status: 'cancelled', order_id: 'o-1', ticket_id: null } }
        }
      }
    })

    await page.goto('/payment/paypal/cancel?token=PG-123')
    await expect(page.getByRole('heading', { name: 'Payment cancelled' })).toBeVisible()
    await expect(page.getByText('nothing was charged and this checkout was cancelled. You can start over at any time.')).toBeVisible()
    await expect.poll(() => api.callsTo('POST payment/paypal/cancel/PG-123').length).toBe(1)
    await expect.poll(() => ordersRefetchedAfter(api, 'POST payment/paypal/cancel/PG-123')).toBe(true)
  })

  test('a payment that is already being taken is not called cancelled', async ({ page }) => {
    await mockApi(page, {
      user: users.fan,
      routes: { 'POST payment/paypal/cancel/PG-123': apiError(409, 'payment_in_progress', 'In progress') }
    })
    await page.goto('/payment/paypal/cancel?token=PG-123')
    await expect(page.getByRole('heading', { name: 'Your payment is being processed' })).toBeVisible()
    await expect(page.getByText('it wasn\'t cancelled', { exact: false })).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Payment cancelled' })).toHaveCount(0)
  })

  test('a 404 (already resolved, e.g. a reload) still shows the page without an error', async ({ page }) => {
    const api = await mockApi(page, {
      user: users.fan,
      routes: { 'POST payment/paypal/cancel/PG-123': apiError(404, 'not_found', 'Payment not found') }
    })
    await page.goto('/payment/paypal/cancel?token=PG-123')
    await expect(page.getByRole('heading', { name: 'Payment cancelled' })).toBeVisible()
    await expect.poll(() => api.callsTo('POST payment/paypal/cancel/PG-123').length).toBe(1)
    await expect(page.getByText('We couldn\'t find what you were looking for.')).toHaveCount(0)
    await expect(page.locator('.toast, [class*="toast"]').filter({ hasText: /not found|couldn't/i })).toHaveCount(0)
  })

  test('without a token it shows the page and calls nothing', async ({ page }) => {
    const api = await mockApi(page, { user: users.fan })
    await page.goto('/payment/paypal/cancel')
    await expect(page.getByRole('heading', { name: 'Payment cancelled' })).toBeVisible()
    expect(api.calls.filter(call => call.path.startsWith('payment/paypal/cancel'))).toHaveLength(0)
  })
})

test.describe('PayPal return page', () => {
  test('a failed capture shows the new note and refreshes History', async ({ page }) => {
    const api = await mockApi(page, {
      user: users.fan,
      routes: {
        'GET order/fetch_placed_order': { body: [pendingOrder] },
        'POST payment/paypal/capture/PG-9': { delay: 300, body: { status: 'failed', order_id: 'o-1', ticket_id: null } }
      }
    })
    await page.goto('/payment/paypal/return?token=PG-9&PayerID=X')
    await expect(page.getByRole('heading', { name: 'Payment couldn\'t be completed' })).toBeVisible()
    await expect(page.getByText('PayPal didn\'t confirm this payment, or the item is no longer available. Nothing was charged.')).toBeVisible()
    await expect.poll(() => ordersRefetchedAfter(api, 'POST payment/paypal/capture/PG-9')).toBe(true)
  })

  // PayPal hasn't given a definite answer, and doesn't while the page asks again.
  for (const [kind, body, statusKey, refetchKey] of [
    ['order', { status: 'pending', order_id: 'o-1', ticket_id: null, pg_order_id: 'PG-9' }, 'GET payment/status/order/o-1', 'GET order/fetch_placed_order'],
    ['ticket', { status: 'pending', order_id: null, ticket_id: 't-1', pg_order_id: 'PG-9' }, 'GET payment/status/ticket/t-1', 'GET tickets/mine']
  ]) {
    test(`a pending capture (${kind}) says it is processing, not that it failed`, async ({ page }) => {
      const api = await mockApi(page, {
        user: users.fan,
        routes: { 'POST payment/paypal/capture/PG-9': { delay: 300, body }, [statusKey]: { body } }
      })
      await page.goto('/payment/paypal/return?token=PG-9&PayerID=X')
      await expect(page.getByRole('heading', { name: 'Your payment is being processed' })).toBeVisible({ timeout: 15000 })
      expect(api.callsTo(statusKey)).toHaveLength(3)
      await expect(page.getByText('Please don\'t pay again; check History later.', { exact: false })).toBeVisible()
      await expect(page.getByRole('heading', { name: 'Payment couldn\'t be completed' })).toHaveCount(0)
      await expect(page.getByText('Nothing was charged.', { exact: false })).toHaveCount(0)
      await expect(page.getByRole('link', { name: 'View details' })).toBeVisible()
      const [capture] = api.callsTo('POST payment/paypal/capture/PG-9')
      await expect.poll(() => api.callsTo(refetchKey).some(call => call.at >= capture.respondedAt)).toBe(true)
    })
  }

  for (const [status, heading] of [['success', 'Payment successful!'], ['failed', 'Payment couldn\'t be completed']]) {
    test(`an answer that arrives while the page waits is shown (${status})`, async ({ page }) => {
      const payment = { order_id: 'o-1', ticket_id: null, pg_order_id: 'PG-9' }
      await mockApi(page, {
        user: users.fan,
        routes: {
          'POST payment/paypal/capture/PG-9': { body: { ...payment, status: 'pending' } },
          'GET payment/status/order/o-1': { body: { ...payment, status } }
        }
      })
      await page.goto('/payment/paypal/return?token=PG-9&PayerID=X')
      await expect(page.getByRole('heading', { name: heading })).toBeVisible({ timeout: 10000 })
    })
  }

  test('another payment for the same lottery win is not taken for this one', async ({ page }) => {
    const payment = { status: 'pending', order_id: null, ticket_id: 't-1', pg_order_id: 'PG-9' }
    await mockApi(page, {
      user: users.fan,
      routes: {
        'POST payment/paypal/capture/PG-9': { body: payment },
        'GET payment/status/ticket/t-1': { body: { ...payment, status: 'cancelled', pg_order_id: 'PG-OLD' } }
      }
    })
    await page.goto('/payment/paypal/return?token=PG-9&PayerID=X')
    await expect(page.getByRole('heading', { name: 'Your payment is being processed' })).toBeVisible({ timeout: 15000 })
  })

  test('a payment that was never approved says nothing was charged', async ({ page }) => {
    await mockApi(page, {
      user: users.fan,
      routes: { 'POST payment/paypal/capture/PG-9': apiError(409, 'payment_not_approved', 'Not approved') }
    })
    await page.goto('/payment/paypal/return?token=PG-9&PayerID=X')
    await expect(page.getByText('This payment wasn\'t approved on PayPal, so nothing was charged.', { exact: false })).toBeVisible()
  })

  test('a successful capture still refreshes History', async ({ page }) => {
    const api = await mockApi(page, {
      user: users.fan,
      routes: {
        'POST payment/paypal/capture/PG-9': { delay: 300, body: { status: 'success', order_id: 'o-1', ticket_id: null } }
      }
    })
    await page.goto('/payment/paypal/return?token=PG-9&PayerID=X')
    await expect(page.getByRole('link', { name: 'View details' })).toBeVisible()
    await expect.poll(() => ordersRefetchedAfter(api, 'POST payment/paypal/capture/PG-9')).toBe(true)
  })
})
