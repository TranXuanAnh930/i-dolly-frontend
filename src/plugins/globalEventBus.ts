import type { App } from 'vue'
import mitt from 'mitt'

const eventBus = mitt()

export default {
  install (app: App): void {
    app.config.globalProperties.$bus = eventBus
  }
}
