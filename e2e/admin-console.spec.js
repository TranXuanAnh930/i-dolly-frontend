// Handover: rbac-handoff.md / rbac-phase-3.md / rbac-phase-4.md (backend RBAC redesign, F3).
import { test, expect } from '@playwright/test'
import { mockApi, users, apiError } from './support/mockApi'

const COMPANIES = [
  { id: 'c-1', name: 'Nova Entertainment', description: null, contact_email: 'nova@example.com', is_active: true },
  { id: 'c-2', name: 'Kuroyuri Records', description: null, contact_email: null, is_active: false }
]
const nav = page => page.locator('ul.menu')

// ─── Admin › Users ─────────────────────────────────────────────

function usersBackend () {
  const rows = [
    { id: 'u-admin', name: 'Admin Tester', email: 'admin@example.com', role: 'admin', company_id: null, company_role: null, is_active: true },
    { id: 'u-ed', name: 'Eddie', email: 'eddie@example.com', role: 'manager', company_id: 'c-1', company_role: 'editor', is_active: true },
    { id: 'u-fan', name: 'Alex', email: 'alex@example.com', role: 'fan', company_id: null, company_role: null, is_active: true }
  ]
  return {
    'GET management_companies/all': { body: COMPANIES },
    'GET admin/users': call => {
      const q = (call.query.q || '').toLowerCase()
      const data = rows.filter(r => (!q || r.name.toLowerCase().includes(q) || r.email.includes(q)) &&
        (!call.query.role || r.role === call.query.role) && (!call.query.company_id || r.company_id === call.query.company_id))
      return { body: { page: Number(call.query.page || 1), limit: 20, count: data.length, data: data.map(r => ({ ...r })) } }
    },
    'PATCH admin/users/*': call => {
      const row = rows.find(r => r.id === call.path.split('/').pop())
      if (call.body.company_role === 'viewer' && row.id === 'u-ed') return apiError(409, 'last_owner')
      Object.assign(row, call.body)
      return { body: { ...row } }
    }
  }
}
const userRow = (page, email) => page.locator(`tr[data-user="${email}"]`)

test.describe('Admin › Users', () => {
  test('lists, searches and filters every account', async ({ page }) => {
    const api = await mockApi(page, { user: users.admin, routes: usersBackend() })
    await page.goto('/console/users')

    await expect(userRow(page, 'eddie@example.com')).toContainText('Nova Entertainment')
    await expect(userRow(page, 'eddie@example.com')).toContainText('Editor')
    await page.getByPlaceholder('Name or email').fill('ale')
    await expect(userRow(page, 'eddie@example.com')).toHaveCount(0)
    await expect(userRow(page, 'alex@example.com')).toBeVisible()
    await expect.poll(() => api.callsTo('GET admin/users').some(call => call.query.q === 'ale')).toBe(true)

    await page.getByPlaceholder('Name or email').fill('')
    await page.getByRole('combobox', { name: 'Account type' }).selectOption('manager')
    await expect(userRow(page, 'alex@example.com')).toHaveCount(0)
    await expect(userRow(page, 'eddie@example.com')).toBeVisible()
  })

  test('names an owner, deactivates after asking, and shows a refusal', async ({ page }) => {
    const api = await mockApi(page, { user: users.admin, routes: usersBackend() })
    await page.goto('/console/users')

    await userRow(page, 'eddie@example.com').getByRole('button', { name: 'Make Owner' }).click()
    await expect(userRow(page, 'eddie@example.com')).toContainText('Owner')
    expect(api.callsTo('PATCH admin/users/u-ed')[0].body).toEqual({ company_role: 'owner' })

    let question = ''
    page.once('dialog', dialog => { question = dialog.message(); dialog.accept() })
    await userRow(page, 'alex@example.com').getByRole('button', { name: 'Deactivate' }).click()
    await expect(userRow(page, 'alex@example.com')).toContainText('Inactive')
    expect(question).toContain('Deactivate Alex?')
    expect(api.callsTo('PATCH admin/users/u-fan')[0].body).toEqual({ is_active: false })

    await userRow(page, 'eddie@example.com').getByRole('button', { name: 'Make Viewer' }).click()
    await expect(page.getByText('Name another owner first')).toBeVisible()
  })

  test('offers the admin nothing that demotes or deactivates their own account', async ({ page }) => {
    await mockApi(page, { user: users.admin, routes: usersBackend() })
    await page.goto('/console/users')

    await expect(userRow(page, 'admin@example.com')).toBeVisible()
    await expect(userRow(page, 'admin@example.com').getByRole('button')).toHaveCount(0)
    await expect(nav(page).getByRole('link', { name: 'Users' })).toBeVisible()
  })
})

// ─── Admin › Companies ─────────────────────────────────────────

