import { defineStore } from 'pinia'

import type { ApiError } from '@/services/apiError'
import { CompaniesService } from '@/services/members/companies.service'
import type { Company, Schemas } from '@/types/api'

// Admin-only: the Companies page and the console company picker. Nothing on
// the public side reads company data directly.
export const useCompaniesStore = defineStore('companies', {
  state: () => ({
    companies: [] as Company[],
    loading: false,
    loaded: false,
    error: null as string | null
  }),

  actions: {
    async fetchAll ({ force = false }: { force?: boolean } = {}): Promise<void> {
      if (this.loaded && !force) return
      this.loading = true
      this.error = null
      try {
        const response = await CompaniesService.getAllPublic()
        this.companies = response.data
        this.loaded = true
      } catch (error) {
        this.error = (error as ApiError).message
      } finally {
        this.loading = false
      }
    },

    async createCompany (fields: Schemas['ManagementCompanyCreate']): Promise<void> {
      await CompaniesService.create(fields)
      await this.fetchAll({ force: true })
    },
    async updateCompany (id: string, fields: Schemas['ManagementCompanyBase']): Promise<void> {
      await CompaniesService.update(id, fields)
      await this.fetchAll({ force: true })
    },
    async removeCompany (id: string): Promise<void> {
      await CompaniesService.remove(id)
      await this.fetchAll({ force: true })
    },
    async setActive (id: string, isActive: boolean): Promise<void> {
      await CompaniesService.setActive(id, isActive)
      await this.fetchAll({ force: true })
    }
  }
})
