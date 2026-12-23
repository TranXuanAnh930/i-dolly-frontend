<template>
  <div class="wrapper crud-page">
    <router-link :to="{ name: 'console-products' }" class="back-link">&larr; {{ $t('managerProductSales.backToProducts') }}</router-link>

    <div class="page-head">
      <h2 class="page-head__title">{{ $t('managerProductSales.title', { name: productName }) }}</h2>
    </div>

    <div class="table-card" v-if="sales.length">
      <table class="table">
        <thead>
          <tr>
            <th>{{ $t('managerProductSales.date') }}</th>
            <th>{{ $t('managerProductSales.order') }}</th>
            <th>{{ $t('managerProductSales.quantity') }}</th>
            <th>{{ $t('managerProductSales.unitPrice') }}</th>
            <th>{{ $t('managerProductSales.total') }}</th>
            <th>{{ $t('managerOrders.status') }}</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="sale in sales" :key="sale.order_id">
            <td :data-label="$t('managerProductSales.date')">{{ formatDate(sale.order_created_at) }}</td>
            <td class="order-id" :data-label="$t('managerProductSales.order')">#{{ sale.order_id.slice(0, 8) }}</td>
            <td :data-label="$t('managerProductSales.quantity')">{{ sale.quantity }}</td>
            <td :data-label="$t('managerProductSales.unitPrice')">&yen;{{ sale.price.toLocaleString('en-US') }}</td>
            <td :data-label="$t('managerProductSales.total')">&yen;{{ sale.line_total.toLocaleString('en-US') }}</td>
            <td :data-label="$t('managerOrders.status')">
              <span class="status-badge" :class="`status-badge--${sale.order_status}`">{{ statusLabel(sale.order_status) }}</span>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
    <p class="empty-note" v-else-if="!loading">{{ $t('managerProductSales.noResults') }}</p>

    <div class="pagination" v-if="sales.length || page > 1">
      <button type="button" class="page-btn" :disabled="page <= 1 || loading" @click="goToPage(page - 1)">{{ $t('common.previous') }}</button>
      <span class="pagination__page">{{ totalPages ? $t('common.pageOfLabel', { page, total: totalPages }) : $t('common.pageLabel', { page }) }}</span>
      <button type="button" class="page-btn" :disabled="!hasNextPage || loading" @click="goToPage(page + 1)">{{ $t('common.next') }}</button>
    </div>

    <p class="form-error" v-if="error">{{ error }}</p>
  </div>
</template>

<script lang="ts">
import { defineComponent } from 'vue'

import { format, parseISO } from 'date-fns'

import type { ApiError } from '@/services/apiError'
import { ProductsService } from '@/services/store/products.service'
import type { Schemas } from '@/types/api'
import { hasNextPage, totalPagesFrom } from '@/utils/pagination'
import { queryText } from '@/utils/query'

const PAGE_SIZE = 10

export default defineComponent({
  name: 'ConsoleProductSalesPage',

  props: {
    id: { type: String, required: true }
  },

  data () {
    return {
      sales: [] as Schemas['ProductSaleRead'][],
      // Total matching rows across all pages, from the response's count; null
      // when the backend didn't send one (see utils/pagination.ts).
      total: null as number | null,
      page: 1,
      limit: PAGE_SIZE,
      loading: false,
      error: ''
    }
  },

  computed: {
    totalPages (): number | null {
      return totalPagesFrom(this.total, this.limit)
    },
    hasNextPage (): boolean {
      return hasNextPage({ page: this.page, limit: this.limit, rowCount: this.sales.length, totalPages: this.totalPages })
    },
    // Carried over from the products list link (query.name) so this page
    // doesn't need its own product-name lookup just to render a title.
    productName (): string {
      return queryText(this.$route.query.name)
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
        const response = await ProductsService.getSalesHistory(this.id, { page: this.page, limit: this.limit })
        this.sales = response.data.data
        this.total = typeof response.data.count === 'number' ? response.data.count : null
        // Rows went away since the last page was loaded (e.g. another tab):
        // land on the new last page instead of an empty one.
        if (!this.sales.length && this.totalPages && this.page > this.totalPages) {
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
    formatDate (iso: string): string {
      return iso ? format(parseISO(iso), 'MMM d, yyyy · h:mm a') : '—'
    },
    statusLabel (status: Schemas['OrderStatus']): string {
      const key = 'status' + status.charAt(0).toUpperCase() + status.slice(1)
      return this.$t(`managerOrders.${key}`)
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

.back-link {
  align-self: flex-start;
  color: $color-gray-500;
  text-decoration: none;
  font-family: $font-content;
  font-weight: 700;
  font-size: 13px;

  &:hover {
    color: $color-brand;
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
    white-space: nowrap;
  }

  th {
    font-weight: 700;
    color: $color-gray-500;
    font-size: 12px;
    text-transform: uppercase;
    letter-spacing: .03em;
    border-bottom: 1px solid $color-line;
  }

  tbody tr {
    border-bottom: 1px solid $color-line;

    &:last-child {
      border-bottom: none;
    }
  }

  // A 6-column table has no honest way to fit an iPhone's width — rather
  // than leave it as a horizontally-scrolling strip, each row becomes its
  // own stacked card, with the column header re-shown per value via
  // data-label (kept in sync with the real <th> text/i18n above).
  @include media_mobile {
    display: block;

    thead {
      display: none;
    }

    tbody {
      display: block;

      tr {
        display: block;
        padding: 14px 16px;
      }
    }

    td {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      padding: 6px 0;
      white-space: normal;
      text-align: right;

      &[data-label]::before {
        content: attr(data-label);
        flex: none;
        font-weight: 700;
        font-size: 11px;
        text-transform: uppercase;
        letter-spacing: .03em;
        color: $color-gray-500;
        text-align: left;
      }
    }
  }
}

.order-id {
  font-variant-numeric: tabular-nums;
  color: $color-gray-500;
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
