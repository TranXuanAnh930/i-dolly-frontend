import { describe, it, expect } from 'vitest'

import { P, can, isStaffAccount, permissionsOf, staffHomeFor } from '../permissions'

// The backend's matrix (docs/api-spec.md §0 there), as /profile/me lists it.
const EDITOR = ['console.read', 'buyer.read', 'talent.manage', 'event.manage', 'lottery.draw', 'product.manage',
  'order.fulfil', 'lookup.manage']
const OWNER = [...EDITOR, 'members.manage', 'audit.read']

function manager (permissions, extra = {}) {
  return { id: 'u-m', role: 'manager', company_id: 'c-1', company_role: 'editor', permissions, ...extra }
}

describe('can', () => {
  it.each([
    ['owner', OWNER, ['members.manage', 'audit.read', 'buyer.read'], []],
    ['editor', EDITOR, ['buyer.read', 'talent.manage', 'lottery.draw'], ['members.manage', 'audit.read']],
    ['viewer', ['console.read'], ['console.read'], ['buyer.read', 'talent.manage', 'order.fulfil']]
  ])('follows /profile/me for a %s', (_, permissions, allowed, refused) => {
    const user = manager(permissions)
    allowed.forEach(permission => expect(can(user, permission)).toBe(true))
    refused.forEach(permission => expect(can(user, permission)).toBe(false))
  })

  it('gives a deactivated company\'s manager nothing', () => {
    const user = manager([], { company: { id: 'c-1', name: 'Nova', role: 'owner', is_active: false } })
    expect(can(user, P.consoleRead)).toBe(false)
  })

  it('gives nothing to a fan or to nobody', () => {
    expect(permissionsOf({ id: 'u-f', role: 'fan', permissions: [] })).toEqual([])
    expect(permissionsOf({ id: '', role: '' })).toEqual([])
    expect(permissionsOf({})).toEqual([])
  })
})

// A backend older than the permissions contract sends no `permissions`.
describe('permissionsOf without a permissions list', () => {
  it('treats a manager with a company as an editor', () => {
    expect(permissionsOf({ id: 'u-m', role: 'manager', company_id: 'c-1' })).toEqual(EDITOR)
  })

  it('follows the company role when there is one', () => {
    expect(permissionsOf({ id: 'u-m', role: 'manager', company_id: 'c-1', company_role: 'viewer' })).toEqual(['console.read'])
    expect(permissionsOf({ id: 'u-m', role: 'manager', company_id: 'c-1', company_role: 'owner' })).toEqual(OWNER)
  })

  it('gives an admin everything and a company-less manager nothing', () => {
    expect(permissionsOf({ id: 'u-a', role: 'admin' })).toEqual(Object.values(P))
    expect(permissionsOf({ id: 'u-m', role: 'manager', company_id: null })).toEqual([])
  })
})

describe('staffHomeFor', () => {
  it.each([
    ['an admin', { id: 'u-a', role: 'admin', permissions: Object.values(P) }, 'console-companies'],
    ['a viewer', manager(['console.read']), 'console-events'],
    ['a manager who may not use the console', manager([]), 'console-unavailable'],
    ['a fan', { id: 'u-f', role: 'fan', permissions: [] }, 'events'],
    ['nobody', { id: '' }, 'events']
  ])('sends %s to %s', (_, user, name) => {
    expect(staffHomeFor(user)).toEqual({ name })
  })
})

describe('isStaffAccount', () => {
  it('is the account type, whatever the account may do', () => {
    expect(isStaffAccount(manager([]))).toBe(true)
    expect(isStaffAccount({ role: 'admin' })).toBe(true)
    expect(isStaffAccount({ role: 'fan' })).toBe(false)
    expect(isStaffAccount(null)).toBe(false)
  })
})
