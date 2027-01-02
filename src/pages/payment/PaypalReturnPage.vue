<template>
  <UiPageLoader v-if="capturing"/>

  <div v-else class="paypal-return-page">
    <div class="wrapper content">
      <div class="confirmation" :class="{ 'confirmation--declined': outcome === 'failed' }">
        <div class="confirmation__badge" :class="{ 'confirmation__badge--declined': outcome === 'failed', 'confirmation__badge--unconfirmed': outcome === 'unconfirmed' || outcome === 'processing' }">
          <template v-if="outcome === 'failed'">&times;</template>
          <template v-else-if="outcome === 'unconfirmed' || outcome === 'processing'">!</template>
          <template v-else>&check;</template>
        </div>

        <template v-if="outcome === 'success'">
          <h1 class="confirmation__title">{{ $t('paypalReturn.successTitle') }}</h1>
          <p class="confirmation__note">{{ $t('paypalReturn.successNote') }}</p>
        </template>
        <template v-else-if="outcome === 'unconfirmed'">
          <h1 class="confirmation__title">{{ $t('paypalReturn.unconfirmedTitle') }}</h1>
          <p class="confirmation__note">{{ $t('paypalReturn.unconfirmedNote') }}</p>
        </template>
        <template v-else-if="outcome === 'processing'">
          <h1 class="confirmation__title">{{ $t('paypalReturn.processingTitle') }}</h1>
          <p class="confirmation__note">{{ $t('paypalReturn.processingNote') }}</p>
        </template>
        <template v-else>
          <h1 class="confirmation__title confirmation__title--declined">{{ $t('paypalReturn.failedTitle') }}</h1>
          <p class="confirmation__note">{{ error || $t('paypalReturn.failedNote') }}</p>
        </template>

        <div class="confirmation__actions">
          <router-link v-if="detailsRoute" :to="detailsRoute" class="confirmation__btn">{{ $t('paypalReturn.viewDetails') }}</router-link>
          <router-link to="/history" class="confirmation__link">{{ $t('ticketPurchase.viewHistory') }}</router-link>
        </div>
      </div>
    </div>
  </div>
</template>

<script lang="ts">
import { defineComponent } from 'vue'
import type { RouteLocationRaw } from 'vue-router'

import type { ApiError } from '@/services/apiError'
import { PaymentService } from '@/services/payment/payment.service'
import UiPageLoader from '@/components/progress-loaders/UiPageLoader.vue'
import { useOrdersStore } from '@/store/store/orders'
import { useTicketsStore } from '@/store/events/tickets'
import type { Payment } from '@/types/api'
import { queryText } from '@/utils/query'

// While PayPal hasn't answered, ask the backend again a few times before
// saying "processing": its webhook may be settling this payment right now.
const RECHECKS = 3
const RECHECK_DELAY_MS = 2000

type Outcome = 'success' | 'processing' | 'unconfirmed' | 'failed'

const OUTCOMES: Record<Payment['status'], Outcome> = {
  success: 'success',
  // No definite answer from PayPal yet (held for review, or its answer was
  // lost). The money may still move and the order or ticket stays pending,
  // so it is neither a success nor a failure, and the fan must not be told
  // to pay again. The backend settles it later.
  pending: 'processing',
  failed: 'failed',
  cancelled: 'failed'
}

