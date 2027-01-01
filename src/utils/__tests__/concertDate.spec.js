import { describe, expect, it } from 'vitest'

import { hasStarted, shownStatus, splitByDate } from '../concertDate'

const now = new Date('2027-01-01T12:00:00Z')
const at = (event_datetime, status = 'on_sale') => ({ event_datetime, status })

describe('concertDate', () => {
  it('counts a concert as started from its start time, in any offset', () => {
    expect(hasStarted(at('2027-01-01T12:00:00Z'), now)).toBe(true)
    expect(hasStarted(at('2027-01-01T12:00:01Z'), now)).toBe(false)
    expect(hasStarted(at('2027-01-01T20:59:00+09:00'), now)).toBe(true)
  })

  it('shows a started concert as completed unless it was cancelled', () => {
    for (const status of ['scheduled', 'on_sale', 'sold_out', 'completed']) {
      expect(shownStatus(at('2026-10-07T10:00:00Z', status), now)).toBe('completed')
    }
    expect(shownStatus(at('2026-10-07T10:00:00Z', 'cancelled'), now)).toBe('cancelled')
    expect(shownStatus(at('2027-02-01T10:00:00Z', 'sold_out'), now)).toBe('sold_out')
  })

  it('lists upcoming concerts soonest first and past ones latest first', () => {
    const [oct, dec, feb, mar] = ['2026-10-07', '2026-12-20', '2027-02-01', '2027-03-01'].map(day => at(`${day}T10:00:00Z`))
    const input = [mar, oct, feb, dec]

    expect(splitByDate(input, now)).toEqual({ upcoming: [feb, mar], past: [dec, oct] })
    expect(input).toEqual([mar, oct, feb, dec])
  })
})
