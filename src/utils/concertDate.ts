import { parseISO } from 'date-fns'

import type { Concert } from '@/types/api'

type Dated = Pick<Concert, 'event_datetime'>

export function hasStarted (concert: Dated, now = new Date()): boolean {
  return parseISO(concert.event_datetime) <= now
}

/**
 * The status to show. Sales stop when the concert starts (backend: Concert.is_open_for_sales), but the
 * backend only marks it completed some hours later.
 */
export function shownStatus (concert: Dated & Pick<Concert, 'status'>, now = new Date()): Concert['status'] {
  return concert.status !== 'cancelled' && hasStarted(concert, now) ? 'completed' : concert.status
}

/** Upcoming soonest first, past latest first. */
export function splitByDate<T extends Dated> (concerts: T[], now = new Date()): { upcoming: T[], past: T[] } {
  const byDate = [...concerts].sort((a, b) => parseISO(a.event_datetime).getTime() - parseISO(b.event_datetime).getTime())
  return {
    upcoming: byDate.filter(concert => !hasStarted(concert, now)),
    past: byDate.filter(concert => hasStarted(concert, now)).reverse()
  }
}
