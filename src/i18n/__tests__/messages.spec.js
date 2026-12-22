import { describe, it, expect } from 'vitest'

import i18n from '@/i18n'
import en from '../locales/en'
import ja from '../locales/ja'

// vue-i18n compiles a message the first time it's shown, so a syntax error
// in one (an unescaped "@", "|", "{" — write {'@'}) only surfaces as a blank
// page when that page renders. Compile every message of both locales here.
function keys (messages, prefix = '') {
  return Object.entries(messages).flatMap(([key, value]) =>
    typeof value === 'string' ? [`${prefix}${key}`] : keys(value, `${prefix}${key}.`))
}

describe.each([['en', en], ['ja', ja]])('%s messages', (locale, messages) => {
  it('all compile', () => {
    i18n.global.locale = locale
    const broken = keys(messages).filter(key => {
      try {
        i18n.global.t(key, {})
        return false
      } catch (error) {
        return true
      }
    })
    expect(broken).toEqual([])
  })
})
