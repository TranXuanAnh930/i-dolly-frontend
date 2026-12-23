import { BaseService } from '../base.service'
import type { ResponseWrapper } from '../util'
import type { FormFields, Schemas } from '@/types/api'
import { toFormData } from '@/utils/formData'

// GET /idols/all, GET /idols/{id} — public, no auth. See docs/api-spec.md
// §3 (Talent) in the E-commerce backend repo for the full IdolRead shape:
// id, name, company_id, group_id, date_of_birth, hometown, color_id,
// short_intro, long_description, profile_image_url, created_at, updated_at.
export class IdolsService extends BaseService {
  // POST /idols/add is multipart/form-data (an optional `image` file
  // alongside the rest of the profile), unlike the other entities'
  // JSON `create` — manager/admin only.
  static create (fields: FormFields<'/idols/add'>): Promise<ResponseWrapper<Schemas['IdolRead']>> {
    return this.call(() => this.route('post', '/idols/add', { auth: true, body: toFormData(fields) }))
  }

  // POST /idols/{id}/image — replaces an existing idol's photo without
  // touching any other field, the complement to the inline upload on create.
  static uploadImage (id: string, file: Blob): Promise<ResponseWrapper<Schemas['IdolRead']>> {
    return this.call(() => this.route('post', '/idols/{id}/image', { auth: true, path: { id }, body: toFormData({ image: file }) }))
  }

  // GET /idols/members-page — public, no auth. One bundled response for the
  // Members grid: every idol with its positions and color embedded, plus
  // the group list the unit filter needs. Replaces separately fetching
  // idols/all + idol_colors/all + positions/idol_positions/all.
  static getMembersPagePublic (): Promise<ResponseWrapper<Schemas['MembersPageRead']>> {
    return this.call(() => this.route('get', '/idols/members-page', {}))
  }

  // GET /idols/{id}/detail — public, no auth. One bundled response for an
  // idol's own detail page: the idol (positions + color embedded), its
  // group, and its siblings (other members, or other solo idols).
  static getDetailPublic (id: string): Promise<ResponseWrapper<Schemas['IdolDetailRead']>> {
    return this.call(() => this.route('get', '/idols/{id}/detail', { path: { id } }))
  }

  // GET /idols/manager-idols-page — manager/admin only (see
  // BaseService.sendStaff). One bundled response for ConsoleIdolsPage's
  // table: idols, plus the group list its "Group" column resolves against —
  // both already scoped to a manager's own company. No idol_colors — this
  // table never shows a color.
  static getManagerIdolsPage (): Promise<ResponseWrapper<Schemas['ManagerIdolsPageRead']>> {
    return this.sendStaff(() => this.route('get', '/idols/manager-idols-page', { auth: true }))
  }

  // GET /idols/manager-idol-form-page — manager/admin only (see
  // BaseService.sendStaff). One bundled response for
  // ConsoleIdolFormPage: idols (for the isEditing lookup) and groups (the
  // group <select>), both scoped to a manager's own company, plus colors
  // (the color <select>, unscoped reference data).
  static getManagerIdolFormPage (): Promise<ResponseWrapper<Schemas['ManagerIdolFormPageRead']>> {
    return this.sendStaff(() => this.route('get', '/idols/manager-idol-form-page', { auth: true }))
  }

  // PATCH /idols/activate/{id} — manager/admin only. `remove()` (DELETE)
  // is a soft delete server-side (sets is_active=false, keeps the row and
  // every FK pointing at it intact) — this is its undo.
  static activate (id: string): Promise<ResponseWrapper<Schemas['IdolRead']>> {
    return this.call(() => this.route('patch', '/idols/activate/{id}', { auth: true, path: { id } }))
  }

  static update (id: string, fields: Schemas['IdolUpdate']): Promise<ResponseWrapper<Schemas['IdolRead']>> {
    return this.call(() => this.route('put', '/idols/update/{id}', { auth: true, path: { id }, body: fields }))
  }

  static remove (id: string): Promise<ResponseWrapper<Schemas['MessageResponse']>> {
    return this.call(() => this.route('delete', '/idols/delete/{id}', { auth: true, path: { id } }))
  }
}
