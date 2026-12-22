import { defineStore } from 'pinia'

const STORAGE_KEY = 'i-dolly-console-company'

function stored () {
  try { return sessionStorage.getItem(STORAGE_KEY) || '' } catch { return '' }
}

// The company an admin works on in the console (staff work on their own;
// see mixins/consoleCompany.js). Kept for the tab's session, so it survives
// moving between console pages and a reload.
export const useConsoleStore = defineStore('console', {
  state: () => ({
    pickedCompanyId: stored()
  }),

  actions: {
    pickCompany (companyId) {
      this.pickedCompanyId = companyId || ''
      try {
        if (this.pickedCompanyId) sessionStorage.setItem(STORAGE_KEY, this.pickedCompanyId)
        else sessionStorage.removeItem(STORAGE_KEY)
      } catch { /* private mode: keep it in memory only */ }
    },
    clearOnLogout () {
      this.pickCompany('')
    }
  }
})
