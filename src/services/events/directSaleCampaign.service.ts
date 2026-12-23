import { BaseService } from '../base.service'
import type { ResponseWrapper } from '../util'
import type { Schemas } from '@/types/api'

// Wraps /direct_sale_campaigns — the direct-sale mirror of
// lottery_campaigns (see lottery.service.ts's own comment): a time-boxed
// on-sale window for one direct-sale ticket tier. checkout_ticket requires
// an open, in-window campaign to exist before it'll sell a ticket for that
// tier, so a direct-sale tier is only really "on sale" while one of these
// says so. Campaign data itself is read straight off
// GET /concerts/{id}/detail (concerts.service.ts) — this service only
// exists for the manager-facing add (ConsoleEventFormPage.vue).
export class DirectSaleCampaignService extends BaseService {
  static create (fields: Schemas['DirectSaleCampaignCreate']): Promise<ResponseWrapper<Schemas['DirectSaleCampaignRead']>> {
    return this.call(() => this.route('post', '/direct_sale_campaigns/add', { auth: true, body: fields }))
  }
}
