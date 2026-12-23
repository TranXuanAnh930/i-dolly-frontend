import { BaseService } from '../base.service'
import type { ResponseWrapper } from '../util'
import type { Company, Schemas } from '@/types/api'

// GET /management_companies/all — public, no auth. Write endpoints
// (POST add, PUT update/{id}, DELETE delete/{id}) are admin-only. See
// docs/api-spec.md in the E-commerce backend repo for the full
// ManagementCompanyRead shape: id, name, description, contact_email.
export class CompaniesService extends BaseService {
  // PATCH deactivate/{id} / activate/{id} — admin-only. A deactivated
  // company's managers are refused on every staff route (403
  // company_inactive); its public pages are unchanged.
  static setActive (id: string, isActive: boolean): Promise<ResponseWrapper<Company>> {
    return this.sendStaff(() => this.route(
      'patch',
      isActive ? '/management_companies/activate/{id}' : '/management_companies/deactivate/{id}',
      { auth: true, path: { id } }
    ))
  }

  static getAllPublic (): Promise<ResponseWrapper<Company[]>> {
    return this.call(() => this.route('get', '/management_companies/all', {}))
  }

  static create (fields: Schemas['ManagementCompanyCreate']): Promise<ResponseWrapper<Company>> {
    return this.call(() => this.route('post', '/management_companies/add', { auth: true, body: fields }))
  }

  static update (id: string, fields: Schemas['ManagementCompanyBase']): Promise<ResponseWrapper<Company>> {
    return this.call(() => this.route('put', '/management_companies/update/{id}', { auth: true, path: { id }, body: fields }))
  }

  static remove (id: string): Promise<ResponseWrapper<Schemas['MessageResponse']>> {
    return this.call(() => this.route('delete', '/management_companies/delete/{id}', { auth: true, path: { id } }))
  }
}
