import { describe, it, expect, afterEach } from 'vitest'

import i18n from '@/i18n'
import en from '@/i18n/locales/en'
import ja from '@/i18n/locales/ja'
import { withTax } from '../tax'
import { stockStatus } from '../stock'
import { tierLabel, categoryLabel } from '../labels'
import { formatNumber, formatEventDateTime, formatCalendarDate } from '../format'

afterEach(() => { i18n.global.locale = 'en' })

describe('withTax', () => {
  // Checkout sends this amount and the backend recomputes it (app/utils/tax.py, round half up);
  // any difference is a 400 amount_mismatch. Expected values computed with the backend's formula.
  const BACKEND = {
    0: 0, 1: 1, 5: 6, 15: 17, 25: 28, 45: 50, 95: 105, 105: 116, 999: 1099, 1000: 1100,
    1005: 1106, 1234: 1357, 2995: 3295, 4545: 5000, 9999: 10999, 10005: 11006, 123456: 135802,
    // Shared with the backend's tests/unit/test_money.py.
    4: 4, 30: 33, 2010: 2211, 9999999: 10999999
  }
  it.each(Object.entries(BACKEND))('price %s → %s, same as the backend', (price, expected) => {
    expect(withTax(Number(price))).toBe(expected)
  })

  it('gives the same yen as the float formula it replaced, for every price up to 200k', () => {
    for (let price = 0; price <= 200000; price++) {
      if (withTax(price) !== Math.round(price * 1.1)) throw new Error(`differs at ${price}`)
    }
  })

  it('returns whole yen', () => {
    for (let price = 0; price < 2000; price += 7) expect(Number.isInteger(withTax(price))).toBe(true)
  })
})

describe('stockStatus', () => {
  it.each([[-1, 'out'], [0, 'out'], [1, 'low'], [20, 'low'], [21, 'in'], [500, 'in']])('%i → %s', (qty, status) => {
    expect(stockStatus(qty)).toBe(status)
  })
})

describe('labels', () => {
  it('translates known tiers and categories in both locales', () => {
    expect(tierLabel('premium')).toBe('Premium')
    expect(categoryLabel('Merch')).toBe('Merch')
    i18n.global.locale = 'ja'
    expect(tierLabel('premium')).toBe('プレミアム')
    expect(categoryLabel('Merch')).toBe('グッズ')
  })

  it('falls back to the raw value, never an i18n key path', () => {
    expect(tierLabel('platinum')).toBe('platinum')
    expect(categoryLabel('Poster')).toBe('Poster')
    expect(tierLabel(null)).toBe('')
    expect(categoryLabel(undefined)).toBe('')
  })
})

describe('format', () => {
  const date = new Date(2026, 9, 7, 18, 30)

  it('formats numbers per locale', () => {
    expect(formatNumber(1234567)).toBe('1,234,567')
    i18n.global.locale = 'ja'
    expect(formatNumber(1234567)).toBe('1,234,567')
  })

  it('uses a Japanese date order under ja, not English words translated in place', () => {
    expect(formatEventDateTime(date)).toBe('Wed, Oct 7, 2026 · 6:30 PM')
    expect(formatCalendarDate(date)).toBe('Oct 7, 2026')
    i18n.global.locale = 'ja'
    expect(formatEventDateTime(date)).toMatch(/^2026年10月7日\(.\) · 6:30 /)
    expect(formatCalendarDate(date)).toBe('2026年10月7日')
  })
})

describe('translations', () => {
  function keys (obj, prefix = '') {
    return Object.entries(obj).flatMap(([key, value]) =>
      value && typeof value === 'object' ? keys(value, `${prefix}${key}.`) : [`${prefix}${key}`])
  }

  it('en and ja define exactly the same keys', () => {
    const enKeys = new Set(keys(en))
    const jaKeys = new Set(keys(ja))
    expect([...enKeys].filter(key => !jaKeys.has(key)), 'missing in ja').toEqual([])
    expect([...jaKeys].filter(key => !enKeys.has(key)), 'missing in en').toEqual([])
  })

  it('no message is empty', () => {
    for (const [name, messages] of [['en', en], ['ja', ja]]) {
      const empty = keys(messages).filter(key => key.split('.').reduce((obj, part) => obj[part], messages) === '')
      expect(empty, `empty ${name} messages`).toEqual([])
    }
  })
})
