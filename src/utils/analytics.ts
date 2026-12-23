// Shapes GET /analytics/concerts/{id} for the event analytics page. Days are
// Japan dates as 'YYYY-MM-DD' strings and stay strings: turning them into Date
// objects would shift them by the browser's time zone.

import type { Schemas } from '@/types/api'

export const SALE_METHODS = ['direct', 'lottery'] as const
export type SaleMethod = typeof SALE_METHODS[number]
export type SalesMetric = 'tickets' | 'revenue'

interface DayCell {
  tickets: number
  revenue: number
}

export interface DayRow extends DayCell {
  day: string
  direct: DayCell
  lottery: DayCell
}

export interface FunnelStage {
  key: 'entries' | 'wins' | 'paid'
  value: number
  shareOfPrevious: number | null
}

function addDay (day: string): string {
  const [y = 0, m = 0, d = 0] = day.split('-').map(Number)
  const next = new Date(Date.UTC(y, m - 1, d + 1))
  return next.toISOString().slice(0, 10)
}

// One row per day from the first sale to the last, days without sales as
// zeros, each with both sale methods: [{ day, direct: { tickets, revenue },
// lottery: { tickets, revenue }, tickets, revenue }].
export function dailySeries (byDay: Schemas['SalesByDay'][] | null | undefined): DayRow[] {
  if (!byDay || !byDay.length) return []
  const rows = new Map<string, Partial<Record<SaleMethod, DayCell>>>()
  for (const entry of byDay) {
    const row = rows.get(entry.day) || {}
    const method = entry.sale_method === 'lottery' ? 'lottery' : 'direct'
    const cell = row[method] || { tickets: 0, revenue: 0 }
    row[method] = { tickets: cell.tickets + entry.tickets_sold, revenue: cell.revenue + entry.revenue }
    rows.set(entry.day, row)
  }
  const days = [...rows.keys()].sort()
  const last = days[days.length - 1] ?? ''
  const series: DayRow[] = []
  for (let day = days[0] ?? ''; day <= last; day = addDay(day)) {
    const row = rows.get(day) || {}
    const direct = row.direct || { tickets: 0, revenue: 0 }
    const lottery = row.lottery || { tickets: 0, revenue: 0 }
    series.push({
      day,
      direct,
      lottery,
      tickets: direct.tickets + lottery.tickets,
      revenue: direct.revenue + lottery.revenue
    })
  }
  return series
}

// Round axis ticks from 0 that reach at least `max`: steps of 1, 2 or 5 times
// a power of ten, about `count` of them.
export function niceTicks (max: number, count = 4): number[] {
  if (!(max > 0)) return [0, 1]
  const rough = max / count
  const power = 10 ** Math.floor(Math.log10(rough))
  const step = [1, 2, 5, 10].map(f => f * power).find(s => s >= rough) ?? 1
  const wholeStep = Math.max(1, step)
  const ticks: number[] = []
  for (let tick = 0; tick < max + wholeStep; tick += wholeStep) {
    ticks.push(tick)
    if (tick >= max) break
  }
  return ticks
}

// Axis label: in full under 10,000, compact (10K, 1.2M) from there.
export function compactNumber (value: number): string {
  if (Math.abs(value) < 10000) return value.toLocaleString('en-US')
  if (Math.abs(value) < 1000000) return `${trim(value / 1000)}K`
  return `${trim(value / 1000000)}M`
}

function trim (value: number): string {
  return Number(value.toFixed(1)).toString()
}

// The lottery funnel's three stages, each with its share of the stage before.
export function funnelStages (lottery: Schemas['LotteryFunnel'] | null | undefined): FunnelStage[] {
  const entries = lottery ? lottery.entries : 0
  const wins = lottery ? lottery.wins : 0
  const paid = lottery ? lottery.paid_wins : 0
  return [
    { key: 'entries', value: entries, shareOfPrevious: null },
    { key: 'wins', value: wins, shareOfPrevious: entries ? wins / entries : null },
    { key: 'paid', value: paid, shareOfPrevious: wins ? paid / wins : null }
  ]
}

// 0.425 → "42.5%", null → "—" (nothing to divide by yet).
export function percent (rate: number | null | undefined): string {
  if (rate === null || rate === undefined) return '—'
  return `${Number((rate * 100).toFixed(1))}%`
}
