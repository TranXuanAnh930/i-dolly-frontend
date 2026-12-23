import { BaseService } from '../base.service'
import type { ResponseWrapper } from '../util'
import type { BodyOf, ManagerOrdersPage, Order } from '@/types/api'

// POST /order/checkout — fan-account-only server-side (a manager/admin or
// guest attempt 403s via FanOnlyPurchaseError). Returns the full created
// Order (id, status, items, shippingstatus, shippingaddress). The mock
// payment gateway always responds 200 — even a declined payment (simulate
// succ:false) comes back as a normal Order, just with status:"cancelled" —
// so callers must branch on `order.status`, not on the HTTP status, to know
// whether the payment actually went through.
export class OrderService extends BaseService {
  static override get entity (): string {
    return 'order'
  }

  static checkout (data: BodyOf<'/order/checkout', 'post'>): Promise<ResponseWrapper<Order>> {
    return this.call(() => this.request({ auth: true }).post<Order>(`${this.entity}/checkout`, data))
  }

  // GET /order/fetch_placed_order — every order this fan has ever placed
  // (each with items/shippingstatus/shippingaddress already populated, same
  // as checkout's response). 200 [] on no orders yet.
  static fetchAll (): Promise<ResponseWrapper<Order[]>> {
    return this.call(() => this.request({ auth: true }).get<Order[]>(`${this.entity}/fetch_placed_order`))
  }

  // GET /order/manager-orders-page — manager/admin only. Paginated
  // (page/limit query params), newest-first, `{page, limit, count, data}`
  // envelope like /products/pagination. Unlike the other manager-*-page
  // bundles (idols/groups/products), this one requires auth since orders
  // carry real customer purchase history — company_id is only honored
  // server-side for an admin (a manager is always scoped to their own
  // company_id regardless of what's passed).
  static getManagerOrdersPage ({ companyId, page = 1, limit = 10 }: { companyId?: string, page?: number, limit?: number } = {}): Promise<ResponseWrapper<ManagerOrdersPage>> {
    const params: Record<string, string | number> = { page, limit }
    if (companyId) params.company_id = companyId
    return this.call(() => this.request({ auth: true }).get<ManagerOrdersPage>(`${this.entity}/manager-orders-page`, { params }))
  }

  // PATCH /order/{id}/ship — manager/admin only, no request body. One
  // direction only (pending/processing -> shipped), company-scoped
  // server-side — 403s a manager whose company has no product in the
  // order, 400s an order that's already shipped/delivered/cancelled.
  // Returns the full updated Order; callers patch their own row's
  // shippingstatus straight from the response rather than refetching.
  static ship (orderId: string): Promise<ResponseWrapper<Order>> {
    return this.call(() => this.request({ auth: true }).patch<Order>(`${this.entity}/${orderId}/ship`))
  }
}
