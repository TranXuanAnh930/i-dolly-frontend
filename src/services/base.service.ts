import qs from 'qs'
import type { AxiosError, AxiosInstance, AxiosResponse } from 'axios'
import { assert } from '@/core'

import { createHttp } from './http.init'
import type { HttpOptions } from './http.init'
import { ResponseWrapper } from './util'
import { toApiError } from './apiError'

type Id = string | number
type Params = Record<string, unknown>
/** Builds a fresh request each call, so a retry picks up a refreshed bearer. */
type Send<T> = () => Promise<AxiosResponse<T>>
// What the staff retry loop marks on an error it has already redirected for.
type StaffError = AxiosError & { redirected?: boolean, status?: number }

// The rate limiter's 429 detail reads "... try again after N seconds." —
// wait that long before the one retry. Capped at the limiter's own 60s
// window; the fallback covers a detail without a number in it.
const RATE_LIMIT_FALLBACK_SECONDS = 5
const RATE_LIMIT_MAX_SECONDS = 60

function _retryAfterMs (error: StaffError): number {
  const detail = (error.response?.data as { detail?: unknown } | undefined)?.detail ?? ''
  const match = typeof detail === 'string' ? detail.match(/(\d+)\s*seconds?/) : null
  const seconds = match ? Number(match[1]) : RATE_LIMIT_FALLBACK_SECONDS
  return Math.min(Math.max(seconds, 1), RATE_LIMIT_MAX_SECONDS) * 1000
}

/**
 * Sends a staff-only request (`send` must build a fresh `auth: true`
 * request each call, so a retry picks up a refreshed bearer) and recovers
 * from the errors those endpoints add:
 * - 401: refresh the access token and retry once; if that's impossible or
 *   the retry still 401s, drop the session and go to login.
 * - 403: the server doesn't consider this session staff — leave the staff
 *   area (AuthService.leaveStaffArea).
 * - 429: wait out the rate limit, then retry once.
 * An error that caused a redirect is flagged `redirected` so the page
 * doesn't flash its message on the way out.
 */
async function _sendStaffRequest<T> (send: Send<T>, attempt = { refreshed: false, backedOff: false }): Promise<AxiosResponse<T>> {
  try {
    return await send()
  } catch (caught) {
    const error = caught as StaffError
    const status = error.response?.status
    if (status === 429 && !attempt.backedOff) {
      await new Promise(resolve => setTimeout(resolve, _retryAfterMs(error)))
      return _sendStaffRequest(send, { ...attempt, backedOff: true })
    }
    if (status !== 401 && status !== 403) throw error

    // dynamic import for the same module-cycle reason as http.init.js
    const { AuthService } = await import('@/services/auth/auth.service')
    // other_company: the account may do this, just not to another company's record, so there's
    // nothing about it to reload.
    if (status === 403 && (error.response?.data as { code?: unknown } | undefined)?.code === 'other_company') throw error
    if (status === 403) {
      error.redirected = await AuthService.leaveStaffArea()
      throw error
    }
    if (!attempt.refreshed && AuthService.hasRefreshToken()) {
      try {
        await AuthService.refreshTokensOnce()
      } catch (caughtRefresh) {
        const refreshError = caughtRefresh as { status?: number }
        // A rejected refresh token (401) has already expired the session and
        // gone to login. A refresh that never got an answer (offline,
        // timeout) leaves the session alone — surface that error instead.
        if (refreshError.status !== 401) throw refreshError
        error.redirected = true
        throw error
      }
      return _sendStaffRequest(send, { ...attempt, refreshed: true })
    }
    AuthService.expireSession()
    error.redirected = true
    throw error
  }
}

export class BaseService {
  static get entity (): string {
    throw new Error('entity getter not defined')
  }
  /**
   * ------------------------------
   * @HELPERS
   * ------------------------------
   */

  static request (options: HttpOptions = { auth: false }): AxiosInstance {
    return createHttp(options)
  }

  static responseWrapper<T> (response: AxiosResponse, data: T): ResponseWrapper<T> {
    return new ResponseWrapper(response, data)
  }

  /** Sends one request and wraps its body; any failure becomes an ApiError. */
  static async call<T> (send: Send<T>): Promise<ResponseWrapper<T>> {
    try {
      const response = await send()
      return new ResponseWrapper(response, response.data)
    } catch (error) {
      throw toApiError(error)
    }
  }

  static querystring (obj: Params): string {
    return qs.stringify(obj, {
      encode: false
    })
  }

