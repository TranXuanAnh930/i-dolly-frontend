<template>
  <div v-if="order" class="order-details-page">
    <section class="hero">
      <div class="wrapper hero__inner">
        <router-link to="/history" class="back-link">&larr; {{ $t('orderDetails.backToHistory') }}</router-link>
        <h1 class="hero__title">{{ $t('orderDetails.title') }}</h1>
      </div>
    </section>

    <div class="wrapper content">
      <div class="blocks">
        <section class="block">
          <h2 class="block__title">{{ $t('orderDetails.orderNumber') }}</h2>
          <div class="section-rule"></div>
          <p class="address-line">{{ order.id }}</p>

          <h2 class="block__title block__title--spaced">{{ $t('orderDetails.orderTime') }}</h2>
          <div class="section-rule"></div>
          <p class="address-line">{{ formatTimestamp(order.created_at) }}</p>

          <h2 class="block__title block__title--spaced">{{ $t('orderDetails.status') }}</h2>
          <div class="section-rule"></div>
          <p class="address-line" :class="`status-line--${order.status}`">{{ $t(`orderDetails.status${statusLabel}`) }}</p>

          <template v-if="order.shippingstatus">
            <h2 class="block__title block__title--spaced">{{ $t('orderDetails.shippingStatus') }}</h2>
            <div class="section-rule"></div>
            <p class="address-line" :class="`status-line--ship-${order.shippingstatus.status}`">{{ shippingStatusLine }}</p>
          </template>

          <template v-if="order.shippingaddress">
            <h2 class="block__title block__title--spaced">{{ $t('orderDetails.shippingAddress') }}</h2>
            <div class="section-rule"></div>

            <p class="address-line">{{ order.shippingaddress.address_line1 }}<template v-if="order.shippingaddress.address_line2">, {{ order.shippingaddress.address_line2 }}</template></p>
            <p class="address-line">{{ order.shippingaddress.city }}, {{ order.shippingaddress.state }} {{ order.shippingaddress.postal_code }}</p>
            <p class="address-line">{{ order.shippingaddress.country }}</p>
          </template>

          <h2 class="block__title block__title--spaced">{{ $t('orderDetails.items') }}</h2>
          <div class="section-rule"></div>

          <div class="lines">
            <component
              :is="line.onSale ? 'router-link' : 'div'"
              v-for="line in orderItems"
              :key="line.productId"
              :to="line.onSale ? `/products/${line.productId}` : undefined"
              class="line">
              <span class="line__info">
                <span class="line__name">{{ line.name }}</span>
                <span class="line__qty">&times;{{ line.qty }}</span>
              </span>
              <span class="line__price">&yen;{{ formatNumber(line.lineTotal) }}</span>
            </component>
          </div>

          <div class="summary-row summary-row--total">
            <span>{{ $t('orderDetails.total') }}</span>
            <span>&yen;{{ formatNumber(order.total_price) }}</span>
          </div>
        </section>
      </div>
    </div>
  </div>

  <div v-else-if="loading" class="not-found">
    <p class="not-found__title">{{ $t('common.loading') }}</p>
  </div>

  <div v-else class="not-found">
    <p class="not-found__title">{{ $t('orderDetails.notFound') }}</p>
    <router-link to="/history" class="not-found__link">&larr; {{ $t('orderDetails.backToHistory') }}</router-link>
  </div>
</template>

<script lang="ts">
import { parseISO } from 'date-fns'
import { defineComponent } from 'vue'

import { useCatalogStore } from '@/store/store/catalog'
import { useOrdersStore } from '@/store/store/orders'
import type { Order } from '@/types/api'
import { formatDate, formatNumber } from '@/utils/format'

interface OrderLine {
  productId: string
  name: string
  onSale: boolean
  qty: number
  lineTotal: number
}

