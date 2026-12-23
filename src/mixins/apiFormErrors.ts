import { defineComponent } from 'vue'

import type { ApiError } from '@/services/apiError'
import { useToastStore } from '@/store/toast'

// Shared by the manager/admin forms: turns an ApiError (services/apiError.ts)
// into what a form shows —
//   - the translated message, returned for the form's own error banner
//     ('' for invalid_image, which only shows on the image field),
//   - `apiErrorDetail`: the server's detail as secondary text, only for the
//     generic bad_request / conflict / rule_violation form checks,
//   - per-field messages next to their inputs, read with fieldError(name):
//     a 422's fieldErrors, plus invalid_image on the image field,
//   - forbidden / fan_only_purchase as a permission toast (a 403 never logs
//     anyone out — only a failed 401 refresh does, see http.init.ts).
export default defineComponent({
  data () {
    return {
      apiFieldErrors: {} as Record<string, string>,
      apiErrorDetail: ''
    }
  },

  methods: {
    fieldError (...names: string[]): string {
      for (const name of names) {
        const message = this.apiFieldErrors[name]
        if (message) return message
      }
      return ''
    },
    clearApiErrors (): void {
      this.apiFieldErrors = {}
      this.apiErrorDetail = ''
    },
    applyApiError (error: ApiError): string {
      const fieldErrors = { ...(error.fieldErrors || {}) }
      if (error.code === 'invalid_image') fieldErrors.image = error.message
      this.apiFieldErrors = fieldErrors
      this.apiErrorDetail = error.secondaryText || ''
      if (error.code === 'forbidden' || error.code === 'fan_only_purchase') {
        useToastStore().add({ type: 'error', message: error.message })
      }
      // invalid_image is already shown next to the image field.
      return error.code === 'invalid_image' ? '' : error.message
    }
  }
})
