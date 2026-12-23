// Names for the backend's API types. api.gen.ts is generated from the backend's OpenAPI schema
// (`npm run gen:api`, see docs/plans/typescript.md) and never edited by hand; services and pages
// import from here, so a schema change surfaces as a type error where the shape is used.
import type { components, paths } from './api.gen'

export type { components, paths }
export type Schemas = components['schemas']

type Json<R> = R extends { content: { 'application/json': infer T } } ? T : never

/** The JSON body of a route's 200 response. */
export type ResponseOf<P extends keyof paths, M extends keyof paths[P]> =
  paths[P][M] extends { responses: { 200: infer R } } ? Json<R> : never

/** The JSON request body of a route. */
export type BodyOf<P extends keyof paths, M extends keyof paths[P]> =
  paths[P][M] extends { requestBody?: infer B } ? Json<NonNullable<B>> : never

// The shapes pages work with most.
export type Order = Schemas['Order']
export type OrderItem = Schemas['OrderItem']
export type CartDetail = Schemas['CartDetailRead']
export type Payment = Schemas['PaymentResponse']
export type ProductSalesPage = Schemas['ProductSalesPageRead']
export type ManagerOrdersPage = Schemas['ManagerOrdersPageRead']
export type ConcertAnalytics = Schemas['ConcertAnalyticsRead']
