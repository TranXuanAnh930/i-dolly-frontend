import { BaseService } from '../base.service'

// The backend's /admin/* routes (docs/api-spec.md §2 `Admin users`, `Audit
// log`), all platform.users: accounts, any company's invitations, and the
// whole audit log. Through sendStaff, like every staff call.
export class AdminService extends BaseService {
  static get entity () {
    return 'admin'
  }

  // params: q, role, company_id, page, limit → { page, limit, count, data: [UserOut] }
  static getUsers (params = {}) {
    return this.sendStaff(() => this.request({ auth: true }).get(`${this.entity}/users`, { params }))
  }

  // fields: any of is_active, company_role, role ('admin' | 'fan'); not role with company_role.
  static updateUser (userId, fields) {
    return this.sendStaff(() => this.request({ auth: true }).patch(`${this.entity}/users/${userId}`, fields))
  }

  // params: company_id, action, target_type, target_id, actor_id, page, limit
  static getAudit (params = {}) {
    return this.sendStaff(() => this.request({ auth: true }).get(`${this.entity}/audit`, { params }))
  }

  static getCompanyInvitations (companyId) {
    return this.sendStaff(() => this.request({ auth: true }).get(`${this.entity}/companies/${companyId}/invitations`))
  }

  static inviteToCompany (companyId, { email, companyRole }) {
    return this.sendStaff(() => this.request({ auth: true }).post(`${this.entity}/companies/${companyId}/invitations`, { email, company_role: companyRole }))
  }

  static resendCompanyInvitation (companyId, invitationId) {
    return this.sendStaff(() => this.request({ auth: true }).post(`${this.entity}/companies/${companyId}/invitations/${invitationId}/resend`))
  }

  static revokeCompanyInvitation (companyId, invitationId) {
    return this.sendStaff(() => this.request({ auth: true }).delete(`${this.entity}/companies/${companyId}/invitations/${invitationId}`))
  }
}
