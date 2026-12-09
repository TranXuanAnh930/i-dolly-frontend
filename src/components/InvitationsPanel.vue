<template>
  <div class="invitations">
    <form class="invite-form" @submit.prevent="invite">
      <input v-model="inviteEmail" type="email" class="invite-form__email" :placeholder="$t('managerTeam.inviteEmailPlaceholder')" :aria-label="$t('common.email')" autocomplete="off">
      <select v-model="inviteRole" class="invite-form__role" :aria-label="$t('managerTeam.role')">
        <option v-for="role in roles" :key="role" :value="role">{{ $t(`companyRoles.${role}`) }}</option>
      </select>
      <button type="submit" class="invite-form__submit" :disabled="inviting">{{ inviting ? $t('common.saving') : $t('managerTeam.invite') }}</button>
    </form>
    <p class="form-error" v-if="error" :key="error">{{ error }}</p>

    <div class="table-card" v-if="invitations.length">
      <table class="table">
        <thead>
          <tr>
            <th>{{ $t('common.email') }}</th>
            <th>{{ $t('managerTeam.role') }}</th>
            <th>{{ $t('managerTeam.expires') }}</th>
            <th></th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="invitation in invitations" :key="invitation.id" :data-invitation="invitation.email">
            <td :data-label="$t('common.email')">{{ invitation.email }}</td>
            <td :data-label="$t('managerTeam.role')">{{ $t(`companyRoles.${invitation.company_role}`) }}</td>
            <td :data-label="$t('managerTeam.expires')">
              {{ expiryDate(invitation.expires_at) }}
              <span v-if="invitation.is_expired" class="status-badge">{{ $t('managerTeam.expired') }}</span>
            </td>
            <td class="actions">
              <button type="button" :disabled="busyId === invitation.id" @click="resend(invitation)">{{ $t('managerTeam.resend') }}</button>
              <button type="button" class="danger" :disabled="busyId === invitation.id" @click="revoke(invitation)">{{ $t('managerTeam.revoke') }}</button>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
    <p class="empty-note" v-else-if="!loading">{{ $t('managerTeam.noInvitations') }}</p>
  </div>
</template>

<script>
import { parseISO } from 'date-fns'

import { useToastStore } from '@/store/toast'
import { formatCalendarDate } from '@/utils/format'

// A company's pending invitations with the invite form: an owner's own
// (ConsoleTeamPage) or any company's for an admin (ConsoleCompanyInvitationsPage).
// `api` is { list(), invite({ email, companyRole }), resend(id), revoke(id) },
// each returning the service's promise.
export default {
  name: 'InvitationsPanel',

  props: {
    api: { type: Object, required: true }
  },

  data () {
    return {
      roles: ['owner', 'editor', 'viewer'],
      invitations: [],
      loading: true,
      error: '',
      busyId: null,
      inviteEmail: '',
      inviteRole: 'editor',
      inviting: false
    }
  },

  created () {
    this.load()
  },

  methods: {
    expiryDate (iso) {
      return formatCalendarDate(parseISO(iso))
    },

    async load () {
      this.loading = true
      try {
        this.invitations = (await this.api.list()).data
      } catch (error) {
        if (!error.redirected) this.error = error.message
      } finally {
        this.loading = false
      }
    },

    async invite () {
      const email = this.inviteEmail.trim()
      if (!/^\S+@\S+\.\S+$/.test(email)) {
        this.error = this.$t('register.errorEmail')
        return
      }
      this.error = ''
      this.inviting = true
      try {
        await this.api.invite({ email, companyRole: this.inviteRole })
        useToastStore().add({ type: 'success', message: this.$t('managerTeam.invited', { email }) })
        this.inviteEmail = ''
        await this.load()
      } catch (error) {
        if (!error.redirected) this.error = error.message
      } finally {
        this.inviting = false
      }
    },

    async resend (invitation) {
      this.error = ''
      this.busyId = invitation.id
      try {
        await this.api.resend(invitation.id)
        useToastStore().add({ type: 'success', message: this.$t('managerTeam.resent', { email: invitation.email }) })
        await this.load()
      } catch (error) {
        if (!error.redirected) this.error = error.message
      } finally {
        this.busyId = null
      }
    },

    async revoke (invitation) {
      if (!window.confirm(this.$t('managerTeam.confirmRevoke', { email: invitation.email }))) return
      this.error = ''
      this.busyId = invitation.id
      try {
        await this.api.revoke(invitation.id)
        await this.load()
      } catch (error) {
        if (!error.redirected) this.error = error.message
      } finally {
        this.busyId = null
      }
    }
  }
}
</script>

