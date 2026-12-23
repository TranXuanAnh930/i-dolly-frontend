// What an account may do, from GET /profile/me's `permissions` (backend
// docs/api-spec.md §0 has the matrix). Staff UI is shown from these, not from
// role strings; the account type (`role`) still decides fan-vs-staff things
// like buying, and which console (manager or admin) a staff account uses.

export const P = Object.freeze({
  consoleRead: 'console.read',
  buyerRead: 'buyer.read',
  talentManage: 'talent.manage',
  eventManage: 'event.manage',
  lotteryDraw: 'lottery.draw',
  productManage: 'product.manage',
  orderFulfil: 'order.fulfil',
  membersManage: 'members.manage',
  auditRead: 'audit.read',
  lookupManage: 'lookup.manage',
  platformCompanies: 'platform.companies',
  platformUsers: 'platform.users',
  platformCatalog: 'platform.catalog',
  platformTickets: 'platform.tickets',
  platformOrders: 'platform.orders'
})

const EDITOR = [P.consoleRead, P.buyerRead, P.talentManage, P.eventManage, P.lotteryDraw,
  P.productManage, P.orderFulfil, P.lookupManage]

// Only for a backend older than the permissions contract (no `permissions`
// in /profile/me): the same matrix, keyed by company role. A manager from
// such a backend has no company role either, and was an editor there.
const COMPANY_ROLE_PERMISSIONS: Record<string, string[]> = {
  owner: [...EDITOR, P.membersManage, P.auditRead],
  editor: EDITOR,
  viewer: [P.consoleRead]
}

/** The fields of GET /profile/me these checks read. */
export interface AccountLike {
  id?: string | null
  role?: string | null
  company_id?: string | null
  company_role?: string | null
  permissions?: string[] | null
}

export type Permission = typeof P[keyof typeof P]

export function permissionsOf (user: AccountLike | null | undefined): string[] {
  if (!user || !user.id) return []
  if (Array.isArray(user.permissions)) return user.permissions
  if (user.role === 'admin') return Object.values(P)
  if (user.role === 'manager' && user.company_id) return COMPANY_ROLE_PERMISSIONS[user.company_role || 'editor'] || []
  return []
}

export function can (user: AccountLike | null | undefined, permission: Permission): boolean {
  return permissionsOf(user).includes(permission)
}

// A manager or admin account, whatever it may do right now (a deactivated
// company's manager holds no permission but is still not a fan).
export function isStaffAccount (user: AccountLike | null | undefined): boolean {
  return !!user && (user.role === 'manager' || user.role === 'admin')
}

// Where a staff account belongs: an admin's console, a manager's console when
// they may read it, and otherwise the page explaining why they can't (no
// company, or a deactivated one). Anyone else: the storefront.
export function staffHomeFor (user: AccountLike | null | undefined): { name: string } {
  if (!user || !user.id) return { name: 'events' }
  if (user.role === 'admin') return { name: 'console-companies' }
  if (user.role === 'manager') return can(user, P.consoleRead) ? { name: 'console-events' } : { name: 'console-unavailable' }
  return { name: 'events' }
}
