import { BaseService } from '../base.service'
import type { ResponseWrapper } from '../util'
import type { Schemas } from '@/types/api'

// GET /groups/all, GET /groups/{id} — public, no auth. See
// docs/api-spec.md §3 (Talent) in the E-commerce backend repo for the full
// GroupRead shape: id, name, company_id, debut_date, description,
// created_at, updated_at.
export class GroupsService extends BaseService {
  // GET /groups/groups-page — public, no auth. One bundled response for the
  // Groups grid: every group with a precomputed member_count.
  static getGroupsPagePublic (): Promise<ResponseWrapper<Schemas['GroupsPageRead']>> {
    return this.call(() => this.route('get', '/groups/groups-page', {}))
  }

  // GET /groups/{id}/detail — public, no auth. One bundled response for a
  // group's own detail page: the group, its members (positions + color
  // embedded), the concerts it's performing at (venue embedded), and its
  // products (genres + resolved artist embedded).
  static getDetailPublic (id: string): Promise<ResponseWrapper<Schemas['GroupDetailRead']>> {
    return this.call(() => this.route('get', '/groups/{id}/detail', { path: { id } }))
  }

  // GET /groups/manager-groups-page — manager/admin only (see
  // BaseService.sendStaff). One bundled response for ConsoleGroupsPage's
  // table and ConsoleGroupFormPage's groupById lookup: plain group rows
  // only (a manager's own company's), no members/events/products.
  static getManagerGroupsPage (): Promise<ResponseWrapper<Schemas['ManagerGroupsPageRead']>> {
    return this.sendStaff(() => this.route('get', '/groups/manager-groups-page', { auth: true }))
  }

  // PATCH /groups/activate/{id} — manager/admin only. `remove()` (DELETE)
  // is a soft delete server-side (sets is_active=false, keeps the row and
  // every FK pointing at it intact) — this is its undo.
  static activate (id: string): Promise<ResponseWrapper<Schemas['GroupRead']>> {
    return this.call(() => this.route('patch', '/groups/activate/{id}', { auth: true, path: { id } }))
  }

  static create (fields: Schemas['GroupCreate']): Promise<ResponseWrapper<Schemas['GroupRead']>> {
    return this.call(() => this.route('post', '/groups/add', { auth: true, body: fields }))
  }

  static update (id: string, fields: Schemas['GroupUpdate']): Promise<ResponseWrapper<Schemas['GroupRead']>> {
    return this.call(() => this.route('put', '/groups/update/{id}', { auth: true, path: { id }, body: fields }))
  }

  static remove (id: string): Promise<ResponseWrapper<Schemas['MessageResponse']>> {
    return this.call(() => this.route('delete', '/groups/delete/{id}', { auth: true, path: { id } }))
  }
}
