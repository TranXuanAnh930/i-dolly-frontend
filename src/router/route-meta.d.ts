// What a route's `meta` may hold (router/routes.ts), read by the guards in router/middlewares.ts.
import 'vue-router'

import type { Schemas } from '@/types/api'
import type { Permission } from '@/utils/permissions'

declare module 'vue-router' {
  interface RouteMeta {
    /** Needs a signed-in account. */
    isAuth?: boolean
    /** Only these account types. */
    roles?: Schemas['UserRole'][]
    /** Hidden from these account types. */
    excludeRoles?: Schemas['UserRole'][]
    permission?: Permission
    /** About the account's own company, so it needs one. */
    ownCompany?: boolean
    /** i18n key of the browser tab title. */
    titleKey?: string
  }
}