  /**
   * ------------------------------
   * @API_CALLS_PUBLIC
   * ------------------------------
   */

  /**
   * GET {entity}/all — this backend's "list everything" convention (see
   * docs/api-spec.md in the E-commerce backend repo): unpaginated, no auth.
   * An empty collection is 200 [] (§0: empty is never an error — a 404
   * always means a specific resource is missing).
   */
  static async getAllPublic (): Promise<ResponseWrapper<unknown>> {
    try {
      const response = await this.request().get(`${this.entity}/all`)
      return new ResponseWrapper(response, response.data)
    } catch (error) {
      throw toApiError(error)
    }
  }

  static async getListPublic (parameters: Params = {}): Promise<ResponseWrapper<{ content: unknown[], total: number }>> {
    assert.object(parameters)

    const params = { ...parameters }

    try {
      const response = await this.request().get(`${this.entity}`, { params })
      const data = {
        content: response.data.data,
        total: Number(response.headers['x-total-count'])
      }

      return new ResponseWrapper(response, data)
    } catch (error) {
      throw toApiError(error)
    }
  }

  static async getByIdPublic (id: Id): Promise<ResponseWrapper<unknown>> {
    assert.id(id, { required: true })

    try {
      const response = await this.request().get(`${this.entity}/${id}`)
      return new ResponseWrapper(response, response.data)
    } catch (error) {
      throw toApiError(error)
    }
  }

  /**
   * ------------------------------
   * @API_CALLS_PRIVATE
   * ------------------------------
   */

  /**
   * GET {entity}/{page} — the manager/admin settings-page bundles
   * (manager-idols-page, manager-events-page, ...). Manager/admin only and
   * company-scoped server-side: a manager always gets their own company's
   * rows, an admin every company's. 401/403/429 are handled by
   * _sendStaffRequest above; the thrown error carries `redirected` when
   * the visitor has already been sent elsewhere.
   */
  static getStaffPage<T = unknown> (page: string, params: Params = {}): Promise<ResponseWrapper<T>> {
    return this.sendStaff(() => this.request({ auth: true }).get<T>(`${this.entity}/${page}`, { params }))
  }

  /**
   * Any other manager/admin-only call, with the same 401/403/429 recovery
   * as getStaffPage. `send` builds the request (fresh each call, so a
   * retry picks up a refreshed bearer).
   */
  static async sendStaff<T> (send: Send<T>): Promise<ResponseWrapper<T>> {
    try {
      const response = await _sendStaffRequest(send)
      return new ResponseWrapper(response, response.data)
    } catch (error) {
      const apiError = toApiError(error)
      apiError.redirected = Boolean((error as StaffError | null)?.redirected)
      throw apiError
    }
  }

  static async getById (id: Id): Promise<ResponseWrapper<unknown>> {
    assert.id(id, { required: true })

    try {
      const response = await this.request({ auth: true }).get(`${this.entity}/${id}`)
      return new ResponseWrapper(response, response.data.data)
    } catch (error) {
      throw toApiError(error)
    }
  }

  /**
   * POST {entity}/add — the manager/admin write convention shared by
   * idols, groups, concerts, venues, ticket_types and management_companies
   * (see docs/api-spec.md in the E-commerce backend repo). `data` may be a
   * plain object (sent as JSON) or a FormData instance (for the two
   * entities — idols, products — whose /add endpoint is multipart).
   */
  static async create (data: Params | FormData = {}): Promise<ResponseWrapper<unknown>> {
    try {
      const response = await this.request({ auth: true }).post(`${this.entity}/add`, data)
      return new ResponseWrapper(response, response.data)
    } catch (error) {
      throw toApiError(error)
    }
  }

  static async update (id: Id, data: Params = {}): Promise<ResponseWrapper<unknown>> {
    assert.id(id, { required: true })
    assert.object(data, { required: true })

    try {
      const response = await this.request({ auth: true }).put(`${this.entity}/update/${id}`, data)
      return new ResponseWrapper(response, response.data)
    } catch (error) {
      throw toApiError(error)
    }
  }

  static async remove (id: Id): Promise<ResponseWrapper<unknown>> {
    assert.id(id, { required: true })

    try {
      const response = await this.request({ auth: true }).delete(`${this.entity}/delete/${id}`)
      return new ResponseWrapper(response, response.data)
    } catch (error) {
      throw toApiError(error)
    }
  }
}
