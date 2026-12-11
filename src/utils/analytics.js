// Shapes GET /analytics/concerts/{id} for the event analytics page. Days are
// Japan dates as 'YYYY-MM-DD' strings and stay strings: turning them into Date
// objects would shift them by the browser's time zone.

export const SALE_METHODS = ['direct', 'lottery']

function addDay (day) {
  const [y, m, d] = day.split('-').map(Number)
  const next = new Date(Date.UTC(y, m - 1, d + 1))
  return next.toISOString().slice(0, 10)
}

// One row per day from the first sale to the last, days without sales as
// zeros, each with both sale methods: [{ day, direct: { tickets, revenue },
// lottery: { tickets, revenue }, tickets, revenue }].
export function dailySeries (byDay) {
  if (!byDay || !byDay.length) return []
  const rows = new Map()
  for (const entry of byDay) {
    const row = rows.get(entry.day) || {}
    const method = SALE_METHODS.includes(entry.sale_method) ? entry.sale_method : 'direct'
    const cell = row[method] || { tickets: 0, revenue: 0 }
    row[method] = { tickets: cell.tickets + entry.tickets_sold, revenue: cell.revenue + entry.revenue }
    rows.set(entry.day, row)
  }
  const days = [...rows.keys()].sort()
  const series = []
  for (let day = days[0]; day <= days[days.length - 1]; day = addDay(day)) {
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
export function niceTicks (max, count = 4) {
  if (!(max > 0)) return [0, 1]
  const rough = max / count
  const power = 10 ** Math.floor(Math.log10(rough))
  const step = [1, 2, 5, 10].map(f => f * power).find(s => s >= rough)
  const wholeStep = Math.max(1, step)
  const ticks = []
  for (let tick = 0; tick < max + wholeStep; tick += wholeStep) {
    ticks.push(tick)
    if (tick >= max) break
  }
  return ticks
}

// Axis label: in full under 10,000, compact (10K, 1.2M) from there.
export function compactNumber (value) {
  if (Math.abs(value) < 10000) return value.toLocaleString('en-US')
  if (Math.abs(value) < 1000000) return `${trim(value / 1000)}K`
  return `${trim(value / 1000000)}M`
}

function trim (value) {
  return Number(value.toFixed(1)).toString()
}

// The lottery funnel's three stages, each with its share of the stage before.
export function funnelStages (lottery) {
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
export function percent (rate) {
  if (rate === null || rate === undefined) return '—'
  return `${Number((rate * 100).toFixed(1))}%`
}
