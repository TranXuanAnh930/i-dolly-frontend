import { defineStore } from 'pinia'

import type { ApiError } from '@/services/apiError'
import { NotificationService } from '@/services/account/notification.service'
import type { Notification } from '@/types/api'
import { useUserStore } from '../auth/user'

// api-spec.md §7's suggested range is 15-30s; 20s splits the difference.
const POLL_INTERVAL_MS = 20000

// Module-level, not store state — a setInterval id and a DOM event
// listener reference aren't plain reactive data, and Pinia is a singleton
// per app anyway, so there's only ever one poll loop to track.
let pollTimer: ReturnType<typeof setInterval> | null = null
let visibilityHandler: (() => void) | null = null

// Real notifications — short-polling since there's no WebSocket/SSE layer.
// Not actually fan-only server-side: managers get lottery_draw_triggered/
// _failed rows too (concert_service.notify_managers_of_draw_trigger/
// _failure), so this polls for manager/admin sessions as well, not just
// fan ones. Only GET /notifications/unread-count is actually polled; the
// heavier GET /notifications/mine is fetched only when that count goes up,
// never on every tick.
export const useNotificationStore = defineStore('notifications', {
  state: () => ({
    items: [] as Notification[],
    unreadCount: 0,
    loading: false,
    error: null as string | null
  }),

  getters: {
    sorted (state): Notification[] {
      return [...state.items].sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
    }
  },

  actions: {
    // The cheap poll target — see startPolling(). Escalates to fetchMine()
    // only when the count actually increased, per the spec's "only fetch
    // the heavier endpoint when the count goes up."
    async pollUnreadCount (): Promise<void> {
      const user = useUserStore().currentUser
      if (!user.id) return
      try {
        const previous = this.unreadCount
        const response = await NotificationService.getUnreadCount()
        this.unreadCount = response.data.count
        if (this.unreadCount > previous) await this.fetchMine()
      } catch (caught) {
        const error = caught as ApiError
        // Background polling stays silent: a 429 just means this cadence
        // overlapped another tab's (not a real error per api-spec.md §7),
        // and a network error (offline, cold start) fixes itself by the
        // next tick.
        if (error.code === 'rate_limited' || error.isNetworkError) return
        this.error = error.message
      }
    },

    async fetchMine (): Promise<void> {
      this.loading = true
      try {
        const response = await NotificationService.getMine()
        this.items = response.data
      } catch (error) {
        this.error = (error as ApiError).message
      } finally {
        this.loading = false
      }
    },

    async markRead (id: string): Promise<void> {
      try {
        const response = await NotificationService.markRead(id)
        const index = this.items.findIndex(item => item.id === id)
        const previous = this.items[index]
        if (previous) this.items[index] = response.data
        if (previous && !previous.is_read) this.unreadCount = Math.max(0, this.unreadCount - 1)
      } catch (error) {
        this.error = (error as ApiError).message
      }
    },

    async markAllRead (): Promise<void> {
      try {
        await NotificationService.markAllRead()
        this.items = this.items.map(item => ({ ...item, is_read: true }))
        this.unreadCount = 0
      } catch (error) {
        this.error = (error as ApiError).message
      }
    },

    // Called once from Header.vue (mounted for the whole session) on app
    // boot if already logged in, and again on an interactive login. Fires
    // an immediate poll rather than waiting out the first interval, then
    // pauses/resumes around tab visibility so a backgrounded tab isn't
    // still hitting the server every 20s (api-spec.md §7).
    startPolling (): void {
      const user = useUserStore().currentUser
      if (!user.id) return
      this.stopPolling()
      this.pollUnreadCount()
      pollTimer = setInterval(() => this.pollUnreadCount(), POLL_INTERVAL_MS)
      visibilityHandler = () => {
        if (document.hidden) {
          if (pollTimer) {
            clearInterval(pollTimer)
            pollTimer = null
          }
        } else if (!pollTimer) {
          this.pollUnreadCount()
          pollTimer = setInterval(() => this.pollUnreadCount(), POLL_INTERVAL_MS)
        }
      }
      document.addEventListener('visibilitychange', visibilityHandler)
    },

    stopPolling (): void {
      if (pollTimer) {
        clearInterval(pollTimer)
        pollTimer = null
      }
      if (visibilityHandler) {
        document.removeEventListener('visibilitychange', visibilityHandler)
        visibilityHandler = null
      }
    },

    clearOnLogout (): void {
      this.stopPolling()
      this.items = []
      this.unreadCount = 0
      this.error = null
    }
  }
})
