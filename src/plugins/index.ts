/**
 * import and init global plugins
 */

import type { App } from 'vue'

import globalEventBus from '../plugins/globalEventBus'

export function registerPlugins (app: App): void {
  app.use(globalEventBus)
}
