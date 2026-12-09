import { describe, it, expect, beforeEach, vi } from 'vitest'
import { setActivePinia, createPinia } from 'pinia'

// The guards only read the user store and the route's meta; AuthService and
// the router instance are stubbed so no page component is imported.
vi.mock('@/services/auth/auth.service', () => ({ AuthService: {} }))
vi.mock('@/router', () => ({ default: {} }))

const { checkAccessMiddleware, redirectManagerHomeMiddleware, redirectSettingsRootMiddleware } = await import('../middlewares')
const { useUserStore } = await import('@/store/auth/user')

const EDITOR = ['console.read', 'buyer.read', 'talent.manage', 'event.manage', 'lottery.draw', 'product.manage',
  'order.fulfil', 'lookup.manage']

function route (name, meta) {
  return { name, matched: [{ meta: { isAuth: true, ...meta } }] }
}
const STAFF = ['manager', 'admin']
const ORDERS = route('console-orders', { roles: STAFF, permission: 'buyer.read' })
const EVENTS = route('console-events', { roles: STAFF, permission: 'console.read' })
const EDIT_IDOL = route('console-idols-edit', { roles: STAFF, permission: 'talent.manage' })
const COMPANIES = route('console-companies', { roles: STAFF, permission: 'platform.companies' })
const TEAM = route('console-team', { roles: STAFF, permission: 'members.manage', ownCompany: true })
const UNAVAILABLE = route('console-unavailable', { roles: ['manager'] })
const OWNER = [...EDITOR, 'members.manage', 'audit.read']
const ADMIN = [...OWNER, 'platform.companies', 'platform.users', 'platform.catalog']

function signIn (user) {
  useUserStore().setCurrentUser({ id: 'u-1', company_id: null, ...user })
}

function guard (fn, to) {
  const next = vi.fn()
  fn(to, {}, next)
  return next.mock.calls[0][0]
}

describe('checkAccessMiddleware', () => {
  beforeEach(() => setActivePinia(createPinia()))

  it('lets an editor reach a page their permissions allow', () => {
    signIn({ role: 'manager', company_id: 'c-1', permissions: EDITOR })
    expect(guard(checkAccessMiddleware, ORDERS)).toBeUndefined()
    expect(guard(checkAccessMiddleware, EDIT_IDOL)).toBeUndefined()
  })

  it('sends a viewer from the orders page and an edit form back to the console home', () => {
    signIn({ role: 'manager', company_id: 'c-1', permissions: ['console.read'] })
    expect(guard(checkAccessMiddleware, ORDERS)).toEqual({ name: 'console-events' })
    expect(guard(checkAccessMiddleware, EDIT_IDOL)).toEqual({ name: 'console-events' })
    expect(guard(checkAccessMiddleware, EVENTS)).toBeUndefined()
  })

  it('sends a manager who may not use the console to the page saying why', () => {
    signIn({ role: 'manager', company_id: 'c-1', permissions: [], company: { is_active: false } })
    expect(guard(checkAccessMiddleware, EVENTS)).toEqual({ name: 'console-unavailable' })
    expect(guard(checkAccessMiddleware, UNAVAILABLE)).toBeUndefined()
  })

  it('opens the one console to an admin, platform pages included', () => {
    signIn({ role: 'admin', permissions: ADMIN })
    expect(guard(checkAccessMiddleware, EVENTS)).toBeUndefined()
    expect(guard(checkAccessMiddleware, EDIT_IDOL)).toBeUndefined()
    expect(guard(checkAccessMiddleware, COMPANIES)).toBeUndefined()
  })

  it('keeps the platform pages to admins', () => {
    signIn({ role: 'manager', company_id: 'c-1', permissions: OWNER })
    expect(guard(checkAccessMiddleware, COMPANIES)).toEqual({ name: 'console-events' })
  })

  it('keeps the console to staff accounts', () => {
    signIn({ role: 'fan', permissions: [] })
    expect(guard(checkAccessMiddleware, EVENTS)).toEqual({ name: 'events' })
    signIn({ role: 'admin', permissions: ADMIN })
    expect(guard(checkAccessMiddleware, UNAVAILABLE)).toEqual({ name: 'events' })
  })

  it('opens an own-company page only to an account with a company', () => {
    signIn({ role: 'manager', company_id: 'c-1', permissions: OWNER })
    expect(guard(checkAccessMiddleware, TEAM)).toBeUndefined()
    signIn({ role: 'admin', permissions: ADMIN })
    expect(guard(checkAccessMiddleware, TEAM)).toEqual({ name: 'console-companies' })
  })

  it('never sends a refused page back to itself', () => {
    signIn({ role: 'admin', permissions: ['members.manage'] })
    expect(guard(checkAccessMiddleware, COMPANIES)).toEqual({ name: 'events' })
  })

  it('still sends a visitor without a session to login', () => {
    expect(guard(checkAccessMiddleware, ORDERS)).toEqual({ name: 'login' })
  })
})

describe('the staff home redirects', () => {
  beforeEach(() => setActivePinia(createPinia()))

  it('route a manager by what they may do', () => {
    signIn({ role: 'manager', company_id: 'c-1', permissions: ['console.read'] })
    expect(guard(redirectManagerHomeMiddleware, { name: 'events' })).toEqual({ name: 'console-events' })
    signIn({ role: 'manager', company_id: null, permissions: [] })
    expect(guard(redirectManagerHomeMiddleware, { name: 'events' })).toEqual({ name: 'console-unavailable' })
    expect(guard(redirectSettingsRootMiddleware, { name: 'settings-root' })).toEqual({ name: 'console-unavailable' })
    signIn({ role: 'admin', permissions: ADMIN })
    expect(guard(redirectSettingsRootMiddleware, { name: 'settings-root' })).toEqual({ name: 'console-companies' })
  })
})
