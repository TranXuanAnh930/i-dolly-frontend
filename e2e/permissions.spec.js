// Handover: rbac-handoff.md / rbac-phase-5.md (backend RBAC redesign, F1).
import { test, expect } from '@playwright/test'
import { mockApi, users } from './support/mockApi'

const productsPage = {
  'GET products/manager-products-page': {
    body: { products: [{ id: 'p-1', name: 'Lightstick', category: 'Merch', price: 2500, quantity: 10, image_url: null, is_active: true }] }
  }
}
const nav = page => page.locator('ul.menu')

test.describe('a viewer (console.read only)', () => {
  test('reads the products table with no way to change it', async ({ page }) => {
    await mockApi(page, { user: users.viewer, routes: productsPage })
    await page.goto('/console/products')

    const row = page.locator('tbody tr', { hasText: 'Lightstick' })
    await expect(row).toBeVisible()
    await expect(row.getByRole('link', { name: 'Sales' })).toBeVisible()
    await expect(row.getByRole('link', { name: 'Edit' })).toHaveCount(0)
    await expect(row.getByRole('button', { name: 'Deactivate' })).toHaveCount(0)
    await expect(page.getByRole('link', { name: 'Add product' })).toHaveCount(0)
  })

  test('has no Orders link, and a typed orders URL lands on the events console', async ({ page }) => {
    const api = await mockApi(page, { user: users.viewer, routes: { 'GET concerts/manager-events-page': { body: { concerts: [], venues: [] } } } })
    await page.goto('/console/orders')

    await expect(page).toHaveURL(/\/console\/events$/)
    await expect(nav(page).getByRole('link', { name: 'Products' })).toBeVisible()
    await expect(nav(page).getByRole('link', { name: 'Orders' })).toHaveCount(0)
    expect(api.callsTo('GET order/manager-orders-page')).toHaveLength(0)
  })
})

test('an editor keeps every action', async ({ page }) => {
  await mockApi(page, { user: users.manager, routes: productsPage })
  await page.goto('/console/products')

  const row = page.locator('tbody tr', { hasText: 'Lightstick' })
  await expect(row.getByRole('link', { name: 'Edit' })).toBeVisible()
  await expect(row.getByRole('button', { name: 'Deactivate' })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Add product' })).toBeVisible()
  await expect(nav(page).getByRole('link', { name: 'Orders' })).toBeVisible()
})

test('a deactivated company\'s manager sees why the console is closed', async ({ page }) => {
  const closed = { ...users.manager, permissions: [], company: { ...users.manager.company, is_active: false } }
  await mockApi(page, { user: closed })
  await page.goto('/console/events')

  await expect(page).toHaveURL(/\/console\/unavailable$/)
  await expect(page.getByRole('heading', { name: 'Your company\'s account is deactivated' })).toBeVisible()
  await expect(nav(page).getByRole('link', { name: 'Products' })).toHaveCount(0)
})
