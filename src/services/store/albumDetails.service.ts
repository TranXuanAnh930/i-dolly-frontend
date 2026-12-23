import { BaseService } from '../base.service'
import type { ResponseWrapper } from '../util'
import type { Schemas } from '@/types/api'

// GET /album_details/all, GET /album_details/{product_id} — public, no
// auth. See docs/api-spec.md §5 (Marketplace) in the E-commerce backend
// repo for the full AlbumDetailRead shape: product_id, idol_id, group_id,
// release_date, track_count, format. No image field of its own — that
// used to be cover_image_url here, dropped in favor of the base product's
// own image_url (see ReleaseCard.vue's coverPhoto). Each row extends a
// base ProductsService product — pair the two to render an album card
// (base product for name/price/image, this for release/track/genre info).
export class AlbumDetailsService extends BaseService {
  static getByIdPublic (productId: string): Promise<ResponseWrapper<Schemas['AlbumDetailRead']>> {
    return this.call(() => this.route('get', '/album_details/{product_id}', { path: { product_id: productId } }))
  }

  static update (productId: string, fields: Schemas['AlbumDetailUpdate']): Promise<ResponseWrapper<Schemas['AlbumDetailRead']>> {
    return this.call(() => this.route('put', '/album_details/update/{product_id}', {
      auth: true, path: { product_id: productId }, body: fields
    }))
  }
}
