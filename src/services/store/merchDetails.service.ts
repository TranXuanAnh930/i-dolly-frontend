import { BaseService } from '../base.service'
import type { ResponseWrapper } from '../util'
import type { Schemas } from '@/types/api'

// GET /merch_details/{product_id} — public, no auth. PUT
// /merch_details/update/{product_id} — manager/admin, edition/color_id
// only (idol_id/group_id are immutable after creation, same convention as
// AlbumDetailsService). See ConsoleProductFormPage.vue, the only caller —
// it fetches a merch product's current detail row to prefill the edit form,
// then bundles the update into the same save as the base product fields.
export class MerchDetailsService extends BaseService {
  static getByIdPublic (productId: string): Promise<ResponseWrapper<Schemas['MerchDetailRead']>> {
    return this.call(() => this.route('get', '/merch_details/{product_id}', { path: { product_id: productId } }))
  }

  static update (productId: string, fields: Schemas['MerchDetailUpdate']): Promise<ResponseWrapper<Schemas['MerchDetailRead']>> {
    return this.call(() => this.route('put', '/merch_details/update/{product_id}', {
      auth: true, path: { product_id: productId }, body: fields
    }))
  }
}
