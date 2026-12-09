<template>
  <div class="wrapper crud-page">
    <div class="page-head">
      <h2 class="page-head__title">{{ $t('adminUsers.title') }}</h2>
    </div>

    <div class="filters">
      <input v-model="q" type="search" class="filters__search" :placeholder="$t('adminUsers.searchPlaceholder')" :aria-label="$t('adminUsers.search')">
      <select v-model="role" :aria-label="$t('adminUsers.accountType')">
        <option value="">{{ $t('adminUsers.allAccountTypes') }}</option>
        <option v-for="value in accountTypes" :key="value" :value="value">{{ $t(`accountTypes.${value}`) }}</option>
      </select>
      <select v-model="companyId" :aria-label="$t('adminUsers.company')">
        <option value="">{{ $t('adminUsers.allCompanies') }}</option>
        <option v-for="company in companiesStore.companies" :key="company.id" :value="company.id">{{ company.name }}</option>
      </select>
    </div>

    <p class="form-error" v-if="error" :key="error">{{ error }}</p>

    <div class="table-card" v-if="users.length">
      <table class="table">
        <thead>
          <tr>
            <th>{{ $t('common.name') }}</th>
            <th>{{ $t('adminUsers.accountType') }}</th>
            <th>{{ $t('adminUsers.company') }}</th>
            <th>{{ $t('common.status') }}</th>
            <th></th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="user in users" :key="user.id" :class="{ 'is-inactive': !user.is_active }" :data-user="user.email">
            <td :data-label="$t('common.name')">
              <div class="person">
                <span class="person__name">{{ user.name }}</span>
                <span class="person__email">{{ user.email }}</span>
              </div>
            </td>
            <td :data-label="$t('adminUsers.accountType')">{{ $t(`accountTypes.${user.role}`) }}</td>
            <td :data-label="$t('adminUsers.company')">
              <template v-if="user.company_id">
                {{ companyName(user.company_id) }}
                <span class="role-tag">{{ $t(`companyRoles.${user.company_role}`) }}</span>
              </template>
              <span v-else>&mdash;</span>
            </td>
            <td :data-label="$t('common.status')">
              <span class="status-badge" :class="{ 'status-badge--inactive': !user.is_active }">
                {{ user.is_active ? $t('common.statusActive') : $t('common.statusInactive') }}
              </span>
            </td>
            <td class="actions">
              <!-- Nothing on the admin's own row: they can't demote or deactivate
                   themselves (400 cannot_change_self), and an admin has no company. -->
              <UiRowActions v-if="user.id !== $currentUser.id">
                <template v-if="user.company_id && user.is_active">
                  <button
                    v-for="companyRole in otherCompanyRoles(user)"
                    :key="companyRole"
                    type="button"
                    :disabled="busyId === user.id"
                    @click="update(user, { company_role: companyRole }, 'roleChanged', { role: $t(`companyRoles.${companyRole}`) })">
                    {{ $t('adminUsers.makeRole', { role: $t(`companyRoles.${companyRole}`) }) }}
                  </button>
                </template>
                <button v-if="user.role !== 'admin'" type="button" :disabled="busyId === user.id" @click="confirmUpdate(user, { role: 'admin' }, 'confirmMakeAdmin', 'madeAdmin')">{{ $t('adminUsers.makeAdmin') }}</button>
                <button v-if="user.role !== 'fan'" type="button" :disabled="busyId === user.id" @click="confirmUpdate(user, { role: 'fan' }, 'confirmMakeFan', 'madeFan')">{{ $t('adminUsers.makeFan') }}</button>
                <button v-if="user.is_active" type="button" class="danger" :disabled="busyId === user.id" @click="confirmUpdate(user, { is_active: false }, 'confirmDeactivate', 'deactivated')">{{ $t('common.deactivate') }}</button>
                <button v-else type="button" :disabled="busyId === user.id" @click="update(user, { is_active: true }, 'reactivated')">{{ $t('common.reactivate') }}</button>
              </UiRowActions>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
    <p class="empty-note" v-else-if="!loading">{{ $t('adminUsers.noResults') }}</p>

    <div class="pagination" v-if="users.length || page > 1">
      <button type="button" class="page-btn" :disabled="page <= 1 || loading" @click="goToPage(page - 1)">{{ $t('common.previous') }}</button>
      <span class="pagination__page">{{ totalPages ? $t('common.pageOfLabel', { page, total: totalPages }) : $t('common.pageLabel', { page }) }}</span>
      <button type="button" class="page-btn" :disabled="!hasNext || loading" @click="goToPage(page + 1)">{{ $t('common.next') }}</button>
    </div>
  </div>
</template>

