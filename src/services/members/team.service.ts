import { BaseService } from '../base.service'
import type { ResponseWrapper } from '../util'
import type { QueryOf, Schemas } from '@/types/api'

// An owner's own company team (backend docs/api-spec.md §2 `Company team`):
// every route needs members.manage. Goes through sendStaff, so a 403 (the
// owner just lost the role, say) reloads the user and leaves the page.
export class TeamService extends BaseService {
  // → [{ id, name, email, company_role, is_active, created_at }], oldest first
  static getMembers (): Promise<ResponseWrapper<Schemas['MemberRead'][]>> {
    return this.sendStaff(() => this.route('get', '/companies/me/members', { auth: true }))
  }

  static changeRole (userId: string, companyRole: Schemas['CompanyRole']): Promise<ResponseWrapper<Schemas['MemberRead']>> {
    return this.sendStaff(() => this.route('patch', '/companies/me/members/{user_id}', {
      auth: true, path: { user_id: userId }, body: { company_role: companyRole }
    }))
  }

  // Deactivates the account (it stays listed as inactive).
  static removeMember (userId: string): Promise<ResponseWrapper<Schemas['MemberRead']>> {
    return this.sendStaff(() => this.route('delete', '/companies/me/members/{user_id}', { auth: true, path: { user_id: userId } }))
  }

  // → [{ id, email, company_role, expires_at, is_expired, ... }], newest first
  static getInvitations (): Promise<ResponseWrapper<Schemas['InvitationRead'][]>> {
    return this.sendStaff(() => this.route('get', '/companies/me/invitations', { auth: true }))
  }

  static invite ({ email, companyRole }: { email: string, companyRole: Schemas['CompanyRole'] }): Promise<ResponseWrapper<Schemas['InvitationRead']>> {
    return this.sendStaff(() => this.route('post', '/companies/me/invitations', { auth: true, body: { email, company_role: companyRole } }))
  }

  // A new invitation (new id, new 7 days) replaces this one.
  static resend (invitationId: string): Promise<ResponseWrapper<Schemas['InvitationRead']>> {
    return this.sendStaff(() => this.route('post', '/companies/me/invitations/{invitation_id}/resend', { auth: true, path: { invitation_id: invitationId } }))
  }

  // The company's audit log (audit.read, owners): params action, target_type,
  // target_id, actor_id, page, limit → { page, limit, count, data }
  static getAudit (params: QueryOf<'/companies/me/audit', 'get'> = {}): Promise<ResponseWrapper<Schemas['AuditPage']>> {
    return this.sendStaff(() => this.route('get', '/companies/me/audit', { auth: true, query: params }))
  }

  static revoke (invitationId: string): Promise<ResponseWrapper<Schemas['MessageResponse']>> {
    return this.sendStaff(() => this.route('delete', '/companies/me/invitations/{invitation_id}', { auth: true, path: { invitation_id: invitationId } }))
  }
}
