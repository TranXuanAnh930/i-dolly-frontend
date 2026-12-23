import { defineStore } from 'pinia'

import type { ApiError } from '@/services/apiError'
import { UsersService } from '@/services/auth/users.service'
import type { CurrentUser } from '@/types/api'
import { isStaffAccount, permissionsOf } from '@/utils/permissions'
import { useToastStore } from '../toast'

export const useUserStore = defineStore('user', {
  state: () => ({
    // No fields at all while signed out, so read `currentUser.id` to tell.
    currentUser: {} as Partial<CurrentUser>
  }),

  getters: {
    permissions: state => permissionsOf(state.currentUser),
    isStaff: state => isStaffAccount(state.currentUser)
  },

  actions: {
    // throwOnError: for a caller that handles the failure itself
    // (AuthService.restoreSession) instead of the default error toast.
    async getCurrent ({ throwOnError = false }: { throwOnError?: boolean } = {}): Promise<void> {
      try {
        const user = await UsersService.getCurrent()
        this.currentUser = user.data
      } catch (error) {
        if (throwOnError) throw error
        useToastStore().add({ type: 'error', message: (error as ApiError).message })
      }
    },
    setCurrentUser (userData: Partial<CurrentUser>): void {
      this.currentUser = userData
    }
  }
})
