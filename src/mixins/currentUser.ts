import { useUserStore } from '@/store/auth/user'
import type { CurrentUser } from '@/types/api'
import { can } from '@/utils/permissions'
import type { Permission } from '@/utils/permissions'

export default {
  computed: {
    $currentUser (): Partial<CurrentUser> {
      return useUserStore().currentUser
    },
    // A manager or admin account (not a fan), whatever it may do right now.
    $isStaff (): boolean {
      return useUserStore().isStaff
    }
  },
  methods: {
    // Whether the signed-in account holds `permission` (utils/permissions.ts).
    $can (permission: Permission): boolean {
      return can(useUserStore().currentUser, permission)
    }
  }
}