export default defineComponent({
  name: 'OrderDetailsPage',

  props: {
    orderNumber: { type: String, required: true }
  },

  computed: {
    order (): Order | undefined {
      return useOrdersStore().byId(this.orderNumber)
    },
    loading (): boolean {
      return useOrdersStore().loading && !this.order
    },
    statusLabel (): string {
      if (!this.order) return ''
      return this.order.status.charAt(0).toUpperCase() + this.order.status.slice(1)
    },
    // "Shipped on {date}"/"Delivered on {date}" for the two states with a
    // meaningful date to show; the other three are just the bare label —
    // "Pending since {date}" reads odd for a status that hasn't happened yet.
    shippingStatusLine (): string {
      if (!this.order) return ''
      const { status, updated_at } = this.order.shippingstatus
      const date = this.formatTimestamp(updated_at)
      if (status === 'shipped') return this.$t('orderDetails.shippedOn', { date })
      if (status === 'delivered') return this.$t('orderDetails.deliveredOn', { date })
      const key = 'shipping' + status.charAt(0).toUpperCase() + status.slice(1)
      return this.$t(`orderDetails.${key}`)
    },
    // Each item carries its own product_name, kept for a product that was
    // deactivated since. The catalog (the store-page bundle, active products
    // only) is just the fallback for an older backend without the field, and
    // decides whether the line can link to a product page: a deactivated
    // product's detail page is a 404, so its line is plain text.
    orderItems (): OrderLine[] {
      if (!this.order) return []
      const catalog = useCatalogStore()
      return this.order.items.map(item => {
        const product = catalog.productById(item.product_id)
        return {
          productId: item.product_id,
          name: item.product_name || (product ? product.name : this.$t('orderDetails.unknownProduct')),
          onSale: Boolean(product),
          qty: item.quantity,
          // What was charged for the line; adds up to the order total.
          lineTotal: item.line_total
        }
      })
    }
  },

  created () {
    useCatalogStore().fetchAll()
    // A no-op for guests/non-fan roles, and already loaded on every page
    // once Header's own fetch resolves — this just covers a direct/refresh
    // landing straight on this page.
    useOrdersStore().fetchAll()
  },

  methods: {
    formatNumber,
    formatTimestamp (timestamp: string): string {
      return formatDate(parseISO(timestamp), 'MMM d, yyyy · h:mm a')
    }
  }
})
</script>

<style lang="scss" scoped>
.order-details-page {
  width: 100%;
  flex: 1;
  display: flex;
  flex-direction: column;
}

.hero {
  position: relative;
  padding: 24px 0 36px;
}

.back-link {
  display: inline-block;
  color: $color-gray-500;
  text-decoration: none;
  font-family: $font-content;
  font-weight: 700;
  font-size: 13px;

  &:hover {
    color: $color-brand;
  }
}

.hero__title {
  margin-top: 16px;
  font-family: $font-title;
  font-weight: 900;
  font-style: italic;
  font-size: clamp(28px, 5vw, 40px);
  color: $color-brand;
}

.content {
  padding-bottom: 90px;
}

.blocks {
  max-width: 560px;
  margin: 0 auto;
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.block {
  background: $color-white;
  border-radius: 20px;
  padding: 24px;
  box-shadow: 0 10px 24px -12px rgba($color-ink, .18);
}

.address-line {
  font-family: $font-content;
  font-size: 13.5px;
  color: $color-ink;

  &.status-line--confirmed {
    font-weight: 700;
    color: #1fa876;
  }

  &.status-line--cancelled {
    font-weight: 700;
    color: $color-error;
  }

  &.status-line--pending {
    font-weight: 700;
    color: $color-brand;
  }

  &.status-line--ship-shipped,
  &.status-line--ship-delivered {
    font-weight: 700;
    color: #1fa876;
  }

  &.status-line--ship-processing {
    font-weight: 700;
    color: #2a6fa8;
  }

  &.status-line--ship-cancelled {
    font-weight: 700;
    color: $color-error;
  }
}

.block__title {
  font-family: $font-title;
  font-weight: 900;
  font-size: 20px;
  color: $color-ink;

  &--spaced {
    margin-top: 20px;
  }
}

.section-rule {
  margin-top: 8px;
  margin-bottom: 16px;
  height: 3px;
  border-radius: 3px;
  background: linear-gradient(90deg, $color-brand, #f2b705, #1f8fd6, #b6379c, #1fa876);
}

.lines {
  display: flex;
  flex-direction: column;
  gap: 1px;
  background: $color-line;
  border: 1px solid $color-line;
  border-radius: 14px;
  overflow: hidden;
}

.line {
  background: $color-white;
  padding: 14px 16px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  text-decoration: none;
  color: inherit;
  transition: background .12s ease;

  &:where(a):hover {
    background: $color-gray-50;
  }
}

.line__info {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.line__name {
  font-family: $font-content;
  font-weight: 700;
  font-size: 14px;
  color: $color-ink;
}

.line__qty {
  font-family: $font-content;
  font-size: 12px;
  color: $color-gray-400;
}

.line__price {
  flex: none;
  font-family: $font-content;
  font-weight: 900;
  font-size: 14px;
  color: $color-ink;
  font-variant-numeric: tabular-nums;
}

.summary-row {
  margin-top: 16px;
  display: flex;
  justify-content: space-between;
  font-family: $font-content;
  font-size: 13.5px;
  color: $color-font-main;

  &--total {
    padding-top: 14px;
    border-top: 1px solid $color-line;
    font-weight: 900;
    font-size: 17px;
    color: $color-ink;
  }
}

.not-found {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 14px;
  padding: 80px 20px;
  text-align: center;
}

.not-found__title {
  font-family: $font-content;
  font-weight: 700;
  font-size: 16px;
  color: $color-ink;
}

.not-found__link {
  color: $color-brand;
  font-family: $font-content;
  font-weight: 700;
  font-size: 14px;
  text-decoration: none;

  &:hover {
    text-decoration: underline;
  }
}
</style>