<script>
import UiRowActions from '@/components/UiRowActions.vue'
import { AdminService } from '@/services/admin/admin.service'
import { useCompaniesStore } from '@/store/members/companies'
import { useToastStore } from '@/store/toast'
import { hasNextPage, totalPagesFrom } from '@/utils/pagination'

const PAGE_SIZE = 20
const SEARCH_DELAY_MS = 300

// Every account (platform.users): search, filter by account type and
// company, and change one — activate/deactivate, a manager's company role
// ("Make owner": how an existing company gets its owner), make admin / fan.
// Any change ends the user's sessions server-side.
export default {
  name: 'ConsoleUsersPage',

  components: { UiRowActions },

  data () {
    return {
      accountTypes: ['admin', 'manager', 'fan'],
      q: '',
      role: '',
      companyId: '',
      users: [],
      total: null,
      page: 1,
      limit: PAGE_SIZE,
      loading: true,
      error: '',
      busyId: null,
      searchTimer: null
    }
  },

  computed: {
    companiesStore () {
      return useCompaniesStore()
    },
    totalPages () {
      return totalPagesFrom(this.total, this.limit)
    },
    hasNext () {
      return hasNextPage({ page: this.page, limit: this.limit, rowCount: this.users.length, totalPages: this.totalPages })
    }
  },

  watch: {
    q () {
      clearTimeout(this.searchTimer)
      this.searchTimer = setTimeout(() => this.goToPage(1), SEARCH_DELAY_MS)
    },
    role () { this.goToPage(1) },
    companyId () { this.goToPage(1) }
  },

  created () {
    this.companiesStore.fetchAll()
    this.load()
  },

  beforeUnmount () {
    clearTimeout(this.searchTimer)
  },

  methods: {
    async load () {
      this.loading = true
      const params = { page: this.page, limit: this.limit }
      if (this.q.trim()) params.q = this.q.trim()
      if (this.role) params.role = this.role
      if (this.companyId) params.company_id = this.companyId
      try {
        const response = await AdminService.getUsers(params)
        this.users = response.data.data
        this.total = response.data.count
      } catch (error) {
        if (!error.redirected) this.error = error.message
      } finally {
        this.loading = false
      }
    },
    goToPage (page) {
      if (page < 1) return
      this.page = page
      this.load()
    },

    companyName (companyId) {
      const company = this.companiesStore.companies.find(item => item.id === companyId)
      return company ? company.name : '—'
    },
    otherCompanyRoles (user) {
      return ['owner', 'editor', 'viewer'].filter(role => role !== user.company_role)
    },

    confirmUpdate (user, fields, confirmKey, doneKey) {
      if (!window.confirm(this.$t(`adminUsers.${confirmKey}`, { name: user.name }))) return
      return this.update(user, fields, doneKey)
    },
    async update (user, fields, doneKey, extra = {}) {
      this.error = ''
      this.busyId = user.id
      try {
        await AdminService.updateUser(user.id, fields)
        useToastStore().add({ type: 'success', message: this.$t(`adminUsers.${doneKey}`, { name: user.name, ...extra }) })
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

.filters {
  display: flex;
  gap: 10px;
  flex-wrap: wrap;

  input, select {
    border: 1.5px solid $color-line;
    border-radius: 999px;
    padding: 9px 16px;
    font-family: $font-content;
    font-size: 13px;
    background-color: $color-white;
  }

  select {
    padding-right: 34px;
  }
}

.filters__search {
  flex: 1;
  min-width: 220px;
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

.empty-note {
  font-family: $font-content;
  font-size: 14px;
  color: $color-gray-500;
}

.table-card {
  background: $color-white;
  border-radius: 16px;
  box-shadow: 0 2px 4px 0 rgba($color-gray-500, .12), 0 0 1px 1px rgba($color-gray-500, .05);
  overflow-x: auto;

  @include media_mobile {
    overflow-x: visible;
  }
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
}

.person__email {
  font-size: 12px;
  color: $color-gray-500;
}

.role-tag {
  margin-left: 6px;
  font-size: 12px;
  color: $color-gray-500;
}

.status-badge {
  display: inline-flex;
  border-radius: 999px;
  padding: 4px 10px;
  font-weight: 700;
  font-size: 11px;
  text-transform: uppercase;
  background: #e6f7ef;
  color: #147a52;

  &--inactive {
    background: $color-gray-100;
    color: $color-gray-500;
  }
}

.actions {
  text-align: right;

  button.danger {
    color: $color-error;
  }
}

.pagination {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 14px;
  font-family: $font-content;
  font-size: 13px;
}

.page-btn {
  border: 1.5px solid $color-line;
  background: $color-white;
  border-radius: 8px;
  padding: 6px 14px;
  font-family: $font-content;
  font-weight: 700;
  font-size: 12px;
  cursor: pointer;

  &:disabled {
    opacity: .5;
    cursor: default;
  }
}
</style>
