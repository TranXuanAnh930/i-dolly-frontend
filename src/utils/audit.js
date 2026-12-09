// The audit log's shape (backend docs/api-spec.md §2 `Audit log`): each
// event has an `action` ("member.role_changed"), an actor, a target, and
// `changes` as {field: {before, after}} for the changed fields only.

export const AUDIT_ACTIONS = [
  'invitation.sent', 'invitation.resent', 'invitation.revoked', 'invitation.accepted',
  'member.role_changed', 'member.removed',
  'user.created', 'user.role_changed', 'user.deactivated', 'user.reactivated', 'user.deleted',
  'company.created', 'company.updated', 'company.deactivated', 'company.reactivated', 'company.deleted',
  'ticket_type.price_changed', 'lottery.drawn', 'order.status_overridden',
  'ticket.created', 'ticket.updated', 'ticket.deleted'
]

// i18n keys can't contain "." (it's the path separator): "member.role_changed"
// → "member_role_changed".
export function i18nKey (value) {
  return String(value).replace(/\./g, '_')
}

// "System" when nobody acted (no actor id), "Deleted account" when the actor
// is gone (an id but no name), else their name. Returns { key } or { name }.
export function actorOf (event) {
  if (!event.actor_id) return { key: 'auditLog.system' }
  if (!event.actor_name) return { key: 'auditLog.deletedAccount' }
  return { name: event.actor_name }
}

function show (value) {
  if (value === null || value === undefined) return '—'
  if (typeof value === 'boolean') return value ? 'true' : 'false'
  return String(value)
}

// [{ field, before, after }] in the order the backend sent, values as text.
// A creation has only an "after", a deletion only a "before".
export function changeLines (changes) {
  if (!changes || typeof changes !== 'object') return []
  return Object.entries(changes).map(([field, change]) => ({
    field,
    before: show(change && change.before),
    after: show(change && change.after)
  }))
}
