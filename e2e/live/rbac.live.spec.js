// Live: the authorization redesign end to end (backend docs/frontend-tasks/rbac-handoff.md, F4).
// One new company per run: an admin invites its first owner, the owner invites a viewer, and the
// company is deactivated and reactivated. Serial: each test builds on the one before.
import { test, expect } from '@playwright/test'
import { api, apiLogin, latestInvitationLink, resetRateLimits, seeded, uiLogin, uniqueEmail } from './support/backend'

test.describe.configure({ mode: 'serial' })
test.beforeEach(() => resetRateLimits())

const company = { name: `E2E RBAC ${Date.now()}`, id: null }
const owner = { email: uniqueEmail('rbac-owner'), password: 'owner-pass-1' }
const viewer = { email: uniqueEmail('rbac-viewer'), password: 'viewer-pass-1' }
const menu = page => page.locator('ul.menu')

async function newPage (browser) {
  const context = await browser.newContext()
  return context.newPage()
}

test.beforeAll(async () => {
  const adminToken = await apiLogin(seeded.admin)
  const created = await api('POST', 'management_companies/add', { token: adminToken, json: { name: company.name } })
  expect(created.status).toBe(200)
  company.id = created.data.id
})

test('an admin invites the first owner, who joins through the email and lands in the console', async ({ browser }) => {
  const admin = await newPage(browser)
  await uiLogin(admin, seeded.admin)
  await admin.goto('/console/companies')
  await admin.locator(`tr[data-company="${company.name}"]`).getByRole('link', { name: 'Invitations' }).click()
  await expect(admin.getByRole('heading', { name: `Invitations — ${company.name}` })).toBeVisible()
  await admin.getByPlaceholder('name@example.com').fill(owner.email)
  await admin.locator('.invite-form').getByRole('combobox').selectOption('owner')
  await admin.getByRole('button', { name: 'Invite' }).click()
  await expect(admin.locator(`tr[data-invitation="${owner.email}"]`)).toContainText('Owner')

  // The invitee: the emailed link, the accept page, then login with the email filled in.
  const link = new URL(await latestInvitationLink(owner.email))
  const invitee = await newPage(browser)
  await invitee.goto(`${link.pathname}${link.search}`)
  await expect(invitee.getByRole('heading', { name: `Join ${company.name}` })).toBeVisible()
  await expect(invitee.getByText('invited as Owner')).toBeVisible()
  await invitee.locator('#name').fill('E2E Owner')
  await invitee.locator('#password').fill(owner.password)
  await invitee.locator('#confirm').fill(owner.password)
  await invitee.getByRole('button', { name: 'Create my account' }).click()

  await expect(invitee).toHaveURL(/\/login\?email=/)
  await expect(invitee.locator('#email')).toHaveValue(owner.email)
  await invitee.locator('input[autocomplete="current-password"]').fill(owner.password)
  await invitee.locator('button[type="submit"]').click()
  await expect(invitee).toHaveURL(/\/console\/events$/)
  await expect(menu(invitee).getByRole('link', { name: 'Team' })).toBeVisible()

  // The link worked once.
  expect((await api('GET', `invitations/preview?token=${link.searchParams.get('token')}`)).data.code).toBe('invitation_invalid')
})

test('the owner invites a viewer, who reads the console but sees no buyer and changes nothing', async ({ browser }) => {
  const ownerPage = await newPage(browser)
  await uiLogin(ownerPage, owner.email, owner.password)
  await ownerPage.goto('/console/team')
  await ownerPage.getByPlaceholder('name@example.com').fill(viewer.email)
  await ownerPage.locator('.invite-form').getByRole('combobox').selectOption('viewer')
  await ownerPage.getByRole('button', { name: 'Invite' }).click()
  await expect(ownerPage.locator(`tr[data-invitation="${viewer.email}"]`)).toContainText('Viewer')

  const token = new URL(await latestInvitationLink(viewer.email)).searchParams.get('token')
  const accepted = await api('POST', 'invitations/accept', { json: { token, name: 'E2E Viewer', password: viewer.password } })
  expect(accepted.status).toBe(201)

  // The API refuses a viewer the buyer data, naming the permission.
  const viewerToken = await apiLogin(viewer.email, viewer.password)
  const orders = await api('GET', 'order/manager-orders-page', { token: viewerToken })
  expect([orders.status, orders.data.code, orders.data.permission]).toEqual([403, 'forbidden', 'buyer.read'])

  const viewerPage = await newPage(browser)
  await uiLogin(viewerPage, viewer.email, viewer.password)
  await expect(viewerPage).toHaveURL(/\/console\/events$/)
  await expect(menu(viewerPage).getByRole('link', { name: 'Products' })).toBeVisible()
  await expect(menu(viewerPage).getByRole('link', { name: 'Orders' })).toHaveCount(0)
  await expect(menu(viewerPage).getByRole('link', { name: 'Team' })).toHaveCount(0)
  await expect(viewerPage.getByRole('link', { name: 'Add event' })).toHaveCount(0)
  await viewerPage.goto('/console/products')
  await expect(viewerPage.getByRole('link', { name: 'Add product' })).toHaveCount(0)
  await viewerPage.goto('/console/orders')
  await expect(viewerPage).toHaveURL(/\/console\/events$/)
})

test('the last owner can\'t step down while the viewer is on the team, and the activity log shows the team\'s history', async ({ browser }) => {
  const ownerPage = await newPage(browser)
  await uiLogin(ownerPage, owner.email, owner.password)
  await ownerPage.goto('/console/team')
  const ownRow = ownerPage.locator(`tr[data-member="${owner.email}"]`)
  await ownRow.getByRole('combobox').selectOption('editor')

  await expect(ownerPage.getByText('Name another owner first')).toBeVisible()
  await expect(ownRow.getByRole('combobox')).toHaveValue('owner')
  await expect(ownerPage.locator(`tr[data-member="${viewer.email}"]`)).toContainText('E2E Viewer')

  await ownerPage.getByRole('link', { name: 'Activity' }).click()
  await expect(ownerPage.locator('tr[data-action="invitation.accepted"]')).toHaveCount(2)
  await expect(ownerPage.locator('tr[data-action="invitation.sent"]').first()).toContainText('E2E Owner')
})

test('deactivating the company shows its staff why the console is closed; reactivating lets them back', async ({ browser }) => {
  const admin = await newPage(browser)
  await uiLogin(admin, seeded.admin)
  await admin.goto('/console/companies')
  const row = admin.locator(`tr[data-company="${company.name}"]`)
  admin.once('dialog', dialog => dialog.accept())
  await row.getByRole('button', { name: 'Deactivate' }).click()
  await expect(row).toContainText('Deactivated')

  const viewerPage = await newPage(browser)
  await viewerPage.goto('/login')
  await viewerPage.locator('#email').fill(viewer.email)
  await viewerPage.locator('input[autocomplete="current-password"]').fill(viewer.password)
  await viewerPage.locator('button[type="submit"]').click()
  await expect(viewerPage).toHaveURL(/\/console\/unavailable$/)
  await expect(viewerPage.getByRole('heading', { name: 'Your company\'s account is deactivated' })).toBeVisible()

  await row.getByRole('button', { name: 'Reactivate' }).click()
  await expect(row).not.toContainText('Deactivated')
  await viewerPage.reload()
  await viewerPage.goto('/console/events')
  await expect(viewerPage).toHaveURL(/\/console\/events$/)
})
