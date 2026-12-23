import type { AxiosResponse } from 'axios'

/** What every service call resolves to: the response body (or a reshaped part of it) and the status. */
export class ResponseWrapper<T = unknown> {
  readonly data: T
  readonly status: number

  constructor (response: Pick<AxiosResponse, 'status'>, data: T) {
    this.data = data
    this.status = response.status
  }
}

// Errors: see ./apiError.ts (ApiError / toApiError).
