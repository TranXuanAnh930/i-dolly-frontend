import { describe, it, expect, beforeEach, vi } from 'vitest'
import { setActivePinia, createPinia } from 'pinia'

// Services are replaced: these tests cover the stores' own decisions (who may fetch, caching,
// shared in-flight requests, cart arithmetic and guest storage), not HTTP.
const { cart, orders, tickets, lottery } = vi.hoisted(() => ({
  cart: { fetch: vi.fn(), add: vi.fn(), remove: vi.fn() },
  orders: { fetchAll: vi.fn() },
  tickets: { fetchAll: vi.fn() },
  lottery: { getMyEntries: vi.fn() }
}))
vi.mock('@/services/store/cart.service', () => ({ CartService: cart }))
vi.mock('@/services/store/order.service', () => ({ OrderService: orders }))
vi.mock('@/services/events/ticket.service', () => ({ TicketService: tickets }))
vi.mock('@/services/events/lottery.service', () => ({ LotteryService: lottery }))

const storage = new Map()
globalThis.localStorage = {
  getItem: key => (storage.has(key) ? storage.get(key) : null),
  setItem: (key, value) => storage.set(key, String(value)),
  removeItem: key => storage.delete(key)
}

const { useCartStore } = await import('../store/cart')
const { useCatalogStore } = await import('../store/catalog')
const { useOrdersStore } = await import('../store/orders')
const { useTicketsStore } = await import('../events/tickets')
const { useLotteryEntriesStore } = await import('../events/lotteryEntries')
const { useUserStore } = await import('../auth/user')

const FAN = { id: 'u-fan', role: 'fan', company_id: null, name: 'Fan', email: 'fan@example.com' }
const MANAGER = { id: 'u-m', role: 'manager', company_id: 'c-1', name: 'M', email: 'm@example.com' }

function signIn (user) { useUserStore().setCurrentUser(user) }
function deferred () {
  let resolve
  const promise = new Promise(r => { resolve = r })
  return { promise, resolve }
}

beforeEach(() => {
  storage.clear()
  vi.clearAllMocks()
  setActivePinia(createPinia())
})

describe('cart (guest)', () => {
  beforeEach(() => {
    useCatalogStore().products = [{ id: 'p1', name: 'Album', price: 1000 }, { id: 'p2', name: 'Lightstick', price: 2995 }]
  })

  it('adds, merges the same product, and persists to localStorage', async () => {
    const store = useCartStore()
    await store.addItem('p1')
    await store.addItem('p1', 2)
    await store.addItem('p2')

    expect(store.items).toEqual([{ productId: 'p1', qty: 3 }, { productId: 'p2', qty: 1 }])
    expect(JSON.parse(storage.get('i-dolly-cart'))).toEqual(store.items)
    expect(cart.add).not.toHaveBeenCalled()
  })

  it('taxes each line, like the backend checkout does', async () => {
    const store = useCartStore()
    await store.addItem('p1', 3)   // 3000 → 3300
    await store.addItem('p2')      // 2995 → 3295 (taxing the sum instead would give 6595 too, but per line is the contract)
    expect(store.lines.map(line => store.lineTotal(line))).toEqual([3300, 3295])
    expect(store.subtotal).toBe(6595)
  })

  it('ignores lines whose product no longer resolves, in the count and the total', async () => {
    const store = useCartStore()
    await store.addItem('p1')
    await store.addItem('gone', 5)
    expect(store.itemCount).toBe(1)
    expect(store.subtotal).toBe(1100)
  })

  it('updates, removes at zero, and clears', async () => {
    const store = useCartStore()
    await store.addItem('p1')
    await store.updateQty('p1', 4)
    expect(store.items).toEqual([{ productId: 'p1', qty: 4 }])
    await store.updateQty('p1', 0)
    expect(store.items).toEqual([])
    await store.addItem('p2')
    await store.clear()
    expect(JSON.parse(storage.get('i-dolly-cart'))).toEqual([])
  })

  it('reloads a saved guest cart and survives corrupt storage', () => {
    storage.set('i-dolly-cart', JSON.stringify([{ productId: 'p1', qty: 2 }]))
    expect(useCartStore().items).toEqual([{ productId: 'p1', qty: 2 }])
    setActivePinia(createPinia())
    storage.set('i-dolly-cart', '{not json')
    expect(useCartStore().items).toEqual([])
  })

  it('a manager keeps the guest cart (checkout is fan-only)', async () => {
    signIn(MANAGER)
    await useCartStore().addItem('p1')
    expect(cart.add).not.toHaveBeenCalled()
  })
})

