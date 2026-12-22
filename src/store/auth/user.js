import { defineStore } from 'pinia'

import { UsersService } from '@/services/auth/users.service'
import { isStaffAccount, permissionsOf } from '@/utils/permissions'
import { useToastStore } from '../toast'

export const useUserStore = defineStore('user', {
  state: () => ({
    currentUser: {
      id: '',
      role: '',
      company_id: null,
      company_role: null,
      // {id, name, role, is_active} for a manager with a company (GET /profile/me)
      company: null,
      permissions: [],
      name: '',
      email: ''
    }
  }),

  getters: {
    permissions: state => permissionsOf(state.currentUser),
    isStaff: state => isStaffAccount(state.currentUser)
  },

  actions: {
    // throwOnError: for a caller that handles the failure itself
    // (AuthService.restoreSession) instead of the default error toast.
    async getCurrent ({ throwOnError = false } = {}) {
      try {
        const user = await UsersService.getCurrent()
        this.currentUser = user.data
      } catch (error) {
        if (throwOnError) throw error
        useToastStore().add({ type: 'error', message: error.message })
      }
    },
    setCurrentUser (userData) {
      this.currentUser = userData
    }
  }
})
