import type { Ticket } from '@/types/api'

/** What a won lottery entry still offers the fan. */
export type WinState = 'unpaid' | 'paid' | 'expired' | 'cancelled'

const WIN_STATES: Record<Ticket['status'], WinState> = {
  pending_payment: 'unpaid',
  reserved: 'paid',
  paid: 'paid',
  used: 'paid',
  expired: 'expired',
  cancelled: 'cancelled'
}

/**
 * A won entry stays "won" after its ticket expires or its payment is declined, so the ticket decides.
 * Whether the deadline has passed is the server's call: a fan's clock may be wrong.
 */
export function winState (ticket: Ticket | undefined): WinState {
  return ticket ? WIN_STATES[ticket.status] : 'unpaid'
}
