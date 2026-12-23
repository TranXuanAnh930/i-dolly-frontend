import { describe, it, expect, vi, beforeEach } from 'vitest'

const { request } = vi.hoisted(() => ({ request: vi.fn() }))
vi.mock('../http.init', () => ({ createHttp: vi.fn(() => ({ request })) }))

const { createHttp } = await import('../http.init')
const { BaseService } = await import('../base.service')

describe('BaseService.route', () => {
  beforeEach(() => { vi.clearAllMocks() })

  it('fills path params, encoded, and sends query and auth', () => {
    BaseService.route('get', '/products/{id}/sales', { auth: true, path: { id: 'a/b' }, query: { page: 2, limit: 10 } })
    expect(createHttp).toHaveBeenCalledWith({ auth: true })
    expect(request).toHaveBeenCalledWith({
      method: 'get', url: 'products/a%2Fb/sales', params: { page: 2, limit: 10 }, data: undefined
    })
  })

  it('sends the body, without auth unless asked', () => {
    const body = { product_id: 'p', quantity: 1 }
    BaseService.route('post', '/cart/add_cart', { body })
    expect(createHttp).toHaveBeenCalledWith({ auth: false })
    expect(request).toHaveBeenCalledWith({ method: 'post', url: 'cart/add_cart', params: undefined, data: body })
  })

  it('passes the axios settings of a single call', () => {
    BaseService.route('put', '/profile/change-password', {
      auth: true, body: { old_password: 'a', new_password: 'b' }, config: { withCredentials: true }
    })
    expect(request).toHaveBeenCalledWith(expect.objectContaining({ withCredentials: true, url: 'profile/change-password' }))
  })
})
