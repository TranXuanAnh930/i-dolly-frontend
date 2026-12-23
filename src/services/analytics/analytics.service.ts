import { BaseService } from '../base.service'
import type { ResponseWrapper } from '../util'
import type { ConcertAnalytics } from '@/types/api'

// GET /analytics/concerts/{id} — console.read, the concert's company or an
// admin. Read from the analytics facts, which the worker refreshes about every
// minute, so numbers can trail a purchase by that much. Through sendStaff, like
// every staff call.
export class AnalyticsService extends BaseService {
  static override get entity (): string {
    return 'analytics'
  }

  static getConcert (concertId: string): Promise<ResponseWrapper<ConcertAnalytics>> {
    return this.sendStaff(() => this.route('get', '/analytics/concerts/{concert_id}', { auth: true, path: { concert_id: concertId } }))
  }
}
