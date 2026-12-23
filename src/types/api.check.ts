// Compile-time checks that the routes the typed services call still exist in the generated schema
// with a JSON 200 body. A renamed route or a dropped response_model turns one of these into `never`
// and fails `npm run typecheck`, after `npm run gen:api` picks the change up.
import type { ResponseOf } from './api'

type Exists<T> = [T] extends [never] ? false : true

export const routesExist: [
  Exists<ResponseOf<'/order/checkout', 'post'>>,
  Exists<ResponseOf<'/order/fetch_placed_order', 'get'>>,
  Exists<ResponseOf<'/order/manager-orders-page', 'get'>>,
  Exists<ResponseOf<'/order/{order_id}/ship', 'patch'>>,
  Exists<ResponseOf<'/cart/see_cart', 'get'>>,
  Exists<ResponseOf<'/payment/status/order/{order_id}', 'get'>>,
  Exists<ResponseOf<'/payment/paypal/capture/{pg_order_id}', 'post'>>,
  Exists<ResponseOf<'/analytics/concerts/{concert_id}', 'get'>>,
  Exists<ResponseOf<'/products/store-page', 'get'>>,
  Exists<ResponseOf<'/products/{id}/sales', 'get'>>
] = [true, true, true, true, true, true, true, true, true, true]