test.describe('Admin › Companies', () => {
  test('deactivates after asking and reactivates, with the state shown', async ({ page }) => {
    const rows = COMPANIES.map(c => ({ ...c }))
    const api = await mockApi(page, {
      user: users.admin,
      routes: {
        'GET management_companies/all': () => ({ body: rows.map(c => ({ ...c })) }),
        'PATCH management_companies/deactivate/*': call => { rows.find(c => c.id === call.path.split('/').pop()).is_active = false; return { body: {} } },
        'PATCH management_companies/activate/*': call => { rows.find(c => c.id === call.path.split('/').pop()).is_active = true; return { body: {} } }
      }
    })
    await page.goto('/console/companies')
    const row = name => page.locator(`tr[data-company="${name}"]`)

    await expect(row('Kuroyuri Records')).toContainText('Deactivated')
    page.once('dialog', dialog => dialog.accept())
    await row('Nova Entertainment').getByRole('button', { name: 'Deactivate' }).click()
    await expect(row('Nova Entertainment')).toContainText('Deactivated')
    await row('Kuroyuri Records').getByRole('button', { name: 'Reactivate' }).click()
    await expect(row('Kuroyuri Records')).not.toContainText('Deactivated')
    expect(api.callsTo('PATCH management_companies/deactivate/c-1')).toHaveLength(1)
    expect(api.callsTo('PATCH management_companies/activate/c-2')).toHaveLength(1)

    // Managers join by invitation now: no "manager account" form, an Invitations link instead.
    await expect(page.getByRole('link', { name: /manager account/i })).toHaveCount(0)
    await expect(row('Nova Entertainment').getByRole('link', { name: 'Invitations' })).toHaveAttribute('href', '/console/companies/c-1/invitations')
  })

  test('invites a company\'s first owner', async ({ page }) => {
    let invitations = []
    const api = await mockApi(page, {
      user: users.admin,
      routes: {
        'GET management_companies/all': { body: COMPANIES },
        'GET admin/companies/c-1/invitations': () => ({ body: invitations }),
        'POST admin/companies/c-1/invitations': call => {
          invitations = [{ id: 'i-1', email: call.body.email, company_role: call.body.company_role, expires_at: '2026-12-16T00:00:00Z', is_expired: false }]
          return { status: 201, body: invitations[0] }
        }
      }
    })
    await page.goto('/console/companies/c-1/invitations')

    await expect(page.getByRole('heading', { name: 'Invitations — Nova Entertainment' })).toBeVisible()
    await page.getByPlaceholder('name@example.com').fill('boss@example.com')
    await page.locator('.invite-form').getByRole('combobox').selectOption('owner')
    await page.getByRole('button', { name: 'Invite' }).click()
    await expect(page.locator('tr[data-invitation="boss@example.com"]')).toContainText('Owner')
    expect(api.callsTo('POST admin/companies/c-1/invitations')[0].body).toEqual({ email: 'boss@example.com', company_role: 'owner' })
  })
})

// ─── audit logs ────────────────────────────────────────────────

const EVENTS = [
  { id: 'e-1', occurred_at: '2026-12-09T10:00:00Z', actor_id: 'u-admin', actor_name: 'Admin Tester', action: 'member.role_changed', company_id: 'c-1', target_type: 'user', target_id: 'u-ed', changes: { company_role: { before: 'editor', after: 'owner' } } },
  { id: 'e-2', occurred_at: '2026-12-09T09:00:00Z', actor_id: 'u-gone', actor_name: null, action: 'user.deleted', company_id: 'c-1', target_type: 'user', target_id: 'u-gone', changes: { role: { before: 'manager', after: null } } },
  { id: 'e-3', occurred_at: '2026-12-09T08:00:00Z', actor_id: null, actor_name: null, action: 'order.status_overridden', company_id: null, target_type: 'order', target_id: 'o-1', changes: { shipping_status: { before: 'pending', after: 'shipped' } } }
]
const auditPage = call => {
  const data = EVENTS.filter(e => (!call.query.action || e.action === call.query.action) && (!call.query.company_id || e.company_id === call.query.company_id))
  return { body: { page: 1, limit: 20, count: data.length, data } }
}
const eventRow = (page, action) => page.locator(`tr[data-action="${action}"]`)

test.describe('audit logs', () => {
  test('an owner reads their company\'s activity with readable actions, actors and changes', async ({ page }) => {
    const api = await mockApi(page, {
      user: users.owner,
      routes: { 'GET companies/me/audit': auditPage, 'GET companies/me/members': { body: [] }, 'GET companies/me/invitations': { body: [] } }
    })
    await page.goto('/console/team')
    await page.getByRole('link', { name: 'Activity' }).click()

    await expect(page).toHaveURL(/\/console\/activity$/)
    await expect(eventRow(page, 'member.role_changed')).toContainText('Member role changed')
    await expect(eventRow(page, 'member.role_changed')).toContainText('Admin Tester')
    await expect(eventRow(page, 'member.role_changed')).toContainText('Company role: editor → owner')
    await expect(eventRow(page, 'user.deleted')).toContainText('Deleted account')
    await expect(eventRow(page, 'order.status_overridden')).toContainText('System')
    await expect(page.getByText('Events are kept for 90 days.')).toBeVisible()

    await page.getByRole('combobox', { name: 'Action' }).selectOption('user.deleted')
    await expect(eventRow(page, 'member.role_changed')).toHaveCount(0)
    expect(api.callsTo('GET companies/me/audit').some(call => call.query.action === 'user.deleted')).toBe(true)
  })

  test('an editor has no Activity page', async ({ page }) => {
    await mockApi(page, { user: users.manager, routes: { 'GET concerts/manager-events-page': { body: { concerts: [], venues: [] } } } })
    await page.goto('/console/activity')
    await expect(page).toHaveURL(/\/console\/events$/)
  })

  test('an admin reads the whole log with a company column and filter', async ({ page }) => {
    const api = await mockApi(page, {
      user: users.admin,
      routes: { 'GET admin/audit': auditPage, 'GET management_companies/all': { body: COMPANIES } }
    })
    await page.goto('/console/audit')

    await expect(eventRow(page, 'member.role_changed')).toContainText('Nova Entertainment')
    await expect(eventRow(page, 'order.status_overridden')).toContainText('Platform')
    await page.getByRole('combobox', { name: 'Company' }).selectOption('c-1')
    await expect(eventRow(page, 'order.status_overridden')).toHaveCount(0)
    expect(api.callsTo('GET admin/audit').some(call => call.query.company_id === 'c-1')).toBe(true)
    await expect(nav(page).getByRole('link', { name: 'Audit log' })).toBeVisible()
  })
})
