import type { LocationQueryValue } from 'vue-router'

/** A query param as text: '' when it's missing, the first value when it's repeated. */
export function queryText (value: LocationQueryValue | LocationQueryValue[] | undefined): string {
  return (Array.isArray(value) ? value[0] : value) || ''
}
