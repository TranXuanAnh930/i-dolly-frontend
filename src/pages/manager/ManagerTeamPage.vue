<template>
  <div class="wrapper crud-page">
    <div class="page-head">
      <h2 class="page-head__title">{{ $t('managerTeam.title') }}</h2>
      <router-link v-if="$can('audit.read')" :to="{ name: 'manager-activity' }" class="head-link">{{ $t('managerTeam.activityLink') }} &rarr;</router-link>
    </div>

    <!-- Members -->
    <h3 class="section-title">{{ $t('managerTeam.membersTitle') }}</h3>
    <p class="form-error" v-if="membersError" :key="membersError">{{ membersError }}</p>
    <div class="table-card" v-if="members.length">
      <table class="table">
        <thead>
          <tr>
            <th>{{ $t('common.name') }}</th>
            <th>{{ $t('managerTeam.role') }}</th>
            <th>{{ $t('common.status') }}</th>
            <th></th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="member in members" :key="member.id" :class="{ 'is-inactive': !member.is_active }" :data-member="member.email">
            <td :data-label="$t('common.name')">
              <div class="person">
                <span class="person__name">{{ member.name }}<span v-if="member.id === $currentUser.id" class="person__you"> {{ $t('managerTeam.you') }}</span></span>
                <span class="person__email">{{ member.email }}</span>
              </div>
            </td>
            <td :data-label="$t('managerTeam.role')">
              <select
                v-if="member.is_active"
                :value="member.company_role"
                :disabled="busyId === member.id"
                :aria-label="$t('managerTeam.roleFor', { name: member.name })"
                @change="changeRole(member, $event.target.value)">
                <option v-for="role in roles" :key="role" :value="role">{{ $t(`companyRoles.${role}`) }}</option>
              </select>
              <span v-else>{{ $t(`companyRoles.${member.company_role}`) }}</span>
            </td>
            <td :data-label="$t('common.status')">
              <span class="status-badge" :class="{ 'status-badge--inactive': !member.is_active }">
                {{ member.is_active ? $t('common.statusActive') : $t('managerTeam.removed') }}
              </span>
            </td>
            <td class="actions">
              <button v-if="member.is_active" type="button" class="danger" :disabled="busyId === member.id" @click="remove(member)">{{ $t('managerTeam.remove') }}</button>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
    <p class="empty-note" v-else-if="!loading">{{ $t('managerTeam.noMembers') }}</p>

    <!-- Invitations -->
    <h3 class="section-title">{{ $t('managerTeam.invitationsTitle') }}</h3>
    <InvitationsPanel :api="invitationsApi" />
  </div>
</template>

<script>
import InvitationsPanel from '@/components/InvitationsPanel.vue'
import { TeamService } from '@/services/members/team.service'
import { useUserStore } from '@/store/auth/user'
import { useToastStore } from '@/store/toast'
import { P, can, staffHomeFor } from '@/utils/permissions'

const ROLES = ['owner', 'editor', 'viewer']

// An owner's team: members (change role, remove) and invitations (invite,
// resend, revoke; InvitationsPanel). Every change ends the member's sessions server-side; the
// last owner can't step down (409 last_owner) while anyone else is left.
export default {
  name: 'ManagerTeamPage',

  components: { InvitationsPanel },

  data () {
    return {
      roles: ROLES,
      members: [],
      loading: true,
      membersError: '',
      busyId: null,
      invitationsApi: {
        list: () => TeamService.getInvitations(),
        invite: fields => TeamService.invite(fields),
        resend: id => TeamService.resend(id),
        revoke: id => TeamService.revoke(id)
      }
    }
  },

  created () {
    this.load()
  },

  methods: {
    async load () {
      this.loading = true
      try {
        this.members = (await TeamService.getMembers()).data
      } catch (error) {
        if (!error.redirected) this.membersError = error.message
      } finally {
        this.loading = false
      }
    },

    async changeRole (member, role) {
      this.membersError = ''
      this.busyId = member.id
      try {
        await TeamService.changeRole(member.id, role)
        useToastStore().add({ type: 'success', message: this.$t('managerTeam.roleChanged', { name: member.name, role: this.$t(`companyRoles.${role}`) }) })
        if (member.id === this.$currentUser.id && role !== 'owner') return this.leaveIfNotOwner()
        this.members = (await TeamService.getMembers()).data
      } catch (error) {
        if (error.redirected) return
        this.membersError = error.message
        // Show the team as the server has it now (someone else may have
        // changed it); the dropdown follows the list.
        this.members = (await TeamService.getMembers()).data
      } finally {
        this.busyId = null
      }
    },

    // Stepping down from owner ends your own session's right to this page.
    async leaveIfNotOwner () {
      const userStore = useUserStore()
      await userStore.getCurrent()
      if (!can(userStore.currentUser, P.membersManage)) await this.$router.replace(staffHomeFor(userStore.currentUser))
    },

    async remove (member) {
      if (!window.confirm(this.$t('managerTeam.confirmRemove', { name: member.name }))) return
      this.membersError = ''
      this.busyId = member.id
      try {
        await TeamService.removeMember(member.id)
        useToastStore().add({ type: 'success', message: this.$t('managerTeam.removedMessage', { name: member.name }) })
        if (member.id === this.$currentUser.id) return this.leaveIfNotOwner()
        this.members = (await TeamService.getMembers()).data
      } catch (error) {
        if (!error.redirected) this.membersError = error.message
      } finally {
        this.busyId = null
      }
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

.head-link {
  font-family: $font-content;
  font-weight: 700;
  font-size: 13px;
  color: $color-brand;
  text-decoration: none;

  &:hover {
    text-decoration: underline;
  }
}

.page-head__title {
  font-family: $font-title;
  font-weight: 900;
  font-size: 22px;
  color: $color-ink;
}

.section-title {
  margin-top: 8px;
  font-family: $font-title;
  font-weight: 900;
  font-size: 16px;
  color: $color-ink;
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

    &.is-inactive {
      color: $color-gray-400;
    }
  }

  select {
    border: 1.5px solid $color-line;
    border-radius: 8px;
    padding: 6px 28px 6px 10px;
    font-family: $font-content;
    font-size: 13px;
    background-color: $color-white;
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

.person {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.person__name {
  font-weight: 700;
  color: inherit;
}

.person__you {
  font-weight: 400;
  color: $color-gray-500;
}

.person__email {
  font-size: 12px;
  color: $color-gray-500;
}

.status-badge {
  display: inline-flex;
  align-items: center;
  border-radius: 999px;
  padding: 4px 10px;
  font-weight: 700;
  font-size: 11px;
  text-transform: uppercase;
  white-space: nowrap;
  background: #e6f7ef;
  color: #147a52;

  &--inactive {
    background: $color-gray-100;
    color: $color-gray-500;
  }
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
