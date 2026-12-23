import { BaseService } from '../base.service'
import type { ResponseWrapper } from '../util'
import type { CartDetail, Schemas } from '@/types/api'

// POST /Cart/add_cart, GET /Cart/see_cart, DELETE /Cart/delete_cart/{cart_id}
// — all require auth, and are fan-account-only server-side (anything else
// 403s via FanOnlyPurchaseError). Note the capitalized "/Cart" prefix and
// the action-verb paths (add_cart/see_cart/delete_cart) — this entity
// predates and doesn't follow the {entity}/all convention every other
// service here uses, so this class doesn't lean on BaseService's generic
// getAllPublic/create/update/remove.
export class CartService extends BaseService {
  static override get entity (): string {
    return 'cart'
  }

  // Adding an already-in-cart product increments its quantity server-side
  // rather than erroring — this doubles as the only way to increase a
  // line's quantity, since there's no separate "update quantity" endpoint.
  static add (productId: string, quantity = 1): Promise<ResponseWrapper<Schemas['CartRead']>> {
    return this.call(() => this.route('post', '/cart/add_cart', { auth: true, body: { product_id: productId, quantity } }))
  }

  // An empty cart is 200 {"items": [], "total_price": 0}, not an error.
  static fetch (): Promise<ResponseWrapper<CartDetail>> {
    return this.call(() => this.route('get', '/cart/see_cart', { auth: true }))
  }

  // Removes the whole line — there's no partial-quantity decrement, only
  // add (increment) and this (remove entirely).
  static override remove (cartId: string): Promise<ResponseWrapper<Schemas['MessageResponse']>> {
    return this.call(() => this.route('delete', '/cart/delete_cart/{cart_id}', { auth: true, path: { cart_id: cartId } }))
  }
}
