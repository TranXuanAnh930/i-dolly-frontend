<template>
  <div class="wrapper crud-page">
    <div class="page-head">
      <h2 class="page-head__title">{{ $t('auditLog.title') }}</h2>
    </div>
    <AuditLogTable :fetch-page="fetchPage" :companies="companiesStore.companies" />
  </div>
</template>

<script>
import AuditLogTable from '@/components/AuditLogTable.vue'
import { AdminService } from '@/services/admin/admin.service'
import { useCompaniesStore } from '@/store/members/companies'

// The whole audit log (platform.users): every company's events and the
// platform-wide ones, filterable by company.
export default {
  name: 'ConsoleAuditPage',

  components: { AuditLogTable },

  computed: {
    companiesStore () {
      return useCompaniesStore()
    }
  },

  created () {
    this.companiesStore.fetchAll()
  },

  methods: {
    fetchPage (params) {
      return AdminService.getAudit(params)
    }
  }
}
</script>

<style lang="scss" scoped>
.crud-page {
  display: flex;
  flex-direction: column;
  gap: 16px;
  padding: 24px 0 80px;

  @include media_mobile {
    padding: 20px 16px 80px;
  }
}

.page-head__title {
  font-family: $font-title;
  font-weight: 900;
  font-size: 22px;
  color: $color-ink;
}
</style>
