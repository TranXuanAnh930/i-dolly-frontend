// Japan's standard consumption tax rate — prices throughout the store are
// quoted tax-excluded, same as most Japanese storefronts, with the
// tax-included total shown alongside as a reference.
// Prices are whole yen, so this stays in integer arithmetic, rounded half up
// exactly like the backend's with_tax (app/utils/tax.py).
const TAX_RATE_PERCENT = 10

export function withTax (price: number): number {
  return Math.floor((price * (100 + TAX_RATE_PERCENT) + 50) / 100)
}
