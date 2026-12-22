<template>
  <div class="audit">
    <div class="filters">
      <select v-model="action" :aria-label="$t('auditLog.action')">
        <option value="">{{ $t('auditLog.allActions') }}</option>
        <option v-for="value in actions" :key="value" :value="value">{{ $t(`auditActions.${i18nKey(value)}`) }}</option>
      </select>
      <select v-if="companies" v-model="companyId" :aria-label="$t('auditLog.company')">
        <option value="">{{ $t('auditLog.allCompanies') }}</option>
        <option v-for="company in companies" :key="company.id" :value="company.id">{{ company.name }}</option>
      </select>
    </div>

    <div class="table-card" v-if="events.length">
      <table class="table">
        <thead>
          <tr>
            <th>{{ $t('auditLog.when') }}</th>
            <th>{{ $t('auditLog.who') }}</th>
            <th>{{ $t('auditLog.action') }}</th>
            <th v-if="companies">{{ $t('auditLog.company') }}</th>
            <th>{{ $t('auditLog.changes') }}</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="event in events" :key="event.id" :data-action="event.action">
            <td :data-label="$t('auditLog.when')" class="when">{{ when(event.occurred_at) }}</td>
            <td :data-label="$t('auditLog.who')">{{ actorLabel(event) }}</td>
            <td :data-label="$t('auditLog.action')">{{ actionLabel(event.action) }}</td>
            <td v-if="companies" :data-label="$t('auditLog.company')">{{ companyName(event.company_id) }}</td>
            <td :data-label="$t('auditLog.changes')">
              <ul class="changes">
                <li v-for="line in changeLines(event.changes)" :key="line.field">
                  <span class="changes__field">{{ fieldLabel(line.field) }}:</span>
                  {{ line.before }} &rarr; {{ line.after }}
                </li>
              </ul>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
    <p class="empty-note" v-else-if="!loading">{{ $t('auditLog.noEvents') }}</p>

    <div class="pagination" v-if="events.length || page > 1">
      <button type="button" class="page-btn" :disabled="page <= 1 || loading" @click="goToPage(page - 1)">{{ $t('common.previous') }}</button>
      <span class="pagination__page">{{ totalPages ? $t('common.pageOfLabel', { page, total: totalPages }) : $t('common.pageLabel', { page }) }}</span>
      <button type="button" class="page-btn" :disabled="!hasNext || loading" @click="goToPage(page + 1)">{{ $t('common.next') }}</button>
    </div>

    <p class="form-error" v-if="error">{{ error }}</p>
    <p class="note">{{ $t('auditLog.retention') }}</p>
  </div>
</template>

<script>
import { parseISO } from 'date-fns'

import { AUDIT_ACTIONS, actorOf, changeLines, i18nKey } from '@/utils/audit'
import { formatDate } from '@/utils/format'
import { hasNextPage, totalPagesFrom } from '@/utils/pagination'

const PAGE_SIZE = 20

// The audit log, newest first: an owner's company (ConsoleActivityPage) or
// the whole platform for an admin (ConsoleAuditPage, which passes `companies`
// to add a company column and filter). `fetchPage(params)` returns the
// service's promise of { page, limit, count, data }.
export default {
  name: 'AuditLogTable',

  props: {
    fetchPage: { type: Function, required: true },
    companies: { type: Array, default: null }
  },

  data () {
    return {
      actions: AUDIT_ACTIONS,
      action: '',
      companyId: '',
      events: [],
      total: null,
      page: 1,
      limit: PAGE_SIZE,
      loading: true,
      error: ''
    }
  },

  computed: {
    totalPages () {
      return totalPagesFrom(this.total, this.limit)
    },
    hasNext () {
      return hasNextPage({ page: this.page, limit: this.limit, rowCount: this.events.length, totalPages: this.totalPages })
    }
  },

  watch: {
    action () { this.goToPage(1) },
    companyId () { this.goToPage(1) }
  },

  created () {
    this.load()
  },

  methods: {
    i18nKey,
    changeLines,

    async load () {
      this.loading = true
      this.error = ''
      const params = { page: this.page, limit: this.limit }
      if (this.action) params.action = this.action
      if (this.companyId) params.company_id = this.companyId
      try {
        const response = await this.fetchPage(params)
        this.events = response.data.data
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

    when (iso) {
      return formatDate(parseISO(iso), 'yyyy-MM-dd HH:mm')
    },
    actorLabel (event) {
      const actor = actorOf(event)
      return actor.key ? this.$t(actor.key) : actor.name
    },
    actionLabel (action) {
      const key = `auditActions.${i18nKey(action)}`
      return this.$te(key) ? this.$t(key) : action
    },
    fieldLabel (field) {
      const key = `auditFields.${field}`
      return this.$te(key) ? this.$t(key) : field
    },
    companyName (companyId) {
      if (!companyId) return this.$t('auditLog.platform')
      const company = this.companies.find(item => item.id === companyId)
      return company ? company.name : '—'
    }
  }
}
</script>

<style lang="scss" scoped>
.audit {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.filters {
  display: flex;
  gap: 10px;
  flex-wrap: wrap;

  select {
    border: 1.5px solid $color-line;
    border-radius: 999px;
    padding: 9px 34px 9px 16px;
    font-family: $font-content;
    font-size: 13px;
    background-color: $color-white;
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
  font-size: 13px;

  th, td {
    padding: 12px 16px;
    text-align: left;
    vertical-align: top;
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

      &:last-child {
        grid-column: 1 / -1;
      }
    }
  }
}

.when {
  white-space: nowrap;
  color: $color-gray-500;
}

.changes {
  list-style: none;
  display: flex;
  flex-direction: column;
  gap: 2px;
  overflow-wrap: anywhere;
}

.changes__field {
  font-weight: 700;
  margin-right: 4px;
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

.empty-note,
.note {
  font-family: $font-content;
  font-size: 13px;
  color: $color-gray-500;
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
</style>
