/**
 * toast notification store
 */
import { defineStore } from 'pinia'

export type ToastType = 'default' | 'success' | 'error'

export interface Toast {
  id: number
  message: string
  type: ToastType
  duration: number
}

export const useToastStore = defineStore('toast', {
  state: () => ({
    toastsList: [] as Toast[]
  }),

  actions: {
    add ({ message, type = 'default', duration = 5000 }: { message: string, type?: ToastType, duration?: number }): void {
      if (type === 'error') console.error(message)
      this.toastsList.push({ id: new Date().getTime(), message, type, duration })
    },
    remove (id: number): void {
      this.toastsList = this.toastsList.filter(toast => toast.id !== id)
    },
    clear (): void {
      this.toastsList = []
    }
  }
})
