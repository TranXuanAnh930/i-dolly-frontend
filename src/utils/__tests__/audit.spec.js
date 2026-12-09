import { describe, it, expect } from 'vitest'

import en from '@/i18n/locales/en'
import ja from '@/i18n/locales/ja'
import { AUDIT_ACTIONS, actorOf, changeLines, i18nKey } from '../audit'

describe('changeLines', () => {
  it('keeps the backend\'s order and shows values as text', () => {
    expect(changeLines({
      company_role: { before: 'editor', after: 'viewer' },
      is_active: { before: true, after: false },
      price: { before: 100, after: 150.5 }
    })).toEqual([
      { field: 'company_role', before: 'editor', after: 'viewer' },
      { field: 'is_active', before: 'true', after: 'false' },
      { field: 'price', before: '100', after: '150.5' }
    ])
  })

  it('shows a missing side of a creation or deletion as a dash', () => {
    expect(changeLines({ email: { before: null, after: 'a@example.com' } })).toEqual([{ field: 'email', before: '—', after: 'a@example.com' }])
    expect(changeLines({ name: { before: 'Nova', after: null } })).toEqual([{ field: 'name', before: 'Nova', after: '—' }])
  })

  it('has nothing to show for no changes', () => {
    expect(changeLines(null)).toEqual([])
    expect(changeLines({})).toEqual([])
  })
})

describe('actorOf', () => {
  it.each([
    [{ actor_id: 'u-1', actor_name: 'Aiko' }, { name: 'Aiko' }],
    [{ actor_id: 'u-1', actor_name: null }, { key: 'auditLog.deletedAccount' }],
    [{ actor_id: null, actor_name: null }, { key: 'auditLog.system' }]
  ])('labels %o', (event, label) => {
    expect(actorOf(event)).toEqual(label)
  })
})

describe('every audit action', () => {
  it.each([['en', en], ['ja', ja]])('has a %s label', (_, messages) => {
    expect(AUDIT_ACTIONS.filter(action => !messages.auditActions[i18nKey(action)])).toEqual([])
  })
})
