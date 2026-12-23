const LOW_STOCK_THRESHOLD = 20

export type StockStatus = 'out' | 'low' | 'in'

export function stockStatus (quantity: number): StockStatus {
  if (quantity <= 0) return 'out'
  if (quantity <= LOW_STOCK_THRESHOLD) return 'low'
  return 'in'
}
