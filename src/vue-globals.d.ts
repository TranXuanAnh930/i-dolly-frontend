// What the app adds to every component, for <script lang="ts">: the global mixin
// (mixins/currentUser.js) and the event bus plugin (plugins/globalEventBus.js).
import type { Emitter, EventType } from 'mitt'
import type { AccountLike, Permission } from '@/utils/permissions'

declare module 'vue' {
  interface ComponentCustomProperties {
    readonly $currentUser: AccountLike
    readonly $isStaff: boolean
    $can: (permission: Permission) => boolean
    $bus: Emitter<Record<EventType, unknown>>
  }
}
