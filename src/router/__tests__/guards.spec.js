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
const ORDERS = route('manager-orders', { roles: ['manager'], permission: 'buyer.read' })
const EVENTS = route('manager-events', { roles: ['manager'], permission: 'console.read' })
const EDIT_IDOL = route('manager-idols-edit', { roles: ['manager'], permission: 'talent.manage' })
const COMPANIES = route('admin-companies', { roles: ['admin'], permission: 'platform.companies' })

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
    expect(guard(checkAccessMiddleware, ORDERS)).toEqual({ name: 'manager-events' })
    expect(guard(checkAccessMiddleware, EDIT_IDOL)).toEqual({ name: 'manager-events' })
    expect(guard(checkAccessMiddleware, EVENTS)).toBeUndefined()
  })

  it('sends a manager who may not use the console to the page saying why', () => {
    signIn({ role: 'manager', company_id: 'c-1', permissions: [], company: { is_active: false } })
    expect(guard(checkAccessMiddleware, EVENTS)).toEqual({ name: 'manager-unavailable' })
  })

  it('keeps each console to its account type', () => {
    signIn({ role: 'admin', permissions: [...EDITOR, 'platform.companies'] })
    expect(guard(checkAccessMiddleware, EVENTS)).toEqual({ name: 'events' })
    expect(guard(checkAccessMiddleware, COMPANIES)).toBeUndefined()
  })

  it('still sends a visitor without a session to login', () => {
    expect(guard(checkAccessMiddleware, ORDERS)).toEqual({ name: 'login' })
  })
})

describe('the staff home redirects', () => {
  beforeEach(() => setActivePinia(createPinia()))

  it('route a manager by what they may do', () => {
    signIn({ role: 'manager', company_id: 'c-1', permissions: ['console.read'] })
    expect(guard(redirectManagerHomeMiddleware, { name: 'events' })).toEqual({ name: 'manager-events' })
    signIn({ role: 'manager', company_id: null, permissions: [] })
    expect(guard(redirectManagerHomeMiddleware, { name: 'events' })).toEqual({ name: 'manager-unavailable' })
    expect(guard(redirectSettingsRootMiddleware, { name: 'settings-root' })).toEqual({ name: 'manager-unavailable' })
  })
})
