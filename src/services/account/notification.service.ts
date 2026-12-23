import { BaseService } from '../base.service'
import type { ResponseWrapper } from '../util'
import type { Notification, Schemas } from '@/types/api'

// Wraps /notifications — see docs/api-spec.md §7 in the backend repo for
// the full polling contract: no WebSocket/SSE layer exists, so a client
// polls GET /notifications/unread-count on an interval and only fetches
// the heavier GET /notifications/mine when the count goes up. See
// store/notifications.ts for where that polling loop actually lives.
export class NotificationService extends BaseService {
  // GET /notifications/unread-count — auth required, any role. (The fan-only
  // restriction is a frontend product choice living in store/notifications.ts,
  // not a server rule: managers get lottery_draw_triggered/_failed rows too,
  // which is what store/events/lotteryDraw.ts polls for.)
  // Cheap, meant to be polled; rate-limited at 30 req/60s per user — a 429
  // here means this client (or another tab) is polling too aggressively,
  // not a real error, so callers shouldn't surface it to the user.
  static getUnreadCount (): Promise<ResponseWrapper<Schemas['NotificationUnreadCount']>> {
    return this.call(() => this.route('get', '/notifications/unread-count', { auth: true }))
  }

  // GET /notifications/mine — auth required. 200 [] when there's nothing
  // (also for unreadOnly with zero matches).
  static getMine ({ unreadOnly = false }: { unreadOnly?: boolean } = {}): Promise<ResponseWrapper<Notification[]>> {
    return this.call(() => this.route('get', '/notifications/mine', { auth: true, query: { unread_only: unreadOnly } }))
  }

  // POST /notifications/{id}/read — auth required. Returns the updated
  // NotificationRead (is_read/read_at now set).
  static markRead (id: string): Promise<ResponseWrapper<Notification>> {
    return this.call(() => this.route('post', '/notifications/{notification_id}/read', { auth: true, path: { notification_id: id } }))
  }

  // POST /notifications/read-all — auth required.
  static markAllRead (): Promise<ResponseWrapper<Schemas['MessageResponse']>> {
    return this.call(() => this.route('post', '/notifications/read-all', { auth: true }))
  }
}