<style lang="scss" scoped>
.invitations {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.empty-note {
  font-family: $font-content;
  font-size: 14px;
  color: $color-gray-500;
  padding: 8px 0;
}

.form-error {
  background: #fdeaf1;
  color: $color-error;
  border-radius: 12px;
  padding: 10px 14px;
  font-family: $font-content;
  font-size: 13px;
  font-weight: 700;
}

.invite-form {
  display: flex;
  gap: 10px;
  flex-wrap: wrap;

  input, select {
    border: 1.5px solid $color-line;
    border-radius: 999px;
    padding: 10px 16px;
    font-family: $font-content;
    font-size: 14px;
    background-color: $color-white;
  }
}

.invite-form__email {
  flex: 1;
  min-width: 220px;
}

.invite-form__role {
  padding-right: 34px !important;
}

.invite-form__submit {
  border: none;
  border-radius: 999px;
  padding: 10px 22px;
  background: $color-brand;
  color: $color-white;
  font-family: $font-content;
  font-weight: 900;
  font-size: 14px;
  cursor: pointer;

  &:hover {
    background: $color-brand-deep;
  }

  &:disabled {
    opacity: .6;
    cursor: default;
  }
}

.table-card {
  background: $color-white;
  border-radius: 16px;
  box-shadow: 0 2px 4px 0 rgba($color-gray-500, .12), 0 0 1px 1px rgba($color-gray-500, .05);
  overflow-x: auto;
}

.table {
  width: 100%;
  border-collapse: collapse;
  font-family: $font-content;
  font-size: 13.5px;

  th, td {
    padding: 12px 16px;
    text-align: left;
    vertical-align: middle;
  }

  th {
    font-weight: 700;
    color: $color-gray-500;
    font-size: 12px;
    text-transform: uppercase;
    letter-spacing: .03em;
    border-bottom: 1px solid $color-line;
    white-space: nowrap;
  }

  tbody tr {
    border-bottom: 1px solid $color-line;

    &:last-child {
      border-bottom: none;
    }
  }

  @include media_mobile {
    display: block;

    thead {
      display: none;
    }

    tbody {
      display: block;

      tr {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 10px 14px;
        padding: 16px;
      }
    }

    td {
      display: block;
      min-width: 0;
      padding: 0;
      overflow-wrap: anywhere;

      &[data-label]::before {
        content: attr(data-label);
        display: block;
        font-weight: 700;
        font-size: 11px;
        text-transform: uppercase;
        color: $color-gray-500;
        margin-bottom: 2px;
      }

      &:first-child {
        grid-column: 1 / -1;
      }
    }
  }
}

.status-badge {
  display: inline-flex;
  margin-left: 6px;
  border-radius: 999px;
  padding: 4px 10px;
  font-weight: 700;
  font-size: 11px;
  text-transform: uppercase;
  background: $color-gray-100;
  color: $color-gray-500;
}

.actions {
  white-space: nowrap;
  text-align: right;

  button {
    border: 1.5px solid $color-line;
    background: $color-white;
    border-radius: 8px;
    padding: 6px 12px;
    font-family: $font-content;
    font-weight: 700;
    font-size: 12px;
    cursor: pointer;

    & + button {
      margin-left: 8px;
    }

    &.danger {
      color: $color-error;
    }

    &:disabled {
      opacity: .5;
      cursor: default;
    }
  }
}
</style>
