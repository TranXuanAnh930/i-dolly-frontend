<template>
  <div class="wrapper crud-page">
    <div class="page-head">
      <h2 class="page-head__title">{{ company ? $t('adminCompanyInvitations.titleFor', { company: company.name }) : $t('adminCompanyInvitations.title') }}</h2>
      <router-link :to="{ name: 'console-companies' }" class="head-link">&larr; {{ $t('adminCompanies.title') }}</router-link>
    </div>
    <p class="intro">{{ $t('adminCompanyInvitations.intro') }}</p>
    <InvitationsPanel :api="api" />
  </div>
</template>

<script>
import InvitationsPanel from '@/components/InvitationsPanel.vue'
import { AdminService } from '@/services/admin/admin.service'
import { useCompaniesStore } from '@/store/members/companies'

// Any company's invitations (platform.users): how a company gets its first
// owner, now that managers join by invitation instead of an admin setting
// their password.
export default {
  name: 'ConsoleCompanyInvitationsPage',

  components: { InvitationsPanel },

  props: {
    id: { type: String, required: true }
  },

  data () {
    const id = this.id
    return {
      api: {
        list: () => AdminService.getCompanyInvitations(id),
        invite: fields => AdminService.inviteToCompany(id, fields),
        resend: invitationId => AdminService.resendCompanyInvitation(id, invitationId),
        revoke: invitationId => AdminService.revokeCompanyInvitation(id, invitationId)
      }
    }
  },

  computed: {
    company () {
      return useCompaniesStore().companies.find(company => company.id === this.id) || null
    }
  },

  created () {
    useCompaniesStore().fetchAll()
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

.intro {
  font-family: $font-content;
  font-size: 14px;
  color: $color-font-main;
}
</style>
