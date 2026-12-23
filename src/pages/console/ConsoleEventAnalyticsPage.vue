<template>
  <div class="wrapper crud-page">
    <router-link :to="{ name: 'console-events' }" class="back-link">&larr; {{ $t('managerEventSales.backToEvents') }}</router-link>

    <div class="page-head">
      <h2 class="page-head__title">{{ $t('eventAnalytics.title', { title: eventTitle }) }}</h2>
      <router-link :to="{ name: 'console-events-sales', params: { id }, query: { title: eventTitle } }" class="head-link">{{ $t('eventAnalytics.salesHistory') }}</router-link>
    </div>

    <p class="caveat">{{ $t('eventAnalytics.caveat') }}</p>

    <p class="form-error" v-if="error">{{ error }}</p>
    <p class="empty-note" v-else-if="loading && !report">{{ $t('eventAnalytics.loading') }}</p>

    <template v-else-if="report">
      <dl class="tiles">
        <div class="tile" data-tile="tickets">
          <dt>{{ $t('eventAnalytics.tiles.tickets') }}</dt>
          <dd>{{ formatNumber(report.tickets_sold) }}</dd>
        </div>
        <div class="tile" data-tile="revenue">
          <dt>{{ $t('eventAnalytics.tiles.revenue') }}</dt>
          <dd>&yen;{{ formatNumber(report.revenue) }}</dd>
        </div>
        <div class="tile" data-tile="entries">
          <dt>{{ $t('eventAnalytics.tiles.entries') }}</dt>
          <dd>{{ formatNumber(report.lottery.entries) }}</dd>
        </div>
        <div class="tile" data-tile="win-rate">
          <dt>{{ $t('eventAnalytics.tiles.winRate') }}</dt>
          <dd>{{ percent(report.lottery.win_rate) }}</dd>
        </div>
        <div class="tile" data-tile="payment-rate">
          <dt>{{ $t('eventAnalytics.tiles.paymentRate') }}</dt>
          <dd>{{ percent(report.lottery.payment_rate) }}</dd>
        </div>
      </dl>

      <section class="card" aria-labelledby="daily-title">
        <div class="card__head">
          <h3 id="daily-title" class="card__title">{{ $t('eventAnalytics.dailyTitle', { metric: $t(`eventAnalytics.metric.${metric}`) }) }}</h3>
          <div class="controls">
            <div class="segmented" role="group" :aria-label="$t('eventAnalytics.metricLabel')">
              <button v-for="option in metrics" :key="option" type="button" :aria-pressed="metric === option" @click="metric = option">{{ $t(`eventAnalytics.metric.${option}`) }}</button>
            </div>
            <div class="segmented" role="group" :aria-label="$t('eventAnalytics.viewLabel')">
              <button v-for="option in views" :key="option" type="button" :aria-pressed="view === option" @click="view = option">{{ $t(`eventAnalytics.view.${option}`) }}</button>
            </div>
          </div>
        </div>

        <p v-if="!series.length" class="empty-note">{{ $t('eventAnalytics.noSales') }}</p>
        <DailySalesChart v-else-if="view === 'chart'" :series="series" :metric="metric" />
        <table v-else class="table">
          <thead>
            <tr>
              <th>{{ $t('eventAnalytics.day') }}</th>
              <th>{{ $t('eventAnalytics.method.direct') }}</th>
              <th>{{ $t('eventAnalytics.method.lottery') }}</th>
              <th>{{ $t('eventAnalytics.total') }}</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="row in series" :key="row.day">
              <td :data-label="$t('eventAnalytics.day')">{{ row.day }}</td>
              <td :data-label="$t('eventAnalytics.method.direct')">{{ valueLabel(row.direct[metric]) }}</td>
              <td :data-label="$t('eventAnalytics.method.lottery')">{{ valueLabel(row.lottery[metric]) }}</td>
              <td :data-label="$t('eventAnalytics.total')">{{ valueLabel(row[metric]) }}</td>
            </tr>
          </tbody>
        </table>
      </section>

      <section class="card" aria-labelledby="funnel-title">
        <div class="card__head">
          <h3 id="funnel-title" class="card__title">{{ $t('eventAnalytics.funnelTitle') }}</h3>
        </div>
        <LotteryFunnel v-if="report.lottery.entries" :lottery="report.lottery" />
        <p v-else class="empty-note">{{ $t('eventAnalytics.noEntries') }}</p>
      </section>
    </template>
  </div>
</template>

<script lang="ts">
import { defineComponent } from 'vue'

import DailySalesChart from '@/components/analytics/DailySalesChart.vue'
import LotteryFunnel from '@/components/analytics/LotteryFunnel.vue'
import type { ApiError } from '@/services/apiError'
import { AnalyticsService } from '@/services/analytics/analytics.service'
import type { ConcertAnalytics } from '@/types/api'
import { dailySeries, percent } from '@/utils/analytics'
import type { DayRow, SalesMetric } from '@/utils/analytics'
import { formatNumber } from '@/utils/format'
import { queryText } from '@/utils/query'

