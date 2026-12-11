<template>
  <div class="daily-chart" ref="root">
    <ul class="legend">
      <li v-for="method in methods" :key="method">
        <span class="legend__key" :class="`legend__key--${method}`"></span>{{ $t(`eventAnalytics.method.${method}`) }}
      </li>
    </ul>

    <svg class="daily-chart__svg" :width="width" :height="height" role="img" :aria-label="ariaLabel">
      <g class="grid">
        <g v-for="tick in ticks" :key="tick">
          <line :x1="margin.left" :x2="width - margin.right" :y1="y(tick)" :y2="y(tick)" />
          <text :x="margin.left - 8" :y="y(tick)" dy="0.32em" text-anchor="end">{{ axisLabel(tick) }}</text>
        </g>
      </g>

      <g v-for="(row, index) in series" :key="row.day">
        <path v-for="segment in segments(row, index)" :key="segment.method" :d="segment.d" :class="`bar bar--${segment.method}`" />
        <text v-if="showDayLabel(index)" class="day-label" :x="bandCenter(index)" :y="height - margin.bottom + 18" text-anchor="middle">{{ dayLabel(row.day) }}</text>
        <rect
          class="hit"
          :x="margin.left + index * band"
          :y="margin.top"
          :width="band"
          :height="plotHeight"
          tabindex="0"
          :aria-label="rowSummary(row)"
          @pointerenter="active = index"
          @pointerleave="active = null"
          @focus="active = index"
          @blur="active = null"
        />
      </g>
    </svg>

    <div v-if="activeRow" class="tooltip" :style="tooltipStyle" role="status">
      <p class="tooltip__day">{{ dayLabel(activeRow.day, true) }}</p>
      <p v-for="method in methods" :key="method" class="tooltip__row">
        <span class="tooltip__key" :class="`tooltip__key--${method}`"></span>
        <strong>{{ valueLabel(activeRow[method][metric]) }}</strong>
        <span>{{ $t(`eventAnalytics.method.${method}`) }}</span>
      </p>
      <p class="tooltip__row tooltip__row--total">
        <strong>{{ valueLabel(activeRow[metric]) }}</strong>
        <span>{{ $t('eventAnalytics.total') }}</span>
      </p>
    </div>
  </div>
</template>

<script>
import { compactNumber, niceTicks, SALE_METHODS } from '@/utils/analytics'
import { formatDate, formatNumber } from '@/utils/format'

const BAR_MAX = 24
const GAP = 2
const RADIUS = 4

function localDate (day) {
  const [y, m, d] = day.split('-').map(Number)
  return new Date(y, m - 1, d)
}