describe('cart (signed-in fan)', () => {
  beforeEach(() => {
    signIn(FAN)
    cart.fetch.mockResolvedValue({ data: { items: [{ id: 'row-1', product_id: 'p1', quantity: 2 }] } })
  })

  it('loads the server cart, keeping each row id', async () => {
    const store = useCartStore()
    await store.fetchCart()
    expect(store.items).toEqual([{ productId: 'p1', qty: 2, cartId: 'row-1' }])
  })

  it('raising a quantity adds only the difference', async () => {
    const store = useCartStore()
    await store.fetchCart()
    await store.updateQty('p1', 5)
    expect(cart.add).toHaveBeenCalledWith('p1', 3)
    expect(cart.remove).not.toHaveBeenCalled()
  })

  it('lowering a quantity removes the row and adds it back at the new quantity', async () => {
    const store = useCartStore()
    await store.fetchCart()
    await store.updateQty('p1', 1)
    expect(cart.remove).toHaveBeenCalledWith('row-1')
    expect(cart.add).toHaveBeenCalledWith('p1', 1)
  })

  it("a guest's item left from before sign-in is replaced by the server cart, not deleted by a missing id", async () => {
    const store = useCartStore()
    store.items = [{ productId: 'guest', qty: 2 }]
    await store.removeItem('guest')
    expect(store.items).toEqual([{ productId: 'p1', qty: 2, cartId: 'row-1' }])

    store.items = [{ productId: 'guest', qty: 2 }]
    await store.updateQty('guest', 1)
    expect(store.items).toEqual([{ productId: 'p1', qty: 2, cartId: 'row-1' }])
    expect(cart.remove).not.toHaveBeenCalled()
  })

  it('a failed add records the error and rethrows', async () => {
    cart.add.mockRejectedValue(new Error('Out of stock'))
    const store = useCartStore()
    await expect(store.addItem('p1')).rejects.toThrow('Out of stock')
    expect(store.error).toBe('Out of stock')
  })

  it('logout empties the cart instead of restoring an old guest cart', async () => {
    storage.set('i-dolly-cart', JSON.stringify([{ productId: 'old', qty: 1 }]))
    const store = useCartStore()
    await store.fetchCart()
    store.clearOnLogout()
    expect(store.items).toEqual([])
    expect(JSON.parse(storage.get('i-dolly-cart'))).toEqual([])
  })
})

describe.each([
  ['orders', () => useOrdersStore(), orders.fetchAll],
  ['tickets', () => useTicketsStore(), tickets.fetchAll],
  ['lottery entries', () => useLotteryEntriesStore(), lottery.getMyEntries]
])('%s store', (name, useStore, serviceCall) => {
  it('fetches nothing for a guest or a non-fan', async () => {
    await useStore().fetchAll()
    signIn(MANAGER)
    await useStore().fetchAll()
    expect(serviceCall).not.toHaveBeenCalled()
  })

  it('fetches once, then serves the cache until forced', async () => {
    signIn(FAN)
    serviceCall.mockResolvedValue({ data: [{ id: 'a', created_at: '2026-01-01T00:00:00' }] })
    const store = useStore()
    await store.fetchAll()
    await store.fetchAll()
    expect(serviceCall).toHaveBeenCalledTimes(1)
    await store.fetchAll({ force: true })
    expect(serviceCall).toHaveBeenCalledTimes(2)
  })

  it('sorts newest first and finds by id', async () => {
    signIn(FAN)
    serviceCall.mockResolvedValue({ data: [
      { id: 'old', created_at: '2026-01-01T00:00:00' },
      { id: 'new', created_at: '2026-06-01T00:00:00' }
    ] })
    const store = useStore()
    await store.fetchAll()
    expect(store.sorted.map(item => item.id)).toEqual(['new', 'old'])
    expect(store.byId('old').id).toBe('old')
  })

  it('a failed fetch records the error and can be retried', async () => {
    signIn(FAN)
    serviceCall.mockRejectedValueOnce(new Error('Network down')).mockResolvedValueOnce({ data: [] })
    const store = useStore()
    await store.fetchAll()
    expect(store.error).toBe('Network down')
    expect(store.loaded).toBe(false)
    await store.fetchAll()
    expect(store.loaded).toBe(true)
    expect(store.error).toBe(null)
  })
})

describe('orders and tickets: add after checkout', () => {
  it.each([['orders', () => useOrdersStore()], ['tickets', () => useTicketsStore()]])('%s: puts it first and replaces a stale copy', (name, useStore) => {
    const store = useStore()
    store.items = [{ id: 'x', status: 'pending' }, { id: 'y' }]
    store.add({ id: 'x', status: 'confirmed' })
    expect(store.items).toEqual([{ id: 'x', status: 'confirmed' }, { id: 'y' }])
  })
})

describe('lottery entries: one request for concurrent callers', () => {
  it('the header and a page fetching at once share a single request', async () => {
    signIn(FAN)
    const response = deferred()
    lottery.getMyEntries.mockReturnValue(response.promise)
    const store = useLotteryEntriesStore()

    const first = store.fetchAll()
    const second = store.fetchAll()
    response.resolve({ data: [{ id: 'e1', status: 'pending' }] })
    await Promise.all([first, second])

    expect(lottery.getMyEntries).toHaveBeenCalledTimes(1)
    expect(store.items).toEqual([{ id: 'e1', status: 'pending' }])
  })
})
