import { BaseService } from '../base.service'
import type { ResponseWrapper } from '../util'
import type { CurrentUser, Schemas } from '@/types/api'

export class UsersService extends BaseService {
  // GET /profile/me — returns the flat MeOut object (the account, its company
  // and what it may do), not wrapped under a `data` key.
  static getCurrent (): Promise<ResponseWrapper<CurrentUser>> {
    return this.call(() => this.route('get', '/profile/me', { auth: true }))
  }

  // PUT /profile/change-password — auth required. 400 incorrect_password
  // when oldPassword doesn't match (nothing changes). On success the backend
  // revokes every refresh token the account has and issues a new pair, like
  // POST /account/refresh: the access token in the body, the refresh token
  // as an httpOnly Set-Cookie. withCredentials so the browser keeps that
  // cookie — otherwise the next refresh presents the revoked one, 401s, and
  // the fan is logged out once this access token expires.
  static async changePassword (oldPassword: string, newPassword: string): Promise<ResponseWrapper<Schemas['SessionRenewedRead']>> {
    const response = await this.call(() => this.route('put', '/profile/change-password', {
      auth: true,
      body: { old_password: oldPassword, new_password: newPassword },
      config: { withCredentials: true }
    }))
    // dynamic import, same module cycle as http.init
    // (auth.service -> store/user -> users.service)
    const { AuthService } = await import('./auth.service')
    AuthService.applyAccessToken(response.data.access_token)
    return response
  }

  // POST /profile/forgot-password — no auth. Always resolves with the same
  // generic message server-side, whether or not the email is registered
  // (see reset_password_process), so this never reveals account existence.
  static forgotPassword (email: string): Promise<ResponseWrapper<Schemas['MessageResponse']>> {
    return this.call(() => this.route('post', '/profile/forgot-password', { body: { email } }))
  }

  // POST /profile/set-password — no auth. `token` is the raw reset token
  // emailed by forgot-password, valid for 15 minutes.
  static setPassword (token: string, newPassword: string): Promise<ResponseWrapper<Schemas['MessageResponse']>> {
    return this.call(() => this.route('post', '/profile/set-password', { body: { token, new_password: newPassword } }))
  }
}
