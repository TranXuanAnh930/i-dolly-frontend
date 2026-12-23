import { BaseService } from '../base.service'
import type { ResponseWrapper } from '../util'
import type { Schemas } from '@/types/api'
import { toFormData } from '@/utils/formData'

// GET /products/all, GET /products/{id} — public, no auth. See
// docs/api-spec.md §5 (Marketplace) in the E-commerce backend repo for the
// full ProductRead shape: id, name, price, description, quantity,
// image_url, category (the category *name*, not its id).
//
// /products/all is unpaginated like every other "/all" list here — for a
// large catalog, GET /products/pagination ({page, limit, count, data}) or
// GET /products/filter (category/name/price-range + paging) are the real
// endpoints to reach for instead; not wired up here since only "fetch all"
// was asked for.
export class ProductsService extends BaseService {
  static override get entity (): string {
    return 'products'
  }

  // POST /products/add_product — a different path than the base class's
  // `/add`, and multipart/form-data (an optional `image` file). Response is
  // just {msg}, not the created product — callers should re-fetch the list.
  static override create (fields: Record<string, unknown> = {}): Promise<ResponseWrapper<Schemas['MessageResponse']>> {
    return this.call(() => this.request({ auth: true }).post<Schemas['MessageResponse']>(`${this.entity}/add_product`, toFormData(fields)))
  }

  // POST /products/add_with_detail — bundles product creation with its
  // AlbumDetail/MerchDetail row (fields.detail_kind: 'album' | 'merch',
  // plus idol_id/group_id and whichever kind-specific fields apply) into
  // one request, so a product is never left without one — see
  // ConsoleProductFormPage.vue and the backend's ProductWithDetailCreate.
  // Same multipart shape as create() above, just a different route/fields.
  static createWithDetail (fields: Record<string, unknown> = {}): Promise<ResponseWrapper<Schemas['MessageResponse']>> {
    return this.call(() => this.request({ auth: true }).post<Schemas['MessageResponse']>(`${this.entity}/add_with_detail`, toFormData(fields)))
  }

  // POST /products/{id}/image — replaces an existing product's image
  // without touching any other field.
  static uploadImage (id: string, file: Blob): Promise<ResponseWrapper<Schemas['MessageResponse']>> {
    return this.call(() => this.request({ auth: true }).post<Schemas['MessageResponse']>(`${this.entity}/${id}/image`, toFormData({ image: file })))
  }

  // GET /products/store-page — public, no auth. One bundled response for
  // the Store grid: every product with its album info, genre tags, and
  // resolved artist embedded, plus the group list the unit filter needs.
  static getStorePagePublic (): Promise<ResponseWrapper<Schemas['StorePageRead']>> {
    return this.call(() => this.request().get<Schemas['StorePageRead']>(`${this.entity}/store-page`))
  }

  // GET /products/{id}/detail — public, no auth. One bundled response for a
  // product's own detail page: the product (same shape as a store card) and
  // its pre-computed recommendations (same-artist + same-genre).
  static getDetailPublic (id: string): Promise<ResponseWrapper<Schemas['ProductDetailRead']>> {
    return this.call(() => this.request().get<Schemas['ProductDetailRead']>(`${this.entity}/${id}/detail`))
  }

  // GET /products/manager-products-page — manager/admin only (see
  // BaseService.getStaffPage). One bundled response for
  // ConsoleProductsPage's table: plain product rows only, no album_details.
  // A manager always gets their own company's products plus any ownerless
  // merch (the backend's "ownerless = manageable by anyone" rule), so
  // manager screens pass no companyId — the server ignores one from a
  // manager anyway. companyId is for admin screens only: it narrows to that
  // company (plus ownerless merch); omit it for every company.
  static getManagerProductsPage (companyId?: string): Promise<ResponseWrapper<Schemas['ManagerProductsPageRead']>> {
    return this.getStaffPage<Schemas['ManagerProductsPageRead']>('manager-products-page', companyId ? { company_id: companyId } : {})
  }

  // GET /products/manager-product-form-page — manager/admin only (see
  // BaseService.getStaffPage). One bundled response for
  // ConsoleProductFormPage: products (for the isEditing lookup) and the
  // idol/group owner pickers, scoped like getManagerProductsPage, plus
  // categories and colors (unscoped reference data). companyId is
  // admin-only, same as getManagerProductsPage.
  static getManagerProductFormPage (companyId?: string): Promise<ResponseWrapper<Schemas['ManagerProductFormPageRead']>> {
    return this.getStaffPage<Schemas['ManagerProductFormPageRead']>('manager-product-form-page', companyId ? { company_id: companyId } : {})
  }

  // DELETE /products/delete/{id} — manager/admin. A soft delete: sets
  // is_active=false and keeps the row and every past order line. The
  // product leaves every fan-facing read (store, search, detail 404s) and
  // every fan's cart; it still shows on the manager pages and in order
  // history. Same company scoping as update (403 for another company's).
  static deactivate (id: string): Promise<ResponseWrapper<Schemas['MessageResponse']>> {
    return this.sendStaff(() => this.request({ auth: true }).delete<Schemas['MessageResponse']>(`${this.entity}/delete/${id}`))
  }

  // PATCH /products/activate/{id} — manager/admin. Undoes deactivate():
  // back in the store, but not back in the carts it was removed from.
  static reactivate (id: string): Promise<ResponseWrapper<Schemas['MessageResponse']>> {
    return this.sendStaff(() => this.request({ auth: true }).patch<Schemas['MessageResponse']>(`${this.entity}/activate/${id}`))
  }

  // GET /products/{id}/sales — manager/admin only. Paginated
  // (page/limit), newest-first sales history for one product, `{page,
  // limit, count, data}` envelope. 403s if a manager doesn't own this
  // product (via its idol's/group's company_id). Still works for a
  // deactivated product — that's why removal is a deactivate, not a delete.
  static getSalesHistory (id: string, { page = 1, limit = 10 }: { page?: number, limit?: number } = {}): Promise<ResponseWrapper<Schemas['ProductSalesPageRead']>> {
    return this.call(() => this.request({ auth: true }).get<Schemas['ProductSalesPageRead']>(`${this.entity}/${id}/sales`, { params: { page, limit } }))
  }
}
