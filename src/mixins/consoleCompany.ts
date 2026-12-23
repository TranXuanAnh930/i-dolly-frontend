import { defineComponent } from 'vue'

import { useCompaniesStore } from '@/store/members/companies'
import { useConsoleStore } from '@/store/console'

// The console's company context (one console for staff and admins): a staff
// account works on its own company; an admin picks one (ConsoleCompanyPicker)
// and the server's lists, which return every company to an admin, are
// narrowed to it here. `companyId` is '' while an admin hasn't picked.
export default defineComponent({
  computed: {
    picksCompany (): boolean {
      return this.$currentUser.role === 'admin'
    },
    companyId (): string {
      return this.picksCompany ? useConsoleStore().pickedCompanyId : (this.$currentUser.company_id || '')
    },
    companies () {
      return useCompaniesStore().companies
    }
  },

  created () {
    if (this.picksCompany) useCompaniesStore().fetchAll()
  },

  methods: {
    // Rows of the working company: all of them for staff (the server already
    // scoped them), the picked company's for an admin.
    ofCompany<T extends { company_id?: string | null }> (rows: T[]): T[] {
      return this.picksCompany ? rows.filter(row => row.company_id === this.companyId) : rows
    }
  }
})
