import { test, expect } from '@playwright/test'
import { mockApi, users } from './support/mockApi'

// One console at /console/* for staff and admins: the old /manager/* and
// /admin/* URLs redirect, the header shows what the account may do, and an
// admin works on a company picked once for every console page.

const nav = page => page.locator('ul.menu')
const picker = page => page.getByRole('combobox', { name: 'Company' })

const COMPANIES = [
  { id: 'c-1', name: 'Nova Entertainment', is_active: true },
  { id: 'c-2', name: 'Lumen Music', is_active: true }
]
const idol = (id, name, companyId) => ({ id, name, company_id: companyId, group_id: null, hometown: null, is_active: true, profile_image_url: null })
const group = (id, name, companyId) => ({ id, name, company_id: companyId, debut_date: null, is_active: true })
const IDOLS = [idol('i-1', 'Aoi', 'c-1'), idol('i-2', 'Rin', 'c-2')]
const GROUPS = [group('g-1', 'Nova Stars', 'c-1'), group('g-2', 'Lumen Five', 'c-2')]

const adminRoutes = (extra = {}) => ({
  'GET management_companies/all': { body: COMPANIES },
  'GET idols/manager-idols-page': { body: { idols: IDOLS, groups: GROUPS } },
  'GET idols/manager-idol-form-page': { body: { idols: IDOLS, groups: GROUPS, colors: [] } },
  'GET groups/manager-groups-page': { body: { groups: GROUPS } },
  ...extra
})

test.describe('old console URLs', () => {
  test('a manager\'s /manager/* bookmark opens the same console page', async ({ page }) => {
    await mockApi(page, { user: users.manager, routes: { 'GET concerts/manager-events-page': { body: { concerts: [], venues: [] } } } })
    await page.goto('/manager/events')
    await expect(page).toHaveURL(/\/console\/events$/)
    await expect(page.getByRole('heading', { name: 'Events' })).toBeVisible()
  })

  test('an admin\'s /admin/* bookmark keeps its path and query', async ({ page }) => {
    await mockApi(page, { user: users.admin, routes: adminRoutes() })
    await page.goto('/admin/idols?from=bookmark')
    await expect(page).toHaveURL(/\/console\/idols\?from=bookmark$/)
  })
})

test.describe('the console menu', () => {
  test('an admin gets the company pages and the platform pages in one menu, without Team', async ({ page }) => {
    await mockApi(page, { user: users.admin, routes: adminRoutes() })
    await page.goto('/console/idols')
    for (const name of ['Idols', 'Groups', 'Events', 'Products', 'Orders', 'Companies', 'Users', 'Audit log']) {
      await expect(nav(page).getByRole('link', { name, exact: true })).toBeVisible()
    }
    await expect(nav(page).getByRole('link', { name: 'Team' })).toHaveCount(0)
  })

  test('an owner gets Team and no platform pages; the platform URLs send them home', async ({ page }) => {
    await mockApi(page, { user: users.owner, routes: { 'GET concerts/manager-events-page': { body: { concerts: [], venues: [] } } } })
    await page.goto('/console/events')
    await expect(nav(page).getByRole('link', { name: 'Team' })).toBeVisible()
    for (const name of ['Companies', 'Users', 'Audit log']) {
      await expect(nav(page).getByRole('link', { name })).toHaveCount(0)
    }
    await page.goto('/console/companies')
    await expect(page).toHaveURL(/\/console\/events$/)
  })

  test('an admin has no own-company Team page', async ({ page }) => {
    await mockApi(page, { user: users.admin, routes: adminRoutes() })
    await page.goto('/console/team')
    await expect(page).toHaveURL(/\/console\/companies$/)
  })
})

