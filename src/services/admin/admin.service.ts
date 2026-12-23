import { BaseService } from '../base.service'
import type { ResponseWrapper } from '../util'
import type { QueryOf, Schemas } from '@/types/api'

// The backend's /admin/* routes (docs/api-spec.md §2 `Admin users`, `Audit
// log`), all platform.users: accounts, any company's invitations, and the
// whole audit log. Through sendStaff, like every staff call.
export class AdminService extends BaseService {
  // params: q, role, company_id, page, limit → { page, limit, count, data: [UserOut] }
  static getUsers (params: QueryOf<'/admin/users', 'get'> = {}): Promise<ResponseWrapper<Schemas['AdminUsersPage']>> {
    return this.sendStaff(() => this.route('get', '/admin/users', { auth: true, query: params }))
  }

  // fields: any of is_active, company_role, role ('admin' | 'fan'); not role with company_role.
  static updateUser (userId: string, fields: Schemas['AdminUserUpdate']): Promise<ResponseWrapper<Schemas['UserOut']>> {
    return this.sendStaff(() => this.route('patch', '/admin/users/{user_id}', { auth: true, path: { user_id: userId }, body: fields }))
  }

  // params: company_id, action, target_type, target_id, actor_id, page, limit
  static getAudit (params: QueryOf<'/admin/audit', 'get'> = {}): Promise<ResponseWrapper<Schemas['AuditPage']>> {
    return this.sendStaff(() => this.route('get', '/admin/audit', { auth: true, query: params }))
  }

  static getCompanyInvitations (companyId: string): Promise<ResponseWrapper<Schemas['InvitationRead'][]>> {
    return this.sendStaff(() => this.route('get', '/admin/companies/{company_id}/invitations', { auth: true, path: { company_id: companyId } }))
  }

  static inviteToCompany (companyId: string, { email, companyRole }: { email: string, companyRole: Schemas['CompanyRole'] }): Promise<ResponseWrapper<Schemas['InvitationRead']>> {
    return this.sendStaff(() => this.route('post', '/admin/companies/{company_id}/invitations', {
      auth: true, path: { company_id: companyId }, body: { email, company_role: companyRole }
    }))
  }

  static resendCompanyInvitation (companyId: string, invitationId: string): Promise<ResponseWrapper<Schemas['InvitationRead']>> {
    return this.sendStaff(() => this.route('post', '/admin/companies/{company_id}/invitations/{invitation_id}/resend', {
      auth: true, path: { company_id: companyId, invitation_id: invitationId }
    }))
  }

  static revokeCompanyInvitation (companyId: string, invitationId: string): Promise<ResponseWrapper<Schemas['MessageResponse']>> {
    return this.sendStaff(() => this.route('delete', '/admin/companies/{company_id}/invitations/{invitation_id}', {
      auth: true, path: { company_id: companyId, invitation_id: invitationId }
    }))
  }
}
