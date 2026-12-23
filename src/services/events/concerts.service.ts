import { BaseService } from '../base.service'
import type { ResponseWrapper } from '../util'
import type { Concert, Schemas } from '@/types/api'

// GET /concerts/all, GET /concerts/{id} — public, no auth. See
// docs/api-spec.md §4 (Events & Ticketing) in the E-commerce backend repo
// for the full ConcertRead shape: id, venue_id, title, description,
// capacity, event_datetime, doors_open_at, company_id, status,
// created_at, updated_at. Pair with TicketTypesService (concert ticket
// tiers) and the concert-performers endpoint to build a full concert page.
export class ConcertsService extends BaseService {
  // GET /concerts/events-page — public, no auth. One bundled response for
  // the Events grid: every concert with its venue embedded.
  static getEventsPagePublic (): Promise<ResponseWrapper<Schemas['EventsPageRead']>> {
    return this.call(() => this.route('get', '/concerts/events-page', {}))
  }

  // GET /concerts/{id}/detail — public, works with or without auth. One
  // bundled response for a concert's own detail page: the concert, its
  // venue, its ticket types, the resolved idol lineup, the distinct
  // performing groups, and — personalized for whoever's logged in, false/
  // false for a guest — has_ticket/has_won_lottery. `auth: true` attaches
  // the bearer when one exists; the endpoint itself never requires it.
  static getDetailPublic (id: string): Promise<ResponseWrapper<Schemas['ConcertDetailRead']>> {
    return this.call(() => this.route('get', '/concerts/{id}/detail', { auth: true, path: { id } }))
  }

  // GET /concerts/manager-events-page — manager/admin only (see
  // BaseService.sendStaff). One bundled response for ConsoleEventsPage's
  // table and ConsoleEventFormPage's venue <select>: concerts (a manager's
  // own company's only) and venues (always every venue — the form's
  // dropdown needs all of them, not just ones already booked).
  static getManagerEventsPage (): Promise<ResponseWrapper<Schemas['ManagerEventsPageRead']>> {
    return this.sendStaff(() => this.route('get', '/concerts/manager-events-page', { auth: true }))
  }

  // PUT /concerts/lottery-draw/{id} — manager/admin only. Enqueues the
  // backend's async lottery-draw job for every open campaign on this
  // concert; the response is just a "queued" acknowledgement, not the
  // actual results — winners/losers show up once the worker finishes by
  // re-fetching the campaign(s) (status flips open → drawn) or the
  // affected fans' own lottery entries, not from this call's response.
  // store/events/lotteryDraw.ts owns that wait: it polls the concert detail
  // for the status flip and the caller's notifications for a
  // lottery_draw_failed row, so callers should go through its trigger()
  // rather than calling this directly.
  static drawLottery (id: string): Promise<ResponseWrapper<Schemas['MessageResponse']>> {
    return this.call(() => this.route('put', '/concerts/lottery-draw/{id}', { auth: true, path: { id } }))
  }

  static getByIdPublic (id: string): Promise<ResponseWrapper<Concert>> {
    return this.call(() => this.route('get', '/concerts/{id}', { path: { id } }))
  }

  static create (fields: Schemas['ConcertCreate']): Promise<ResponseWrapper<Concert>> {
    return this.call(() => this.route('post', '/concerts/add', { auth: true, body: fields }))
  }

  static update (id: string, fields: Schemas['ConcertUpdate']): Promise<ResponseWrapper<Concert>> {
    return this.call(() => this.route('put', '/concerts/update/{id}', { auth: true, path: { id }, body: fields }))
  }

  static remove (id: string): Promise<ResponseWrapper<Schemas['MessageResponse']>> {
    return this.call(() => this.route('delete', '/concerts/delete/{id}', { auth: true, path: { id } }))
  }
}
