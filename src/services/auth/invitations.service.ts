import { BaseService } from '../base.service'
import type { ResponseWrapper } from '../util'
import type { Schemas } from '@/types/api'

// The invitation link's two public endpoints (backend docs/api-spec.md §2
// `Invitations`): the token from the email is the credential, so no bearer.
// Both answer 400 invitation_invalid for an unknown, expired, revoked or
// used token; accept also 409 email_in_use when the email has an account.
export class InvitationsService extends BaseService {
  // → { company_name, email, company_role, expires_at }
  static preview (token: string): Promise<ResponseWrapper<Schemas['InvitationPreview']>> {
    return this.call(() => this.route('get', '/invitations/preview', { query: { token } }))
  }

  // Creates the invitee's manager account (verified); they then log in.
  static accept ({ token, name, password }: Schemas['InvitationAccept']): Promise<ResponseWrapper<Schemas['UserOut']>> {
    return this.call(() => this.route('post', '/invitations/accept', { body: { token, name, password } }))
  }
}
