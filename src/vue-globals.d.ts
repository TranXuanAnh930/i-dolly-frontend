// What the app adds to every component, for <script lang="ts">: the global mixin
// (mixins/currentUser.ts) and the event bus plugin (plugins/globalEventBus.ts).
import type { Emitter, EventType } from 'mitt'
import type { CurrentUser } from '@/types/api'
import type { Permission } from '@/utils/permissions'

declare module 'vue' {
  interface ComponentCustomProperties {
    readonly $currentUser: Partial<CurrentUser>
    readonly $isStaff: boolean
    $can: (permission: Permission) => boolean
    $bus: Emitter<Record<EventType, unknown>>
  }
}
