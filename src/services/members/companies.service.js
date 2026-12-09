import { BaseService } from '../base.service'

// GET /management_companies/all — public, no auth. Write endpoints
// (POST add, PUT update/{id}, DELETE delete/{id}) are admin-only. See
// docs/api-spec.md in the E-commerce backend repo for the full
// ManagementCompanyRead shape: id, name, description, contact_email.
export class CompaniesService extends BaseService {
  static get entity () {
    return 'management_companies'
  }

  // PATCH deactivate/{id} / activate/{id} — admin-only. A deactivated
  // company's managers are refused on every staff route (403
  // company_inactive); its public pages are unchanged.
  static setActive (id, isActive) {
    return this.sendStaff(() => this.request({ auth: true }).patch(`${this.entity}/${isActive ? 'activate' : 'deactivate'}/${id}`))
  }
}
