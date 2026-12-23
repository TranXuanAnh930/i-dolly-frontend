import { BaseService } from '../base.service'
import type { ResponseWrapper } from '../util'
import type { Payment } from '@/types/api'

// Wraps /payment — only the bits a "paypal" gateway checkout needs once
// order.service.ts's checkout() / ticket.service.js's checkout() has
// already returned a "pending" order/ticket (see docs/api-spec.md §6's
// redirect + capture flow). The "mock" gateway never touches this service
// at all — it resolves synchronously inside the checkout call itself.
export class PaymentService extends BaseService {
  static override get entity (): string {
    return 'payment'
  }

  // GET /payment/status/order/{id} — re-fetches the Payment row for a
  // just-created pending order so the buyer can be sent to
  // pg_approval_url (PayPal's own approval page).
  static getOrderStatus (orderId: string): Promise<ResponseWrapper<Payment>> {
    return this.call(() => this.route('get', '/payment/status/order/{order_id}', { auth: true, path: { order_id: orderId } }))
  }

  // GET /payment/status/ticket/{id} — same, for a pending direct-sale
  // ticket purchase.
  static getTicketStatus (ticketId: string): Promise<ResponseWrapper<Payment>> {
    return this.call(() => this.route('get', '/payment/status/ticket/{ticket_id}', { auth: true, path: { ticket_id: ticketId } }))
  }

  // POST /payment/paypal/capture/{pg_order_id} — finalizes the payment once
  // PayPal redirects the buyer back with ?token=&PayerID= (token IS the
  // pg_order_id). Returns the updated PaymentResponse — whichever of
  // order_id/ticket_id is set says what this payment was for, since PayPal
  // itself never tells the frontend which kind of purchase this was.
  static capturePaypal (pgOrderId: string): Promise<ResponseWrapper<Payment>> {
    return this.call(() => this.route('post', '/payment/paypal/capture/{pg_order_id}', { auth: true, path: { pg_order_id: pgOrderId } }))
  }

  // POST /payment/paypal/cancel/{pg_order_id} — fan only. Called from
  // PayPal's cancel_url (?token= is the pg_order_id, as for capture).
  // Cancels the caller's pending PayPal payment and what it was for: a
  // direct-sale ticket or an order becomes "cancelled"; a lottery win's
  // ticket stays pending_payment until its deadline. Returns the
  // PaymentResponse (status "cancelled"). 404 when the payment isn't the
  // caller's or was already captured/cancelled — e.g. a reload, or a later
  // checkout in another tab already released it.
  static cancelPaypal (pgOrderId: string): Promise<ResponseWrapper<Payment>> {
    return this.call(() => this.route('post', '/payment/paypal/cancel/{pg_order_id}', { auth: true, path: { pg_order_id: pgOrderId } }))
  }
}
