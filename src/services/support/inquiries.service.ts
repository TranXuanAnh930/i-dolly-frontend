import { BaseService } from '../base.service'
import type { ResponseWrapper } from '../util'
import type { Schemas } from '@/types/api'

// Contact form (お問い合わせ) — docs/api-spec.md §8 in the backend repo.
// Both endpoints are auth-optional: pass `auth: true` when someone's
// logged in so the request carries their bearer token (the inquiry gets
// linked to the account and rate-limited per account instead of per IP),
// and leave it off for guests.
export class InquiriesService extends BaseService {
  // POST /inquiries/instant-answer — { answerable, answer } drawn only from
  // the site FAQ; nothing is saved. `answerable: false` is a normal answer
  // (FAQ doesn't cover it, feature off, AI call failed), not an error.
  // `lang` ('ja' | 'en', the site language) picks which FAQ is used; the
  // answer itself comes back in the language of the question.
  static instantAnswer ({ topic, content, lang }: Schemas['InstantAnswerRequest'], { auth = false }: { auth?: boolean } = {}): Promise<ResponseWrapper<Schemas['InstantAnswerRead']>> {
    return this.call(() => this.route('post', '/inquiries/instant-answer', {
      auth,
      body: { topic, content, lang },
      // The backend gives the AI call 15s plus one retry (~30s worst case)
      // before answering "not answerable" itself; this just caps the
      // spinner a little past that if the request hangs anyway. A timeout
      // rejects like any other failure, so the page falls back silently.
      config: { timeout: 35000 }
    }))
  }

  // POST /inquiries/submit — saves the inquiry and (usually) emails a
  // confirmation. Resolves with { id, msg }.
  static submit ({ email, topic, content }: Schemas['InquiryCreate'], { auth = false }: { auth?: boolean } = {}): Promise<ResponseWrapper<Schemas['InquiryCreated']>> {
    return this.call(() => this.route('post', '/inquiries/submit', { auth, body: { email, topic, content } }))
  }
}
