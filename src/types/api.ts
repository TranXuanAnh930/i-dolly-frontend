// Names for the backend's API types. api.gen.ts is generated from the backend's OpenAPI schema
// (`npm run gen:api`, see docs/plans/typescript.md) and never edited by hand; services and pages
// import from here, so a schema change surfaces as a type error where the shape is used.
import type { AxiosRequestConfig } from 'axios'

import type { components, paths } from './api.gen'

export type { components, paths }
export type Schemas = components['schemas']

type Method = 'get' | 'post' | 'put' | 'patch' | 'delete'

/** Every route that has method M, e.g. RouteWith<'patch'> includes '/order/{order_id}/ship'. */
export type RouteWith<M extends Method> = {
  [P in keyof paths]: paths[P] extends Record<M, { responses: unknown }> ? P : never
}[keyof paths]

type Operation<P extends keyof paths, M extends Method> = paths[P][M]
type Content<R, Type extends string> = R extends { content: Record<Type, infer T> } ? T : never
type RequestContent<P extends keyof paths, M extends Method, Type extends string> =
  Operation<P, M> extends { requestBody?: infer B } ? Content<NonNullable<B>, Type> : never

/** The JSON body of a route's 200 or 201 response (`unknown` when the route declares no response model). */
export type ResponseOf<P extends keyof paths, M extends Method> =
  Operation<P, M> extends { responses: { 200: infer R } | { 201: infer R } } ? Content<R, 'application/json'> : never

/** The JSON request body of a route. */
export type BodyOf<P extends keyof paths, M extends Method> = RequestContent<P, M, 'application/json'>

/** The multipart fields of a route. */
export type FormOf<P extends keyof paths, M extends Method> = RequestContent<P, M, 'multipart/form-data'>

/**
 * What a form page fills in for a multipart route. toFormData drops null and undefined fields, and
 * the schema can only describe a file as a string.
 */
export type FormFields<P extends RouteWith<'post'>> =
  { [K in keyof Omit<FormOf<P, 'post'>, 'image'>]: FormOf<P, 'post'>[K] | null } & { image?: Blob | null }

type PathParamsOf<P extends keyof paths, M extends Method> =
  Operation<P, M> extends { parameters: { path: infer X } } ? X : never

/** The query params of a route. */
export type QueryOf<P extends keyof paths, M extends Method> =
  Operation<P, M> extends { parameters: { query?: infer Q } } ? NonNullable<Q> : never

// An option a route doesn't take can't be passed; one it needs can't be left out.
type Option<K extends string, T> = [T] extends [never] ? { [k in K]?: undefined } : { [k in K]: T }

/** Axios settings a single call may change. */
export type RequestConfig = Pick<AxiosRequestConfig, 'timeout' | 'withCredentials'>

/** What a call to route P must pass besides the route itself. */
export type RouteOptions<P extends keyof paths, M extends Method> =
  & { auth?: boolean, query?: QueryOf<P, M>, config?: RequestConfig }
  & Option<'path', PathParamsOf<P, M>>
  & ([FormOf<P, M>] extends [never] ? Option<'body', BodyOf<P, M>> : { body: FormData })

export type { Method }

// The shapes pages work with most.
/** The signed-in account (GET /profile/me). */
export type CurrentUser = Schemas['MeOut']
export type Company = Schemas['ManagementCompanyRead']
export type Concert = Schemas['ConcertRead']
export type Ticket = Schemas['TicketRead']
export type LotteryEntry = Schemas['LotteryEntryRead']
export type Notification = Schemas['NotificationRead']
export type Order = Schemas['Order']
export type OrderItem = Schemas['OrderItem']
export type ProductCard = Schemas['ProductCard']
export type CartDetail = Schemas['CartDetailRead']
export type Payment = Schemas['PaymentResponse']
export type ProductSalesPage = Schemas['ProductSalesPageRead']
export type ManagerOrdersPage = Schemas['ManagerOrdersPageRead']
export type ConcertAnalytics = Schemas['ConcertAnalyticsRead']