// Shared landing spot for PayPal's redirect back after the buyer approves
// on PayPal's own site (docs/api-spec.md §6 step 4-5) — one route handles
// both an order checkout and a direct-sale ticket checkout, since PayPal
// itself never says which kind this was; only the capture response
// (order_id vs ticket_id populated) tells us that, after the fact.
export default defineComponent({
  name: 'PaypalReturnPage',

  components: { UiPageLoader },

  data () {
    return {
      capturing: true,
      left: false,
      outcome: null as Outcome | null,
      orderId: null as string | null,
      ticketId: null as string | null,
      error: ''
    }
  },

  computed: {
    detailsRoute (): RouteLocationRaw | null {
      if (this.orderId) return { name: 'order-details', params: { orderNumber: this.orderId } }
      if (this.ticketId) return { name: 'ticket-details', params: { orderNumber: this.ticketId } }
      return null
    }
  },

  beforeUnmount () {
    this.left = true
  },

  async created () {
    const pgOrderId = queryText(this.$route.query.token)
    if (!pgOrderId) {
      this.error = this.$t('paypalReturn.missingToken')
      this.outcome = 'failed'
      this.capturing = false
      return
    }

    try {
      const response = await PaymentService.capturePaypal(pgOrderId)
      const payment = await this.waitForAnswer(response.data)
      this.orderId = payment.order_id
      this.ticketId = payment.ticket_id
      this.outcome = OUTCOMES[payment.status]

      // ordersStore/ticketsStore.fetchAll() is a once-per-session cache
      // (see each store's own `if (this.loaded && !force) return`) — it
      // was already populated with this order/ticket's PRE-payment
      // "pending" snapshot, either by Header's early fetch or by
      // CheckoutPage/TicketPurchasePage's own `.add()` call right before
      // the PayPal redirect. Without forcing a refetch here, "View
      // Details" below (and /history) would keep showing that stale
      // snapshot until an unrelated full page reload happened to reset
      // the store — looking exactly like a delayed webhook update when
      // it was really just a cache never being told anything changed.
      // A failed capture changes it too: the backend cancels the order or
      // ticket (declined, sold out, short on stock, or taken off sale).
      if (payment.status !== 'cancelled') {
        if (this.orderId) await useOrdersStore().fetchAll({ force: true })
        if (this.ticketId) await useTicketsStore().fetchAll({ force: true })
      }
    } catch (caught) {
      const err = caught as ApiError
      // A 5xx or no response at all doesn't mean the payment failed: the
      // capture can go through on PayPal's side while our side times out or
      // fails to record it (backend bugs.md #8). Don't say "nothing was
      // charged" then. Point the fan at History, refetched so it shows
      // whatever the backend recorded. A 4xx (e.g. 404 for a payment that
      // isn't theirs or was already settled) is a definite answer.
      if (err.isNetworkError || err.status >= 500) {
        this.outcome = 'unconfirmed'
        await Promise.all([
          useOrdersStore().fetchAll({ force: true }),
          useTicketsStore().fetchAll({ force: true })
        ]).catch(() => {})
      } else {
        this.outcome = 'failed'
        this.error = err.message
      }
    } finally {
      this.capturing = false
    }
  },

  methods: {
    async waitForAnswer (payment: Payment): Promise<Payment> {
      let latest = payment
      for (let i = 0; i < RECHECKS && latest.status === 'pending' && !this.left; i++) {
        await new Promise(resolve => setTimeout(resolve, RECHECK_DELAY_MS))
        try {
          const response = payment.order_id
            ? await PaymentService.getOrderStatus(payment.order_id)
            : await PaymentService.getTicketStatus(payment.ticket_id as string)
          // A lottery win can have several payments; only this one counts.
          if (response.data.pg_order_id === payment.pg_order_id) latest = response.data
        } catch {
          // Still unknown: ask again, or leave it as "processing".
        }
      }
      return latest
    }
  }
})
</script>

<style lang="scss" scoped>
.paypal-return-page {
  width: 100%;
  flex: 1;
  display: flex;
  flex-direction: column;
  justify-content: center;
}

.content {
  padding: 60px 0 100px;
}

.confirmation {
  text-align: center;
  padding: 70px 20px;
  background: $color-white;
  border-radius: 20px;
  box-shadow: 0 10px 24px -12px rgba($color-ink, .18);
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10px;
  max-width: 480px;
  margin: 0 auto;
}

.confirmation__badge {
  width: 56px;
  height: 56px;
  border-radius: 50%;
  background: #1fa876;
  color: $color-white;
  font-size: 28px;
  font-weight: 900;
  display: flex;
  align-items: center;
  justify-content: center;
  margin-bottom: 8px;

  &--unconfirmed {
    background: #d98e04;
  }

  &--declined {
    background: $color-error;
  }
}

.confirmation__title {
  font-family: $font-title;
  font-weight: 900;
  font-style: italic;
  font-size: 28px;
  color: $color-brand;

  &--declined {
    color: $color-error;
  }
}

.confirmation__note {
  font-family: $font-content;
  font-size: 14px;
  color: $color-font-main;
  max-width: 42ch;
}

.confirmation__actions {
  margin-top: 14px;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10px;
}

.confirmation__btn {
  border: none;
  border-radius: 999px;
  padding: 12px 26px;
  background: $color-brand;
  color: $color-white;
  text-decoration: none;
  font-family: $font-content;
  font-weight: 900;
  font-size: 14px;

  &:hover {
    background: $color-brand-deep;
  }
}

.confirmation__link {
  font-family: $font-content;
  font-weight: 700;
  font-size: 13px;
  color: $color-gray-500;
  text-decoration: none;

  &:hover {
    color: $color-brand;
  }
}
</style>
