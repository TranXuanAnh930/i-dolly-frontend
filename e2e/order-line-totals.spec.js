// Backend plans/integer-yen.md: tax is charged per line, so a line's price
// is line_total (what was charged), not the taxed unit price times quantity.
// 2 x ¥15 is charged ¥33, while 2 x with_tax(15) would read ¥34.
import { test, expect } from '@playwright/test'
import { mockApi, users } from './support/mockApi'

test('order details show what each line was charged, adding up to the total', async ({ page }) => {
  const order = {
    id: 'o-yen',
    status: 'confirmed',
    created_at: '2026-12-23T10:00:00',
    total_price: 33,
    shippingstatus: null,
    shippingaddress: null,
    items: [{ product_id: 'p-1', product_name: 'Sticker', quantity: 2, price: 17, line_total: 33 }]
  }
  await mockApi(page, {
    user: users.fan,
    routes: {
      'GET products/store-page': { body: { products: [], groups: [] } },
      'GET order/fetch_placed_order': { body: [order] }
    }
  })
  await page.goto('/history/orders/o-yen')
  await expect(page.locator('.line__price')).toHaveText(['¥33'])
  await expect(page.locator('.summary-row--total')).toContainText('¥33')
})
