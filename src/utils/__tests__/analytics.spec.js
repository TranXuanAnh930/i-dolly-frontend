import { describe, it, expect } from 'vitest'

import { compactNumber, dailySeries, funnelStages, niceTicks, percent } from '../analytics'

describe('dailySeries', () => {
  it('fills the days between the first and last sale, with both methods on every day', () => {
    const series = dailySeries([
      { day: '2026-12-30', sale_method: 'direct', tickets_sold: 2, revenue: 17600 },
      { day: '2027-01-02', sale_method: 'lottery', tickets_sold: 1, revenue: 9900 },
      { day: '2026-12-30', sale_method: 'lottery', tickets_sold: 3, revenue: 29700 }
    ])
    expect(series.map(row => row.day)).toEqual(['2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02'])
    expect(series[0]).toEqual({
      day: '2026-12-30',
      direct: { tickets: 2, revenue: 17600 },
      lottery: { tickets: 3, revenue: 29700 },
      tickets: 5,
      revenue: 47300
    })
    expect(series[1].tickets).toBe(0)
    expect(series[3].direct).toEqual({ tickets: 0, revenue: 0 })
  })

  it('adds up rows of the same day and method, and is empty with no sales', () => {
    const series = dailySeries([
      { day: '2027-03-01', sale_method: 'direct', tickets_sold: 1, revenue: 100 },
      { day: '2027-03-01', sale_method: 'direct', tickets_sold: 2, revenue: 200 }
    ])
    expect(series).toEqual([{ day: '2027-03-01', direct: { tickets: 3, revenue: 300 }, lottery: { tickets: 0, revenue: 0 }, tickets: 3, revenue: 300 }])
    expect(dailySeries([])).toEqual([])
    expect(dailySeries(undefined)).toEqual([])
  })
})

describe('niceTicks', () => {
  it('steps by 1, 2 or 5 times a power of ten from 0 to at least the max', () => {
    expect(niceTicks(7)).toEqual([0, 2, 4, 6, 8])
    expect(niceTicks(45000)).toEqual([0, 20000, 40000, 60000])
    expect(niceTicks(1)).toEqual([0, 1])
    expect(niceTicks(0)).toEqual([0, 1])
  })
})

describe('compactNumber', () => {
  it('is in full under 10,000 and compact from there', () => {
    expect(compactNumber(9500)).toBe('9,500')
    expect(compactNumber(20000)).toBe('20K')
    expect(compactNumber(1250000)).toBe('1.3M')
  })
})

describe('funnelStages and percent', () => {
  it('gives each stage its share of the one before', () => {
    const stages = funnelStages({ entries: 200, wins: 50, losses: 150, paid_wins: 40 })
    expect(stages.map(s => [s.key, s.value, s.shareOfPrevious])).toEqual([['entries', 200, null], ['wins', 50, 0.25], ['paid', 40, 0.8]])
    expect(funnelStages({ entries: 0, wins: 0, losses: 0, paid_wins: 0 })[1].shareOfPrevious).toBeNull()
  })

  it('formats a rate, or a dash when there is none yet', () => {
    expect(percent(0.4256)).toBe('42.6%')
    expect(percent(1)).toBe('100%')
    expect(percent(null)).toBe('—')
  })
})
