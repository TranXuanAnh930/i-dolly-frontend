<template>
  <div class="wrapper crud-page">
    <div class="page-head">
      <h2 class="page-head__title">{{ $t('managerOrders.title') }}</h2>
    </div>

    <ConsoleCompanyPicker />

    <div class="table-card" v-if="orders.length">
      <table class="table">
        <thead>
          <tr>
            <th>{{ $t('managerOrders.date') }}</th>
            <th>{{ $t('managerOrders.buyer') }}</th>
            <th>{{ $t('managerOrders.items') }}</th>
            <th>{{ $t('managerOrders.total') }}</th>
            <th>{{ $t('managerOrders.status') }}</th>
            <th>{{ $t('managerOrders.shippingStatus') }}</th>
            <th></th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="order in orders" :key="order.id">
            <td :data-label="$t('managerOrders.date')">{{ formatDate(order.created_at) }}</td>
            <td class="buyer-cell" :data-label="$t('managerOrders.buyer')">
              <div class="buyer">
                <span class="buyer__name">{{ order.buyer_name }}</span>
                <span class="buyer__email">{{ order.buyer_email }}</span>
              </div>
            </td>
            <td class="items-cell" :data-label="$t('managerOrders.items')">
              <ul class="items-list">
                <li v-for="item in order.items" :key="item.product_id">{{ item.product_name }} × {{ item.quantity }}</li>
              </ul>
            </td>
            <td :data-label="$t('managerOrders.total')">&yen;{{ order.company_total.toLocaleString('en-US') }}</td>
            <td :data-label="$t('managerOrders.status')">
              <span class="status-badge" :class="`status-badge--${order.status}`">{{ statusLabel(order.status) }}</span>
            </td>
            <td :data-label="$t('managerOrders.shippingStatus')">
              <span v-if="order.shippingstatus" class="status-badge" :class="`status-badge--ship-${order.shippingstatus.status}`">{{ shippingStatusLabel(order.shippingstatus.status) }}</span>
              <span v-else>&mdash;</span>
            </td>
            <td class="actions">
              <UiRowActions v-if="canShip(order)">
                <button
                  type="button"
                  :disabled="shippingId === order.id"
                  @click="shipOrder(order)">
                  {{ shippingId === order.id ? $t('common.saving') : $t('managerOrders.shipAction') }}
                </button>
              </UiRowActions>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
    <p class="empty-note" v-else-if="!loading">{{ $t('managerOrders.noResults') }}</p>

    <div class="pagination" v-if="orders.length || page > 1">
      <button type="button" class="page-btn" :disabled="page <= 1 || loading" @click="goToPage(page - 1)">{{ $t('common.previous') }}</button>
      <span class="pagination__page">{{ totalPages ? $t('common.pageOfLabel', { page, total: totalPages }) : $t('common.pageLabel', { page }) }}</span>
      <button type="button" class="page-btn" :disabled="!hasNextPage || loading" @click="goToPage(page + 1)">{{ $t('common.next') }}</button>
    </div>

    <p class="form-error" v-if="error">{{ error }}</p>
  </div>
</template>

<script lang="ts">
import { format, parseISO } from 'date-fns'
import { defineComponent } from 'vue'

import ConsoleCompanyPicker from '@/components/ConsoleCompanyPicker.vue'
import UiRowActions from '@/components/UiRowActions.vue'
import consoleCompany from '@/mixins/consoleCompany'
import type { ApiError } from '@/services/apiError'
import { OrderService } from '@/services/store/order.service'
import { useToastStore } from '@/store/toast'
import type { ManagerOrdersPage, Order } from '@/types/api'
import { hasNextPage, totalPagesFrom } from '@/utils/pagination'

type ManagerOrder = ManagerOrdersPage['data'][number]
type ShippingStatus = Order['shippingstatus']['status']

const PAGE_SIZE = 10
const SHIPPABLE_STATUSES: ShippingStatus[] = ['pending', 'processing']

