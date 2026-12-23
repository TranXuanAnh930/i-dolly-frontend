import { BaseService } from '../base.service'
import type { ResponseWrapper } from '../util'
import type { Schemas, Ticket } from '@/types/api'

// POST /tickets/checkout — direct-sale purchase, fan-account-only
// server-side (a manager/admin or guest attempt 403s via
// FanOnlyPurchaseError). Returns the created Ticket with its ticket_type
// (tier/price/concert_id) already nested. The mock payment gateway always
// responds 200 — even a declined payment (simulate_succ:false) comes back
// as a normal Ticket, just with status:"cancelled" — so callers must branch
// on `ticket.status`, not on the HTTP status, same convention as
// OrderService.checkout.
export class TicketService extends BaseService {
  static checkout (data: Schemas['TicketCheckoutCreate']): Promise<ResponseWrapper<Ticket>> {
    return this.call(() => this.route('post', '/tickets/checkout', { auth: true, body: data }))
  }

  // POST /tickets/{ticket_id}/checkout — pays for a ticket a lottery draw
  // already created (status "pending_payment", lottery_entry_id set) — see
  // LotteryPaymentPage.vue. Distinct from checkout() above, which creates a
  // brand-new direct-sale ticket; here the ticket (and its type) already
  // exist, so only amount/gateway/idempotency_key are sent, not a
  // ticket_type_id. Same status convention as checkout(): a declined mock
  // payment still comes back 200, with ticket.status "cancelled".
  static payForWonTicket (ticketId: string, data: Schemas['WonTicketCheckoutCreate']): Promise<ResponseWrapper<Ticket>> {
    return this.call(() => this.route('post', '/tickets/{ticket_id}/checkout', { auth: true, path: { ticket_id: ticketId }, body: data }))
  }

  // GET /tickets/mine — every ticket this fan has ever bought or been
  // issued (each with ticket_type already populated). 200 [] on none yet.
  static fetchAll (): Promise<ResponseWrapper<Ticket[]>> {
    return this.call(() => this.route('get', '/tickets/mine', { auth: true }))
  }

  // GET /tickets/concert/{id}/sales — manager/admin only. Paginated ticket
  // sales history for one concert, mirroring ProductsService.getSalesHistory.
  static getConcertSalesHistory (concertId: string, { page = 1, limit = 10 }: { page?: number, limit?: number } = {}): Promise<ResponseWrapper<Schemas['TicketSalesPageRead']>> {
    return this.call(() => this.route('get', '/tickets/concert/{concert_id}/sales', {
      auth: true, path: { concert_id: concertId }, query: { page, limit }
    }))
  }
}
