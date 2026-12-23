/**
 * import and init global mixins
 */

import type { App } from 'vue'

import currentUser from '../mixins/currentUser'

export function registerMixins (app: App): void {
  app.mixin(currentUser)
}