type View = 'chart' | 'table'

// One event's sales and lottery funnel, from the backend's analytics facts
// (GET /analytics/concerts/{id}, console.read): headline numbers, tickets or
// revenue per Japan day by sale method, and entries → wins → paid wins.
export default defineComponent({
  name: 'ConsoleEventAnalyticsPage',

  components: { DailySalesChart, LotteryFunnel },

  props: {
    id: { type: String, required: true }
  },

  data () {
    return {
      report: null as ConcertAnalytics | null,
      metrics: ['tickets', 'revenue'] as SalesMetric[],
      metric: 'tickets' as SalesMetric,
      views: ['chart', 'table'] as View[],
      view: 'chart' as View,
      loading: false,
      error: ''
    }
  },

  computed: {
    // From the events list link (query.title), as on the sales page.
    eventTitle (): string {
      return queryText(this.$route.query.title)
    },
    series (): DayRow[] {
      return this.report ? dailySeries(this.report.by_day) : []
    }
  },

  created () {
    this.fetchReport()
  },

  methods: {
    formatNumber,
    percent,
    async fetchReport () {
      this.loading = true
      this.error = ''
      try {
        const response = await AnalyticsService.getConcert(this.id)
        this.report = response.data
      } catch (caught) {
        const error = caught as ApiError
        if (!error.redirected) this.error = error.message
      } finally {
        this.loading = false
      }
    },
    valueLabel (value: number): string {
      return this.metric === 'revenue' ? `¥${formatNumber(value)}` : formatNumber(value)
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

  @include media_mobile {
    padding: 20px 16px 80px;
  }
}

.back-link,
.head-link {
  color: $color-gray-500;
  text-decoration: none;
  font-family: $font-content;
  font-weight: 700;
  font-size: 13px;

  &:hover {
    color: $color-brand;
  }
}

.back-link {
  align-self: flex-start;
}

.page-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
}

.page-head__title {
  font-family: $font-title;
  font-weight: 900;
  font-size: 22px;
  color: $color-ink;
}

.caveat {
  margin: -8px 0 0;
  font-family: $font-content;
  font-size: 12px;
  color: $color-gray-450;
}

.empty-note {
  font-family: $font-content;
  font-size: 14px;
  color: $color-gray-500;
  padding: 20px 0;
}

.tiles {
  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  gap: 12px;
  margin: 0;

  @include media_tablet {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }

  @include media_mobile {
    grid-template-columns: repeat(2, minmax(0, 1fr));

    .tile:last-child {
      grid-column: span 2;
    }
  }
}

.tile {
  padding: 14px 16px;
  border-radius: 16px;
  background: $color-white;
  box-shadow: 0 2px 4px 0 rgba($color-gray-500, .12), 0 0 1px 1px rgba($color-gray-500, .05);

  dt {
    font-family: $font-content;
    font-weight: 700;
    font-size: 12px;
    color: $color-gray-500;
  }

  dd {
    margin: 6px 0 0;
    font-family: $font-title;
    font-weight: 900;
    font-size: 24px;
    color: $color-ink;
    font-variant-numeric: tabular-nums;
  }
}

.card {
  padding: 16px 20px 20px;
  border-radius: 16px;
  background: $color-white;
  box-shadow: 0 2px 4px 0 rgba($color-gray-500, .12), 0 0 1px 1px rgba($color-gray-500, .05);
}

.card__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
  margin-bottom: 12px;
}

.card__title {
  font-family: $font-title;
  font-weight: 900;
  font-size: 16px;
  color: $color-ink;
}

.controls {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}

.segmented {
  display: inline-flex;
  border: 1.5px solid $color-line;
  border-radius: 999px;
  overflow: hidden;

  button {
    border: none;
    padding: 6px 12px;
    background: $color-white;
    font-family: $font-content;
    font-weight: 700;
    font-size: 12px;
    color: $color-gray-500;
    cursor: pointer;

    &[aria-pressed="true"] {
      background: $color-brand-tint;
      color: $color-brand-deep;
    }
  }
}

.table {
  width: 100%;
  border-collapse: collapse;
  font-family: $font-content;
  font-size: 13.5px;

  th, td {
    padding: 10px 12px;
    text-align: right;
    white-space: nowrap;
    font-variant-numeric: tabular-nums;

    &:first-child {
      text-align: left;
    }
  }

  th {
    font-weight: 700;
    color: $color-gray-500;
    font-size: 12px;
    border-bottom: 1px solid $color-line;
  }

  tbody tr {
    border-bottom: 1px solid $color-line;

    &:last-child {
      border-bottom: none;
    }
  }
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