export default defineComponent({
  name: 'ConsoleOrdersPage',

  components: { ConsoleCompanyPicker, UiRowActions },

  mixins: [consoleCompany],

  data () {
    return {
      orders: [] as ManagerOrder[],
      // Total matching rows across all pages, from the response's count; null
      // when the backend didn't send one (see utils/pagination.ts).
      total: null as number | null,
      page: 1,
      limit: PAGE_SIZE,
      loading: false,
      // The order.id currently mid-ship — disables just that row's button
      // rather than every row's, and doubles as a double-click guard.
      shippingId: null as string | null,
      error: ''
    }
  },

  computed: {
    totalPages (): number | null {
      return totalPagesFrom(this.total, this.limit)
    },
    hasNextPage (): boolean {
      return hasNextPage({ page: this.page, limit: this.limit, rowCount: this.orders.length, totalPages: this.totalPages })
    }
  },

  watch: {
    companyId () {
      this.page = 1
      this.fetchPage()
    }
  },

  created () {
    this.fetchPage()
  },

  methods: {
    async fetchPage (): Promise<void> {
      this.loading = true
      this.error = ''
      try {
        const response = await OrderService.getManagerOrdersPage({ companyId: this.picksCompany ? this.companyId : '', page: this.page, limit: this.limit })
        this.orders = response.data.data
        this.total = typeof response.data.count === 'number' ? response.data.count : null
        // Rows went away since the last page was loaded (e.g. another tab):
        // land on the new last page instead of an empty one.
        if (!this.orders.length && this.totalPages && this.page > this.totalPages) {
          this.page = this.totalPages
          await this.fetchPage()
          return
        }
      } catch (error) {
        this.error = (error as ApiError).message
      } finally {
        this.loading = false
      }
    },
    goToPage (page: number) {
      if (page < 1) return
      this.page = page
      this.fetchPage()
    },
    formatDate (iso: string | null | undefined): string {
      return iso ? format(parseISO(iso), 'MMM d, yyyy · h:mm a') : '—'
    },
    statusLabel (status: ManagerOrder['status']): string {
      const key = 'status' + status.charAt(0).toUpperCase() + status.slice(1)
      return this.$t(`managerOrders.${key}`)
    },
    shippingStatusLabel (status: ShippingStatus): string {
      const key = 'shipping' + status.charAt(0).toUpperCase() + status.slice(1)
      return this.$t(`managerOrders.${key}`)
    },
    // The list itself is already company-scoped (every order shown here
    // has at least one of this company's products in it), so the gates left
    // are payment and shipping status. A PayPal order gets a 'pending'
    // shipping status at checkout, before capture, so shipping status alone
    // would offer Ship on an unpaid/abandoned checkout — the backend refuses
    // those (400 order_not_paid). A 403 or a stale-row order_not_paid is
    // handled in shipOrder's catch rather than pre-checked here.
    canShip (order: ManagerOrder): boolean {
      return this.$can('order.fulfil') && order.status === 'confirmed' &&
        !!order.shippingstatus && SHIPPABLE_STATUSES.includes(order.shippingstatus.status)
    },
    async shipOrder (order: ManagerOrder) {
      if (!window.confirm(this.$t('managerOrders.confirmShip'))) return
      this.shippingId = order.id
      try {
        const response = await OrderService.ship(order.id)
        // Patched straight from the response, matching every other
        // "the write already returns the full row" endpoint in this app —
        // no need to refetch the whole page just to see the new status.
        order.shippingstatus = response.data.shippingstatus
        useToastStore().add({ type: 'success', message: this.$t('managerOrders.shipSuccess') })
      } catch (error) {
        useToastStore().add({ type: 'error', message: (error as ApiError).message })
      } finally {
        this.shippingId = null
      }
    }
  }
})
</script>

<style lang="scss" scoped>
.crud-page {
  display: flex;
  flex-direction: column;
  gap: 16px;
  padding: 24px 0 80px;

  // .wrapper's own side padding is overridden by the shorthand above; fine
  // on desktop where the wrapper is centered with room either side, but
  // on a phone it leaves the content flush against the screen edges.
  @include media_mobile {
    padding: 20px 16px 80px;
  }
}

