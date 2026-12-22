import { describe, it, expect, beforeEach, vi } from 'vitest'
import { setActivePinia, createPinia } from 'pinia'

// The console's company context: the store keeps an admin's pick for the
// tab's session, and the mixin decides whose rows a console page shows.
const companies = vi.hoisted(() => ({ fetchAll: vi.fn() }))
vi.mock('@/store/members/companies', () => ({ useCompaniesStore: () => companies }))

const storage = new Map()
globalThis.sessionStorage = {
  getItem: key => (storage.has(key) ? storage.get(key) : null),
  setItem: (key, value) => storage.set(key, String(value)),
  removeItem: key => storage.delete(key)
}

const { useConsoleStore } = await import('../console')
const { default: consoleCompany } = await import('@/mixins/consoleCompany')

// A page using the mixin, with its computed properties evaluated by hand.
function page (currentUser) {
  const vm = { $currentUser: currentUser }
  for (const [key, getter] of Object.entries(consoleCompany.computed)) {
    Object.defineProperty(vm, key, { get: getter.bind(vm) })
  }
  vm.ofCompany = consoleCompany.methods.ofCompany.bind(vm)
  consoleCompany.created.call(vm)
  return vm
}

const ROWS = [{ id: 'a', company_id: 'c-1' }, { id: 'b', company_id: 'c-2' }]

describe('the console store', () => {
  beforeEach(() => {
    storage.clear()
    setActivePinia(createPinia())
  })

  it('keeps the picked company for the session', () => {
    useConsoleStore().pickCompany('c-2')
    expect(storage.get('i-dolly-console-company')).toBe('c-2')
    setActivePinia(createPinia())
    expect(useConsoleStore().pickedCompanyId).toBe('c-2')
  })

  it('forgets the pick on logout', () => {
    useConsoleStore().pickCompany('c-2')
    useConsoleStore().clearOnLogout()
    expect(useConsoleStore().pickedCompanyId).toBe('')
    expect(storage.has('i-dolly-console-company')).toBe(false)
  })
})

describe('the console company context', () => {
  beforeEach(() => {
    storage.clear()
    companies.fetchAll.mockClear()
    setActivePinia(createPinia())
  })

  it('works on a staff account\'s own company and leaves its rows as the server scoped them', () => {
    useConsoleStore().pickCompany('c-2')
    const vm = page({ role: 'manager', company_id: 'c-1' })
    expect(vm.picksCompany).toBe(false)
    expect(vm.companyId).toBe('c-1')
    expect(vm.ofCompany(ROWS)).toEqual(ROWS)
    expect(companies.fetchAll).not.toHaveBeenCalled()
  })

  it('works on the company an admin picked and shows only its rows', () => {
    const vm = page({ role: 'admin', company_id: null })
    expect(companies.fetchAll).toHaveBeenCalled()
    expect(vm.companyId).toBe('')
    expect(vm.ofCompany(ROWS)).toEqual([])
    useConsoleStore().pickCompany('c-2')
    expect(vm.companyId).toBe('c-2')
    expect(vm.ofCompany(ROWS)).toEqual([ROWS[1]])
  })
})
