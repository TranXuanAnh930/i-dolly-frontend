import { BaseService } from '../base.service'

// GET /analytics/concerts/{id} — console.read, the concert's company or an
// admin. Read from the analytics facts, which the worker refreshes about every
// minute, so numbers can trail a purchase by that much. Through sendStaff, like
// every staff call.
export class AnalyticsService extends BaseService {
  static get entity () {
    return 'analytics'
  }

  static getConcert (concertId) {
    return this.sendStaff(() => this.request({ auth: true }).get(`${this.entity}/concerts/${concertId}`))
  }
}
