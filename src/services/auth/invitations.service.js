import { BaseService } from '../base.service'
import { toApiError } from '../apiError'

// The invitation link's two public endpoints (backend docs/api-spec.md §2
// `Invitations`): the token from the email is the credential, so no bearer.
// Both answer 400 invitation_invalid for an unknown, expired, revoked or
// used token; accept also 409 email_in_use when the email has an account.
export class InvitationsService extends BaseService {
  static get entity () {
    return 'invitations'
  }

  // → { company_name, email, company_role, expires_at }
  static async preview (token) {
    try {
      const response = await this.request().get(`${this.entity}/preview`, { params: { token } })
      return this.responseWrapper(response, response.data)
    } catch (error) {
      throw toApiError(error)
    }
  }

  // Creates the invitee's manager account (verified); they then log in.
  static async accept ({ token, name, password }) {
    try {
      const response = await this.request().post(`${this.entity}/accept`, { token, name, password })
      return this.responseWrapper(response, response.data)
    } catch (error) {
      throw toApiError(error)
    }
  }
}