// Tickets or revenue per Japan day, one stacked bar per day: direct sales at
// the base, lottery wins paid on top. Sized to its container, so its text stays
// readable on a phone.
export default {
  name: 'DailySalesChart',

  props: {
    // utils/analytics dailySeries()
    series: { type: Array, required: true },
    metric: { type: String, default: 'tickets', validator: value => ['tickets', 'revenue'].includes(value) }
  },

  data () {
    return {
      width: 640,
      height: 260,
      margin: { top: 12, right: 8, bottom: 30, left: 56 },
      active: null,
      observer: null
    }
  },

  computed: {
    methods () {
      return SALE_METHODS
    },
    plotWidth () {
      return Math.max(0, this.width - this.margin.left - this.margin.right)
    },
    plotHeight () {
      return this.height - this.margin.top - this.margin.bottom
    },
    band () {
      return this.series.length ? this.plotWidth / this.series.length : this.plotWidth
    },
    barWidth () {
      return Math.max(2, Math.min(BAR_MAX, this.band * 0.7))
    },
    ticks () {
      return niceTicks(Math.max(0, ...this.series.map(row => row[this.metric])))
    },
    top () {
      return this.ticks[this.ticks.length - 1]
    },
    // About one day label per 64px, always the first and the last.
    labelEvery () {
      return Math.max(1, Math.ceil(this.series.length / Math.max(1, Math.floor(this.plotWidth / 64))))
    },
    activeRow () {
      return this.active === null ? null : this.series[this.active]
    },
    tooltipStyle () {
      const left = this.bandCenter(this.active)
      const flip = left > this.width / 2
      return flip ? { right: `${this.width - left + 12}px`, top: `${this.margin.top}px` } : { left: `${left + 12}px`, top: `${this.margin.top}px` }
    },
    ariaLabel () {
      return this.$t('eventAnalytics.chartAria', { metric: this.$t(`eventAnalytics.metric.${this.metric}`), days: this.series.length })
    }
  },

  mounted () {
    this.measure()
    if (typeof ResizeObserver !== 'undefined') {
      this.observer = new ResizeObserver(() => this.measure())
      this.observer.observe(this.$refs.root)
    }
  },

  unmounted () {
    if (this.observer) this.observer.disconnect()
  },

  methods: {
    measure () {
      const width = this.$refs.root && this.$refs.root.clientWidth
      if (width) this.width = width
    },
    y (value) {
      return this.margin.top + this.plotHeight - (value / this.top) * this.plotHeight
    },
    bandCenter (index) {
      return this.margin.left + index * this.band + this.band / 2
    },
    // Each non-empty segment from the baseline up, a 2px gap between them; the
    // top one gets the rounded data end.
    segments (row, index) {
      const x = this.bandCenter(index) - this.barWidth / 2
      const parts = this.methods.filter(method => row[method][this.metric] > 0)
      let base = this.y(0)
      return parts.map((method, i) => {
        const h = (row[method][this.metric] / this.top) * this.plotHeight
        const isTop = i === parts.length - 1
        const gap = i > 0 ? GAP : 0
        const y0 = base - gap
        const y1 = y0 - Math.max(1, h - gap)
        base = y1
        return { method, d: this.barPath(x, y1, this.barWidth, y0 - y1, isTop) }
      })
    },
    barPath (x, y, w, h, rounded) {
      const r = rounded ? Math.min(RADIUS, w / 2, h) : 0
      return `M${x},${y + h}V${y + r}Q${x},${y} ${x + r},${y}H${x + w - r}Q${x + w},${y} ${x + w},${y + r}V${y + h}Z`
    },
    showDayLabel (index) {
      return index === 0 || index === this.series.length - 1 || (index % this.labelEvery === 0 && this.series.length - 1 - index >= this.labelEvery)
    },
    dayLabel (day, long = false) {
      return formatDate(localDate(day), this.$t(long ? 'eventAnalytics.dayFormatLong' : 'eventAnalytics.dayFormat'))
    },
    axisLabel (value) {
      return this.metric === 'revenue' ? `¥${compactNumber(value)}` : compactNumber(value)
    },
    valueLabel (value) {
      return this.metric === 'revenue' ? `¥${formatNumber(value)}` : formatNumber(value)
    },
    rowSummary (row) {
      const parts = this.methods.map(method => `${this.$t(`eventAnalytics.method.${method}`)} ${this.valueLabel(row[method][this.metric])}`)
      return `${this.dayLabel(row.day, true)}: ${parts.join(', ')}`
    }
  }
}
</script>

<style lang="scss" scoped>
.daily-chart {
  --series-direct: #257de0;
  --series-lottery: #f47230;

  position: relative;
  width: 100%;
}

.daily-chart__svg {
  display: block;
  overflow: visible;
}

.legend {
  display: flex;
  gap: 16px;
  margin: 0 0 8px;
  padding: 0;
  list-style: none;
  font-family: $font-content;
  font-size: 12px;
  color: $color-font-main;

  li {
    display: flex;
    align-items: center;
    gap: 6px;
  }
}

.legend__key {
  width: 10px;
  height: 10px;
  border-radius: 2px;

  &--direct { background: var(--series-direct); }
  &--lottery { background: var(--series-lottery); }
}

.grid {
  line {
    stroke: $color-line;
    stroke-width: 1;
    shape-rendering: crispEdges;
  }

  text {
    font-family: $font-content;
    font-size: 11px;
    fill: $color-gray-450;
  }
}

.day-label {
  font-family: $font-content;
  font-size: 11px;
  fill: $color-gray-450;
}

.bar {
  &--direct { fill: var(--series-direct); }
  &--lottery { fill: var(--series-lottery); }
}

.hit {
  fill: transparent;
  outline: none;
  cursor: default;

  &:focus-visible {
    stroke: $color-ink;
    stroke-width: 1;
  }
}

.tooltip {
  position: absolute;
  z-index: 2;
  min-width: 140px;
  padding: 8px 10px;
  border-radius: 8px;
  background: $color-white;
  box-shadow: 0 2px 8px rgba($color-gray-500, .2);
  font-family: $font-content;
  font-size: 12px;
  color: $color-font-main;
  pointer-events: none;

  p { margin: 0; }
}

.tooltip__day {
  margin-bottom: 4px !important;
  font-weight: 700;
  color: $color-ink;
}

.tooltip__row {
  display: flex;
  align-items: center;
  gap: 6px;

  strong { color: $color-ink; }

  &--total {
    margin-top: 4px !important;
    padding-top: 4px;
    border-top: 1px solid $color-line;
  }
}

.tooltip__key {
  width: 10px;
  height: 2px;
  border-radius: 1px;

  &--direct { background: var(--series-direct); }
  &--lottery { background: var(--series-lottery); }
}
</style>
