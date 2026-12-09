<template>
  <div class="wrapper crud-page">
    <div class="page-head">
      <h2 class="page-head__title">{{ $t('auditLog.activityTitle') }}</h2>
      <router-link :to="{ name: 'console-team' }" class="head-link">&larr; {{ $t('managerTeam.title') }}</router-link>
    </div>
    <AuditLogTable :fetch-page="fetchPage" />
  </div>
</template>

<script>
import AuditLogTable from '@/components/AuditLogTable.vue'
import { TeamService } from '@/services/members/team.service'

// The owner's company's audit log (audit.read), including what an admin did
// to it.
export default {
  name: 'ConsoleActivityPage',

  components: { AuditLogTable },

  methods: {
    fetchPage (params) {
      return TeamService.getAudit(params)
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

.page-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.page-head__title {
  font-family: $font-title;
  font-weight: 900;
  font-size: 22px;
  color: $color-ink;
}

.head-link {
  font-family: $font-content;
  font-weight: 700;
  font-size: 13px;
  color: $color-brand;
  text-decoration: none;
}
</style>
