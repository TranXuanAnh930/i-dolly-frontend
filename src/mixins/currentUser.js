import { useUserStore } from '@/store/auth/user'
import { can } from '@/utils/permissions'

export default {
  computed: {
    $currentUser () {
      return useUserStore().currentUser
    },
    // A manager or admin account (not a fan), whatever it may do right now.
    $isStaff () {
      return useUserStore().isStaff
    }
  },
  methods: {
    // Whether the signed-in account holds `permission` (utils/permissions.js).
    $can (permission) {
      return can(useUserStore().currentUser, permission)
    }
  }
}
