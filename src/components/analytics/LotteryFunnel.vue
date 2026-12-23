<template>
  <ol class="funnel">
    <li v-for="(stage, index) in stages" :key="stage.key" class="funnel__row" :data-stage="stage.key">
      <span class="funnel__label">{{ $t(`eventAnalytics.funnel.${stage.key}`) }}</span>
      <span class="funnel__track">
        <span v-if="stage.value > 0" class="funnel__bar" :class="`funnel__bar--${index}`" :style="{ width: barWidth(stage.value) }"></span>
        <span class="funnel__value">
          <strong>{{ formatNumber(stage.value) }}</strong>
          <span v-if="stage.shareOfPrevious !== null">{{ $t(`eventAnalytics.funnel.share.${stage.key}`, { share: percent(stage.shareOfPrevious) }) }}</span>
        </span>
      </span>
    </li>
  </ol>
</template>

<script lang="ts">
import { defineComponent } from 'vue'
import type { PropType } from 'vue'

import type { Schemas } from '@/types/api'
import { funnelStages, percent } from '@/utils/analytics'
import type { FunnelStage } from '@/utils/analytics'
import { formatNumber } from '@/utils/format'

// Entries → wins → paid wins, each bar's length against the entries, labeled
// with its count and its share of the stage before. One hue, lighter by stage.
export default defineComponent({
  name: 'LotteryFunnel',

  props: {
    // the `lottery` object of GET /analytics/concerts/{id}
    lottery: { type: Object as PropType<Schemas['LotteryFunnel']>, required: true }
  },

  computed: {
    stages (): FunnelStage[] {
      return funnelStages(this.lottery)
    },
    max (): number {
      return Math.max(1, ...this.stages.map(stage => stage.value))
    }
  },

  methods: {
    formatNumber,
    percent,
    barWidth (value: number): string {
      // Room is kept right of the longest bar for its label.
      return `${(value / this.max) * 70}%`
    }
  }
})
</script>

<style lang="scss" scoped>
.funnel {
  --stage-0: #1b64be;
  --stage-1: #338ced;
  --stage-2: #84b9f3;

  display: flex;
  flex-direction: column;
  gap: 12px;
  margin: 0;
  padding: 0;
  list-style: none;
  font-family: $font-content;
}

.funnel__row {
  display: grid;
  grid-template-columns: 96px 1fr;
  align-items: center;
  gap: 12px;
}

.funnel__label {
  font-size: 13px;
  color: $color-font-main;
}

.funnel__track {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}

.funnel__bar {
  height: 24px;
  border-radius: 0 4px 4px 0;

  &--0 { background: var(--stage-0); }
  &--1 { background: var(--stage-1); }
  &--2 { background: var(--stage-2); }
}

.funnel__value {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 6px;
  font-size: 12px;
  color: $color-gray-450;
  white-space: nowrap;

  strong {
    font-size: 14px;
    color: $color-ink;
  }
}
</style>
