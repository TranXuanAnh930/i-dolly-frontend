import { BaseService } from '../base.service'
import type { ResponseWrapper } from '../util'
import type { LotteryEntry, Schemas } from '@/types/api'

// Wraps the fan-facing lottery_preferences/lottery_entries routers, plus
// the manager-facing POST /lottery_campaigns/add (ConsoleEventFormPage.vue).
// Reading campaign data is a different path: GET /concerts/{id}/detail
// (concerts.service.ts) bundles it in already, not fetched through here.
// Paying for a won ticket is TicketService.payForWonTicket.
export class LotteryService extends BaseService {
  // POST /lottery_preferences/set — auth required. Replaces the fan's whole
  // ranked wishlist for this concert in one call; `ticketTypeIds` order IS
  // the rank (1st element = rank 1). A LotteryEntry.apply() call for any of
  // these tiers requires a matching preference to already exist (DB
  // trigger trg_lottery_entries_require_preference), so this must run
  // before the apply() calls below, not after.
  static setPreferences (concertId: string, ticketTypeIds: string[]): Promise<ResponseWrapper<Schemas['LotteryPreferenceRead'][]>> {
    return this.call(() => this.route('post', '/lottery_preferences/set', {
      auth: true, body: { concert_id: concertId, ticket_type_ids_in_order: ticketTypeIds }
    }))
  }

  // POST /lottery_entries/apply-batch — auth required, fan-account-only
  // server-side. Enters every tier the fan picked in one request: one
  // transaction and one rate-limit slot, so they either get all of them or
  // none. This replaced a per-tier loop over the single POST
  // /lottery_entries/apply — that endpoint still exists server-side, but it
  // costs a slot per call against a 3/60s budget, so a concert with more tiers
  // than that would 429 the tail of a submission with the earlier tiers
  // already committed. Ranking comes from setPreferences, not from the order
  // of this array.
  static applyToEntries (campaignIds: string[]): Promise<ResponseWrapper<LotteryEntry[]>> {
    return this.call(() => this.route('post', '/lottery_entries/apply-batch', { auth: true, body: { campaign_ids: campaignIds } }))
  }

  // GET /lottery_entries/mine — auth required. Every lottery entry this fan
  // has ever placed, across every concert/tier. 200 [] on none.
  static getMyEntries (): Promise<ResponseWrapper<LotteryEntry[]>> {
    return this.call(() => this.route('get', '/lottery_entries/mine', { auth: true }))
  }

  // GET /lottery_entries/concert/{id}/results — manager/admin, company-
  // scoped. One row per decided entry (won or lost) once draw_lottery has
  // committed. 200 [] on none — ambiguous on its own: it covers both "draw hasn't been
  // triggered at all" and "draw hasn't finished yet". Callers distinguish
  // those against store/events/lotteryDraw.ts's isDrawing/hasFailed state,
  // not from this response.
  static getResults (concertId: string): Promise<ResponseWrapper<Schemas['LotteryDrawResultRead'][]>> {
    return this.call(() => this.route('get', '/lottery_entries/concert/{concert_id}/results', { auth: true, path: { concert_id: concertId } }))
  }

  static create (fields: Schemas['LotteryCampaignCreate']): Promise<ResponseWrapper<Schemas['LotteryCampaignRead']>> {
    return this.call(() => this.route('post', '/lottery_campaigns/add', { auth: true, body: fields }))
  }
}
