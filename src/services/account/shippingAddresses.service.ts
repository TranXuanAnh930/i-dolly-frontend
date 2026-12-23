import { BaseService } from '../base.service'
import type { ResponseWrapper } from '../util'
import type { Schemas } from '@/types/api'

// POST /shipping_addresses/add, PUT .../update/{id}, DELETE .../delete/{id}
// — all require auth (any logged-in role). Every call is scoped to the caller's own addresses: update/delete
// 404 an id that isn't theirs, same as fetchById. ShippingAddress: id,
// user_id, address_line1, address_line2, city, postal_code (a plain string, 1-20 chars — hyphenated
// formats like "150-0001" are fine), state, country.
export class ShippingAddressesService extends BaseService {
  // GET /shipping_addresses/fetch — auth required. Only the caller's
  // own addresses, so /fetch rather than the /all every public list here uses.
  static fetchAll (): Promise<ResponseWrapper<Schemas['ShippingAddress'][]>> {
    return this.call(() => this.route('get', '/shipping_addresses/fetch', { auth: true }))
  }

  // GET /shipping_addresses/fetch_byid/{address_id} — auth required.
  // Returns only the caller's own address; any other id (including one
  // belonging to another user) 404s. The 404 is thrown as-is
  // (error.status === 404) for the caller to treat as "address not found".
  static fetchById (id: string): Promise<ResponseWrapper<Schemas['ShippingAddress']>> {
    return this.call(() => this.route('get', '/shipping_addresses/fetch_byid/{address_id}', { auth: true, path: { address_id: id } }))
  }

  static create (fields: Schemas['ShippingBase']): Promise<ResponseWrapper<Schemas['ShippingAddress']>> {
    return this.call(() => this.route('post', '/shipping_addresses/add', { auth: true, body: fields }))
  }

  static update (id: string, fields: Schemas['ShippingBase']): Promise<ResponseWrapper<Schemas['MessageResponse']>> {
    return this.call(() => this.route('put', '/shipping_addresses/update/{address_id}', { auth: true, path: { address_id: id }, body: fields }))
  }
}