.page-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.page-head__title {
  font-family: $font-title;
  font-weight: 900;
  font-size: 22px;
  color: $color-ink;
}

.empty-note {
  font-family: $font-content;
  font-size: 14px;
  color: $color-gray-500;
  padding: 20px 0;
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

  // A 7-column table (two of them multi-line — buyer, items) has no honest
  // way to fit an iPhone's width — rather than a horizontally-scrolling
  // strip, each row becomes its own card, matching the other manager
  // lists: buyer across the top as the card's heading, then the items
  // (both pulled ahead of the date that precedes them in the markup via
  // "order"), then date/total and status/shipping in two columns, label
  // over value (re-shown via data-label, kept in sync with the real <th>
  // text/i18n above), and the ship action in a dropdown at the bottom right.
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
        column-gap: 14px;
        row-gap: 10px;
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
        letter-spacing: .03em;
        color: $color-gray-500;
        margin-bottom: 2px;
      }
    }

    // td.* (not just .*) so these match ".table td"'s own specificity and
    // win by source order, same as the other manager pages' cell overrides.
    td.buyer-cell {
      order: -2;
      grid-column: 1 / -1;
    }

    td.items-cell {
      order: -1;
      grid-column: 1 / -1;
    }

    // Already-shipped/delivered orders have no action to offer — drop the
    // empty cell rather than leave a blank grid row (plus its gap) behind.
    td.actions {
      grid-column: 2;

      &:empty {
        display: none;
      }
    }
  }
}

.buyer {
  display: flex;
  flex-direction: column;
  gap: 2px;
  white-space: nowrap;

  @include media_mobile {
    white-space: normal;
  }
}

.buyer__name {
  font-weight: 700;
  color: $color-ink;

  @include media_mobile {
    font-size: 15px;
  }
}

.buyer__email {
  font-size: 12px;
  color: $color-gray-500;
}

.items-list {
  list-style: none;
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.status-badge {
  display: inline-flex;
  align-items: center;
  border-radius: 999px;
  padding: 4px 10px;
  font-family: $font-content;
  font-weight: 700;
  font-size: 11px;
  text-transform: uppercase;
  letter-spacing: .02em;
  white-space: nowrap;
  background: $color-gray-100;
  color: $color-gray-500;

  &--confirmed {
    background: #e6f7ef;
    color: #147a52;
  }

  &--pending {
    background: #fff4e0;
    color: #9a6400;
  }

  &--cancelled {
    background: #fdeaf1;
    color: $color-error;
  }

  &--ship-pending {
    background: #fff4e0;
    color: #9a6400;
  }

  &--ship-processing {
    background: #e9f2fb;
    color: #2a6fa8;
  }

  &--ship-shipped,
  &--ship-delivered {
    background: #e6f7ef;
    color: #147a52;
  }

  &--ship-cancelled {
    background: #fdeaf1;
    color: $color-error;
  }
}

.actions button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  text-align: center;
  border: 1.5px solid $color-line;
  background: $color-white;
  border-radius: 8px;
  padding: 6px 12px;
  font-family: $font-content;
  font-weight: 700;
  font-size: 12px;
  cursor: pointer;
  color: $color-ink;
  white-space: nowrap;

  &:hover:not(:disabled) {
    border-color: $color-brand;
    color: $color-brand;
  }

  &:disabled {
    opacity: .6;
    cursor: default;
  }
}

.pagination {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 16px;
}

.page-btn {
  border: 1.5px solid $color-line;
  background: $color-white;
  border-radius: 999px;
  padding: 8px 18px;
  font-family: $font-content;
  font-weight: 700;
  font-size: 13px;
  cursor: pointer;
  color: $color-ink;

  &:hover:not(:disabled) {
    border-color: $color-brand;
    color: $color-brand;
  }

  &:disabled {
    opacity: .5;
    cursor: default;
  }
}

.pagination__page {
  font-family: $font-content;
  font-weight: 700;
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
