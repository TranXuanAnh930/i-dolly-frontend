import type { NavigationGuardNext, RouteLocationNormalized } from 'vue-router'

import { useUserStore } from '@/store/auth/user'
import { useAuthStore } from '@/store/auth/auth'
import { AuthService } from '@/services/auth/auth.service'
import { setRouteTitle } from '@/utils/pageTitle'
import { can, staffHomeFor } from '@/utils/permissions'

/**
 * Current user state initialization
 * @WARN Must be always first in middleware chain
 */
export async function initCurrentUserStateMiddleware (_to: RouteLocationNormalized, _from: RouteLocationNormalized, next: NavigationGuardNext): Promise<void> {
  const userStore = useUserStore()
  const currentUserId = userStore.currentUser.id

  // Skipped while a failed restore is still inside its wait (e.g. the
  // refresh rate limit's window) — trying again then would only spend
  // another request on the same 429.
  if (AuthService.hasRefreshToken() && !currentUserId && !useAuthStore().isSessionRestoreBackingOff()) {
    // Never throws: a rejected refresh token ends the session (-> login);
    // any other failure keeps it and is recorded in authStore.sessionRestore
    // (see checkAccessMiddleware). next() must always run — never calling
    // it leaves this navigation hanging forever, which renders as a
    // permanently blank <router-view> under a fine header.
    await AuthService.restoreSession()
  }
  next()
}

// A stored session that couldn't be loaded yet (rate limited, offline,
// server error) — the fan may well still be logged in, so this is not a
// logout.
function isRestoringSession (): boolean {
  return !useUserStore().currentUser.id && useAuthStore().sessionRestore.error !== null
}

/**
 * The old shared /settings entry point — sends a staff account to its
 * console home (staffHomeFor). Done as a guard (not a static `redirect:` on
 * the route) so it runs after initCurrentUserStateMiddleware and can rely
 * on currentUser.role actually being loaded, including on a hard reload.
 */
export function redirectSettingsRootMiddleware (to: RouteLocationNormalized, _from: RouteLocationNormalized, next: NavigationGuardNext): void {
  // No role yet while a session restore is pending: stay put (the layout
  // shows the reconnect notice) and route by role once it's loaded.
  const currentUser = useUserStore().currentUser
  if (to.name === 'settings-root' && currentUser.role) return next(staffHomeFor(currentUser))
  next()
}

/**
 * A manager landing on the fan-facing events page — a fresh tab reopening
 * the site (root "/" is an alias for it), a bookmark, or the header logo —
 * lands on their own events page instead. Scoped to this one route rather
 * than the whole fan-facing site, so a manager can still browse Members/
 * Groups/Store like any other visitor if they navigate there directly.
 */
export function redirectManagerHomeMiddleware (to: RouteLocationNormalized, _from: RouteLocationNormalized, next: NavigationGuardNext): void {
  const currentUser = useUserStore().currentUser
  if (to.name === 'events' && currentUser.role === 'manager') return next(staffHomeFor(currentUser))
  next()
}

/**
 * Check access to auth routes; to the console via `meta.roles` (staff
 * accounts only); to a console page via `meta.permission` (what the account
 * may do there, e.g. a viewer has no orders page) and `meta.ownCompany` (the
 * account's own company's team); and to fan-facing pages hidden from staff via
 * `meta.excludeRoles` (history/contact/about — the header hides those links
 * too, this just covers a typed URL or old bookmark).
 */
export function checkAccessMiddleware (to: RouteLocationNormalized, _from: RouteLocationNormalized, next: NavigationGuardNext): void {
  const currentUser = useUserStore().currentUser
  const isAuthRoute = to.matched.some(item => item.meta.isAuth)
  const requiredRoles = to.matched.flatMap(item => item.meta.roles || [])
  const requiredPermissions = to.matched.flatMap(item => item.meta.permission || [])
  const excludedRoles = to.matched.flatMap(item => item.meta.excludeRoles || [])

  // While a session restore is pending, let a route that needs a user
  // resolve anyway: AppLayout shows SessionRestoreNotice in place of the
  // page (so nothing on it runs without a user) until the session loads.
  if ((isAuthRoute || requiredRoles.length) && isRestoringSession()) return next()
  if (isAuthRoute && !currentUser.id) return next({ name: 'login' })
  if (requiredRoles.length && !(currentUser.role && requiredRoles.includes(currentUser.role))) return next({ name: 'events' })
  // Missing a permission: back to the console home, or to the page saying
  // why there's no console. Never to the page refused, so this can't loop.
  // An own-company page (team, activity) needs a company: an admin has none
  // and manages teams from Users and Companies instead.
  const needsOwnCompany = to.matched.some(item => item.meta.ownCompany)
  if (requiredPermissions.some(permission => !can(currentUser, permission)) || (needsOwnCompany && !currentUser.company_id)) {
    const home = staffHomeFor(currentUser)
    return next(home.name === to.name ? { name: 'events' } : home)
  }
  if (currentUser.role && excludedRoles.includes(currentUser.role)) return next(staffHomeFor(currentUser))
  next()
}

// meta.titleKey is an i18n key (pageTitle.*) rather than a finished string,
// so the tab title follows the language switcher — see utils/pageTitle.ts.
export function setPageTitleMiddleware (to: RouteLocationNormalized, _from: RouteLocationNormalized, next: NavigationGuardNext): void {
  const withTitle = to.matched.find(item => item.meta.titleKey)
  setRouteTitle(withTitle?.meta.titleKey)
  next()
}