test.describe('the events table', () => {
  const WINTER_ID = '6f1c2a3b-4d5e-4f60-8a7b-9c0d1e2f3a4b'
  const concert = (id, title, status) => ({ id, title, status, venue_id: 'v-1', company_id: 'c-1', event_datetime: '2027-01-10T10:00:00Z' })
  const routes = (calls = []) => ({
    'GET concerts/manager-events-page': { body: { concerts: [concert(WINTER_ID, 'Winter Live', 'scheduled'), concert('e-2', 'Old Show', 'cancelled')], venues: [{ id: 'v-1', name: 'Hall' }] } },
    'DELETE concerts/delete/*': call => { calls.push(call.path); return { body: { msg: 'ok' } } }
  })

  test('an editor cancels an event after confirming; a cancelled one offers no Cancel', async ({ page }) => {
    const deleted = []
    await mockApi(page, { user: users.manager, routes: routes(deleted) })
    await page.goto('/console/events')
    const row = title => page.locator('tbody tr', { hasText: title })
    await expect(row('Old Show').getByRole('button', { name: 'Cancel event' })).toHaveCount(0)
    const asked = []
    page.once('dialog', dialog => { asked.push(dialog.message()); dialog.accept() })
    await row('Winter Live').getByRole('button', { name: 'Cancel event' }).click()
    await expect.poll(() => deleted).toEqual([`concerts/delete/${WINTER_ID}`])
    expect(asked[0]).toContain('Cancel "Winter Live"?')
  })

  test('a viewer gets no Cancel', async ({ page }) => {
    await mockApi(page, { user: users.viewer, routes: routes() })
    await page.goto('/console/events')
    await expect(page.locator('tbody tr', { hasText: 'Winter Live' })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Cancel event' })).toHaveCount(0)
  })
})

test.describe('the admin\'s working company', () => {
  test('a manager has no picker and sees the rows the server scoped', async ({ page }) => {
    await mockApi(page, { user: users.manager, routes: adminRoutes() })
    await page.goto('/console/idols')
    await expect(picker(page)).toHaveCount(0)
    await expect(page.getByRole('cell', { name: 'Aoi' })).toBeVisible()
    await expect(page.getByRole('link', { name: '+ Add idol' })).toBeVisible()
  })

  test('is picked once and holds across pages', async ({ page }) => {
    await mockApi(page, { user: users.admin, routes: adminRoutes() })
    await page.goto('/console/idols')
    await expect(page.getByText('Select a company above to manage its idols.')).toBeVisible()
    await expect(page.getByRole('link', { name: '+ Add idol' })).toHaveCount(0)

    await picker(page).selectOption('c-2')
    await expect(page.getByRole('cell', { name: 'Rin' })).toBeVisible()
    await expect(page.getByRole('cell', { name: 'Aoi' })).toHaveCount(0)

    await nav(page).getByRole('link', { name: 'Groups', exact: true }).click()
    // The route change fades the Idols page out while Groups fades in, so both pickers are on
    // the page for a moment: wait for the old one to go.
    await expect(picker(page)).toHaveCount(1)
    await expect(picker(page)).toHaveValue('c-2')
    await expect(page.getByRole('cell', { name: 'Lumen Five' })).toBeVisible()
    await expect(page.getByRole('cell', { name: 'Nova Stars' })).toHaveCount(0)

    await page.reload()
    await expect(picker(page)).toHaveValue('c-2')
  })

  test('creates an idol in the picked company, offering only its groups', async ({ page }) => {
    const api = await mockApi(page, { user: users.admin, routes: adminRoutes({ 'POST idols/add': { body: { msg: 'ok' } } }) })
    await page.goto('/console/idols')
    await picker(page).selectOption('c-2')
    await page.getByRole('link', { name: '+ Add idol' }).click()

    await expect(page).toHaveURL(/\/console\/idols\/new$/)
    const groupSelect = page.getByRole('combobox', { name: 'Group' })
    await expect(groupSelect.locator('option')).toHaveText(['None', 'Lumen Five'])
    await page.getByRole('textbox', { name: 'Name' }).fill('Mei')
    await page.getByRole('button', { name: 'Save' }).click()

    await expect(page).toHaveURL(/\/console\/idols$/)
    const body = api.callsTo('POST idols/add')[0].body
    expect(body).toMatch(/name="company_id"\r\n\r\nc-2\r\n/)
  })

  test('lists every product until a company is picked, then that company\'s with the platform\'s', async ({ page }) => {
    const api = await mockApi(page, {
      user: users.admin,
      routes: adminRoutes({ 'GET products/manager-products-page': { body: { products: [] } } })
    })
    await page.goto('/console/products')
    await expect.poll(() => api.callsTo('GET products/manager-products-page').length).toBe(1)
    expect(api.callsTo('GET products/manager-products-page')[0].query).toEqual({})

    await picker(page).selectOption('c-1')
    await expect.poll(() => api.callsTo('GET products/manager-products-page').length).toBe(2)
    expect(api.callsTo('GET products/manager-products-page')[1].query).toEqual({ company_id: 'c-1' })
  })

  test('narrows the orders to the picked company', async ({ page }) => {
    const api = await mockApi(page, {
      user: users.admin,
      routes: adminRoutes({ 'GET order/manager-orders-page': { body: { page: 1, limit: 10, count: 0, data: [] } } })
    })
    await page.goto('/console/orders')
    await expect.poll(() => api.callsTo('GET order/manager-orders-page').length).toBe(1)
    expect(api.callsTo('GET order/manager-orders-page')[0].query.company_id).toBeUndefined()
    await picker(page).selectOption('c-2')
    await expect.poll(() => api.callsTo('GET order/manager-orders-page').length).toBe(2)
    expect(api.callsTo('GET order/manager-orders-page')[1].query).toEqual({ page: '1', limit: '10', company_id: 'c-2' })
  })

  test('an admin may create a platform product, with no company and no release details', async ({ page }) => {
    const api = await mockApi(page, {
      user: users.admin,
      routes: adminRoutes({
        'GET products/manager-product-form-page': { body: { products: [], categories: [{ id: 'cat-1', name: 'Merch' }], idols: IDOLS, groups: GROUPS, colors: [] } },
        'POST products/add_product': { body: { msg: 'ok' } }
      })
    })
    await page.goto('/console/products/new')
    await page.getByRole('textbox', { name: 'Name' }).fill('Tote bag')
    await page.getByRole('combobox', { name: 'Category' }).selectOption('cat-1')
    await page.getByRole('spinbutton', { name: 'Price' }).fill('1500')
    await page.getByRole('spinbutton', { name: 'Quantity' }).fill('20')
    await page.getByRole('textbox', { name: 'Description' }).fill('Canvas tote')

    await expect(page.getByText('Pick a company above to list its idols and groups.')).toBeVisible()
    await expect(page.getByRole('combobox', { name: 'Idol', exact: true }).locator('option')).toHaveText(['Select an idol…'])
    await page.getByRole('combobox', { name: 'Owner' }).selectOption('platform')
    await expect(page.getByRole('combobox', { name: 'Idol', exact: true })).toHaveCount(0)
    await expect(page.getByRole('textbox', { name: 'Edition' })).toHaveCount(0)
    await page.getByRole('button', { name: 'Save' }).click()

    await expect(page).toHaveURL(/\/console\/products$/)
    expect(api.callsTo('POST products/add_product')).toHaveLength(1)
    expect(api.callsTo('POST products/add_with_detail')).toHaveLength(0)
  })

  test('a manager is not offered a platform product', async ({ page }) => {
    await mockApi(page, {
      user: users.manager,
      routes: { 'GET products/manager-product-form-page': { body: { products: [], categories: [{ id: 'cat-1', name: 'Merch' }], idols: [IDOLS[0]], groups: [GROUPS[0]], colors: [] } } }
    })
    await page.goto('/console/products/new')
    await page.getByRole('combobox', { name: 'Category' }).selectOption('cat-1')
    await expect(page.getByRole('combobox', { name: 'Owner' }).locator('option')).toHaveText(['An idol', 'A group'])
    await expect(page.getByRole('combobox', { name: 'Idol', exact: true }).locator('option')).toHaveText(['Select an idol…', 'Aoi'])
  })
})
