// Handover: rbac-handoff.md / rbac-phase-3.md (backend RBAC redesign, F2).
import { test, expect } from '@playwright/test'
import { mockApi, users, apiError } from './support/mockApi'

// ─── the accept page (public) ──────────────────────────────────

const PREVIEW = { company_name: 'Nova Entertainment', email: 'new@example.com', company_role: 'viewer', expires_at: '2026-12-16T00:00:00Z' }

test.describe('accepting an invitation', () => {
  test('shows the company and role, creates the account, and goes to login with the email filled in', async ({ page }) => {
    const api = await mockApi(page, {
      routes: {
        'GET invitations/preview': { body: PREVIEW },
        'POST invitations/accept': { status: 201, body: { id: 'u-new', role: 'manager', company_role: 'viewer', email: PREVIEW.email } }
      }
    })
    await page.goto('/invite/accept?token=tok-1')

    await expect(page.getByRole('heading', { name: 'Join Nova Entertainment' })).toBeVisible()
    await expect(page.getByText('invited as Viewer')).toBeVisible()
    await expect(page.locator('#email')).toHaveValue('new@example.com')
    await page.locator('#name').fill('New Viewer')
    await page.locator('#password').fill('secret123')
    await page.locator('#confirm').fill('secret123')
    await page.getByRole('button', { name: 'Create my account' }).click()

    await expect(page).toHaveURL(/\/login\?email=new(%40|@)example\.com$/)
    await expect(page.locator('input[type="email"], input#email').first()).toHaveValue('new@example.com')
    expect(api.callsTo('GET invitations/preview')[0].query).toEqual({ token: 'tok-1' })
    expect(api.callsTo('POST invitations/accept')[0].body).toEqual({ token: 'tok-1', name: 'New Viewer', password: 'secret123' })
  })

  test('an invalid or used link says so instead of showing the form', async ({ page }) => {
    await mockApi(page, { routes: { 'GET invitations/preview': apiError(400, 'invitation_invalid') } })
    await page.goto('/invite/accept?token=gone')

    await expect(page.getByRole('heading', { name: 'This invitation can\'t be used' })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Create my account' })).toHaveCount(0)
  })

  test('no token at all never calls the API', async ({ page }) => {
    const api = await mockApi(page)
    await page.goto('/invite/accept')

    await expect(page.getByRole('heading', { name: 'This invitation can\'t be used' })).toBeVisible()
    expect(api.callsTo('GET invitations/preview')).toHaveLength(0)
  })

  test('an email that already has an account ends on its own message', async ({ page }) => {
    await mockApi(page, {
      routes: { 'GET invitations/preview': { body: PREVIEW }, 'POST invitations/accept': apiError(409, 'email_in_use') }
    })
    await page.goto('/invite/accept?token=tok-1')
    await page.locator('#name').fill('Someone')
    await page.locator('#password').fill('secret123')
    await page.locator('#confirm').fill('secret123')
    await page.getByRole('button', { name: 'Create my account' }).click()

    await expect(page.getByRole('heading', { name: 'You already have an account' })).toBeVisible()
  })
})

// ─── the team page (owners) ────────────────────────────────────

// A small stateful backend for /companies/me/*.
function teamBackend ({ onPatch } = {}) {
  const members = [
    { id: 'u-owner', name: 'Owner Tester', email: 'owner@example.com', company_role: 'owner', is_active: true, created_at: '2026-12-01T00:00:00Z' },
    { id: 'u-ed', name: 'Eddie', email: 'eddie@example.com', company_role: 'editor', is_active: true, created_at: '2026-12-02T00:00:00Z' }
  ]
  let invitations = [
    { id: 'i-1', email: 'old@example.com', company_role: 'viewer', expires_at: '2026-12-01T00:00:00Z', is_expired: true, created_at: '2026-11-24T00:00:00Z' }
  ]
  let next = 2
  return {
    members,
    routes: {
      'GET companies/me/members': () => ({ body: members.map(m => ({ ...m })) }),
      'PATCH companies/me/members/*': call => {
        if (onPatch) { const answer = onPatch(call); if (answer) return answer }
        members.find(m => m.id === call.path.split('/').pop()).company_role = call.body.company_role
        return { body: {} }
      },
      'DELETE companies/me/members/*': call => {
        members.find(m => m.id === call.path.split('/').pop()).is_active = false
        return { body: {} }
      },
      'GET companies/me/invitations': () => ({ body: invitations.map(i => ({ ...i })) }),
      'POST companies/me/invitations': call => {
        if (invitations.some(i => i.email === call.body.email)) return apiError(409, 'invitation_pending')
        invitations = [{ id: `i-${next++}`, email: call.body.email, company_role: call.body.company_role, expires_at: '2026-12-16T00:00:00Z', is_expired: false }, ...invitations]
        return { status: 201, body: invitations[0] }
      },
      'POST companies/me/invitations/*': call => {
        const old = invitations.find(i => i.id === call.path.split('/')[3])
        invitations = [{ ...old, id: `i-${next++}`, is_expired: false, expires_at: '2026-12-16T00:00:00Z' }, ...invitations.filter(i => i !== old)]
        return { body: invitations[0] }
      },
      'DELETE companies/me/invitations/*': call => {
        invitations = invitations.filter(i => i.id !== call.path.split('/').pop())
        return { body: { msg: 'Invitation revoked' } }
      }
    }
  }
}

const memberRow = (page, email) => page.locator(`tr[data-member="${email}"]`)
const invitationRow = (page, email) => page.locator(`tr[data-invitation="${email}"]`)

test.describe('the team page', () => {
  test('lists members and pending invitations, with an expired badge', async ({ page }) => {
    await mockApi(page, { user: users.owner, routes: teamBackend().routes })
    await page.goto('/console/team')

    await expect(memberRow(page, 'eddie@example.com')).toContainText('Eddie')
    await expect(memberRow(page, 'owner@example.com')).toContainText('(you)')
    await expect(invitationRow(page, 'old@example.com')).toContainText('Expired')
    await expect(page.locator('ul.menu').getByRole('link', { name: 'Team' })).toBeVisible()
  })

  test('invites, and a second live invitation for the same email is refused with its message', async ({ page }) => {
    const api = await mockApi(page, { user: users.owner, routes: teamBackend().routes })
    await page.goto('/console/team')

    await page.getByPlaceholder('name@example.com').fill('new@example.com')
    await page.locator('.invite-form').getByRole('combobox').selectOption('owner')
    await page.getByRole('button', { name: 'Invite' }).click()
    await expect(invitationRow(page, 'new@example.com')).toContainText('Owner')
    expect(api.callsTo('POST companies/me/invitations')[0].body).toEqual({ email: 'new@example.com', company_role: 'owner' })

    await page.getByPlaceholder('name@example.com').fill('new@example.com')
    await page.getByRole('button', { name: 'Invite' }).click()
    await expect(page.getByText('already has a pending invitation')).toBeVisible()
  })

  test('resends and revokes an invitation', async ({ page }) => {
    const api = await mockApi(page, { user: users.owner, routes: teamBackend().routes })
    await page.goto('/console/team')

    await invitationRow(page, 'old@example.com').getByRole('button', { name: 'Resend' }).click()
    await expect(invitationRow(page, 'old@example.com')).not.toContainText('Expired')
    expect(api.callsTo('POST companies/me/invitations/i-1/resend')).toHaveLength(1)

    page.once('dialog', dialog => dialog.accept())
    await invitationRow(page, 'old@example.com').getByRole('button', { name: 'Revoke' }).click()
    await expect(invitationRow(page, 'old@example.com')).toHaveCount(0)
  })

  test('changes a member\'s role, and shows the last-owner refusal with the role put back', async ({ page }) => {
    const backend = teamBackend({
      onPatch: call => (call.path.endsWith('u-owner') ? apiError(409, 'last_owner') : null)
    })
    const api = await mockApi(page, { user: users.owner, routes: backend.routes })
    await page.goto('/console/team')

    await memberRow(page, 'eddie@example.com').getByRole('combobox').selectOption('viewer')
    await expect.poll(() => api.callsTo('PATCH companies/me/members/u-ed').length).toBe(1)
    expect(api.callsTo('PATCH companies/me/members/u-ed')[0].body).toEqual({ company_role: 'viewer' })

    await memberRow(page, 'owner@example.com').getByRole('combobox').selectOption('editor')
    await expect(page.getByText('Name another owner first')).toBeVisible()
    await expect(memberRow(page, 'owner@example.com').getByRole('combobox')).toHaveValue('owner')
  })

  test('removing a member asks first and leaves them listed as removed', async ({ page }) => {
    const api = await mockApi(page, { user: users.owner, routes: teamBackend().routes })
    await page.goto('/console/team')

    let question = ''
    page.once('dialog', dialog => { question = dialog.message(); dialog.accept() })
    await memberRow(page, 'eddie@example.com').getByRole('button', { name: 'Remove' }).click()

    await expect(memberRow(page, 'eddie@example.com')).toContainText('Removed')
    await expect(memberRow(page, 'eddie@example.com').getByRole('combobox')).toHaveCount(0)
    expect(question).toContain('Remove Eddie from the team?')
    expect(api.callsTo('DELETE companies/me/members/u-ed')).toHaveLength(1)
  })

  test('an owner stepping down leaves the page for the console', async ({ page }) => {
    let demoted = false
    const backend = teamBackend({ onPatch: () => { demoted = true; return { body: {} } } })
    const editorSelf = { ...users.owner, company_role: 'editor', company: { ...users.owner.company, role: 'editor' }, permissions: users.manager.permissions }
    await mockApi(page, {
      user: users.owner,
      routes: {
        ...backend.routes,
        'GET profile/me': () => ({ body: demoted ? editorSelf : users.owner }),
        'GET concerts/manager-events-page': { body: { concerts: [], venues: [] } }
      }
    })
    await page.goto('/console/team')
    await memberRow(page, 'owner@example.com').getByRole('combobox').selectOption('editor')

    await expect(page).toHaveURL(/\/console\/events$/)
    await expect(page.locator('ul.menu').getByRole('link', { name: 'Team' })).toHaveCount(0)
  })

  test('an editor has no Team link and can\'t open the page', async ({ page }) => {
    await mockApi(page, { user: users.manager, routes: { 'GET concerts/manager-events-page': { body: { concerts: [], venues: [] } } } })
    await page.goto('/console/team')

    await expect(page).toHaveURL(/\/console\/events$/)
    await expect(page.locator('ul.menu').getByRole('link', { name: 'Team' })).toHaveCount(0)
  })
})
