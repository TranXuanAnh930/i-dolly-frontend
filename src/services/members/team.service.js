import { BaseService } from '../base.service'

// An owner's own company team (backend docs/api-spec.md §2 `Company team`):
// every route needs members.manage. Goes through sendStaff, so a 403 (the
// owner just lost the role, say) reloads the user and leaves the page.
export class TeamService extends BaseService {
  static get entity () {
    return 'companies/me'
  }

  // → [{ id, name, email, company_role, is_active, created_at }], oldest first
  static getMembers () {
    return this.sendStaff(() => this.request({ auth: true }).get(`${this.entity}/members`))
  }

  static changeRole (userId, companyRole) {
    return this.sendStaff(() => this.request({ auth: true }).patch(`${this.entity}/members/${userId}`, { company_role: companyRole }))
  }

  // Deactivates the account (it stays listed as inactive).
  static removeMember (userId) {
    return this.sendStaff(() => this.request({ auth: true }).delete(`${this.entity}/members/${userId}`))
  }

  // → [{ id, email, company_role, expires_at, is_expired, ... }], newest first
  static getInvitations () {
    return this.sendStaff(() => this.request({ auth: true }).get(`${this.entity}/invitations`))
  }

  static invite ({ email, companyRole }) {
    return this.sendStaff(() => this.request({ auth: true }).post(`${this.entity}/invitations`, { email, company_role: companyRole }))
  }

  // A new invitation (new id, new 7 days) replaces this one.
  static resend (invitationId) {
    return this.sendStaff(() => this.request({ auth: true }).post(`${this.entity}/invitations/${invitationId}/resend`))
  }

  // The company's audit log (audit.read, owners): params action, target_type,
  // target_id, actor_id, page, limit → { page, limit, count, data }
  static getAudit (params = {}) {
    return this.sendStaff(() => this.request({ auth: true }).get(`${this.entity}/audit`, { params }))
  }

  static revoke (invitationId) {
    return this.sendStaff(() => this.request({ auth: true }).delete(`${this.entity}/invitations/${invitationId}`))
  }
}
