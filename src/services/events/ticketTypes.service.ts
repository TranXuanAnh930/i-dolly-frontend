import { BaseService } from '../base.service'
import type { ResponseWrapper } from '../util'
import type { Schemas } from '@/types/api'

// GET /ticket_types/concert/{concert_id} — public, no auth. This entity has
// no `/all` route (ticket types are always scoped to one concert). See
// docs/api-spec.md §4 (Events & Ticketing) in the E-commerce backend repo
// for the full TicketTypeRead shape: id, concert_id, tier, price,
// total_quantity, sold_quantity, sale_method ('direct' | 'lottery'),
// created_at.
export class TicketTypesService extends BaseService {
  static getByConcertPublic (concertId: string): Promise<ResponseWrapper<Schemas['TicketTypeRead'][]>> {
    return this.call(() => this.route('get', '/ticket_types/concert/{concert_id}', { path: { concert_id: concertId } }))
  }

  // GET /ticket_types/{id} — public, no auth. Used to resolve a bare
  // ticket_type_id back to its tier/price/concert_id — e.g. a
  // LotteryCampaign only carries ticket_type_id, not the tier itself.
  static getByIdPublic (id: string): Promise<ResponseWrapper<Schemas['TicketTypeRead']>> {
    return this.call(() => this.route('get', '/ticket_types/{id}', { path: { id } }))
  }

  static create (fields: Schemas['TicketTypeCreate']): Promise<ResponseWrapper<Schemas['TicketTypeRead']>> {
    return this.call(() => this.route('post', '/ticket_types/add', { auth: true, body: fields }))
  }
}
