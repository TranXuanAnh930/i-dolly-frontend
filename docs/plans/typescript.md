# Plan: TypeScript, in phases

English | [日本語](typescript_JP.md)

**Status:** phases 1 and 2 done (unreleased). Phases 3 and 4 are open.

## Why

The frontend and backend agree on API shapes only by convention: a page reads `item.line_total`
because someone read `api-spec.md`. When the backend renames or adds a field, nothing on this side
notices until a page shows the wrong number (backend `bugs.md` #44 is exactly that: the order page
computed `price × qty` because it had no `line_total` to read). The backend already publishes an
OpenAPI schema, so the cheapest real fix is to generate TypeScript types from it and type the code
that talks to the API first.

A full rewrite is not the goal. The app is 93 Options-API components and ~90 JS modules; converting
everything at once would be a large diff with little review value. Each phase below is shippable on
its own, and JavaScript keeps working alongside TypeScript throughout.

## Phase 1 — tooling, API types, service layer (done)

- `typescript`, `vue-tsc`, `@vue/tsconfig`, `@typescript-eslint/*`, `openapi-typescript`.
- `tsconfig.json`: `strict`, `noUncheckedIndexedAccess`, `noImplicitOverride`; `allowJs` without
  `checkJs`, so JavaScript is allowed and not checked yet.
- `npm run typecheck` (`vue-tsc --noEmit`), in CI between lint and unit tests.
- `API_SCHEMA=<file or URL> npm run gen:api` writes `src/types/api.gen.ts`. The source has no default,
  so another app on port 8000 can't be read by mistake. The file is committed so CI and Vercel need
  no backend. `src/types/api.ts` names the shapes code uses (`Order`, `CartDetail`, ...).
- `BaseService.route(method, path, options)`: the path is a key of the generated schema and decides
  the response type and the path params, query and body the call must pass. After `gen:api`, a renamed
  route or a changed response model fails the type check in the service that calls it.
- Converted to `.ts`: `env`, `services/{http.init,base.service,util,apiError}`, the order, cart,
  payment, products and analytics services, and the pure helpers in `utils/` (tax, format,
  pagination, stock, labels, formData, audit, permissions, media, palette, idolPortrait, pageTitle).
- ESLint reads `.ts` files and `<script lang="ts">`.
- `Http` (a class whose constructor returned an axios instance) became `createHttp()`, and
  `BaseService.call()` replaces the try/catch repeated in every method. Removed because nothing used
  them: `ResponseWrapper`'s `success`, `statusMessage` and `message`; `clearData`; `BaseService`'s
  `querystring`, `getListPublic` and `getById`; the `qs` dependency.

**What it does not catch:** a renamed *field*. Fields are read by stores and components, which this
phase leaves as unchecked JavaScript. Phase 2 closes that for orders.

**How to check it still works:** edit `api.gen.ts` by hand (rename a route, change a route's response
model) and run `npm run typecheck`; it must fail. Restore the file with `git checkout`.

## Phase 2 — orders, end to end (done)

One path from the API to the screen: the order service → the orders, cart and catalog stores →
`OrderDetailsPage`, `CheckoutPage` and `ConsoleOrdersPage` as `<script lang="ts">` with
`defineComponent`. The Options API stays.

- `src/vue-globals.d.ts` types what the app adds to every component (`$currentUser`, `$isStaff`,
  `$can`, `$bus`). The `consoleCompany` mixin is TypeScript too, since the console page uses it.
- The cart and catalog stores were not in the first plan. An unconverted store has no useful types:
  the catalog's products came out as `never` and the cart's lines as `any`, and both pass every check
  silently, so checkout looked typed while its prices weren't. **Convert a page's stores first.**
- The check found a real bug: a guest's cart item left from before sign-in has no row id, so removing
  it asked the backend to delete the cart row `undefined`. The cart now loads the server's cart instead.

**Checked:** each of these edits to `api.gen.ts` fails `npm run typecheck`: renaming `line_total` (the
bug this migration exists for, #44), `company_total`, `pg_approval_url` or the address's
`postal_code`; changing a product's `price` to a string; renaming the `shipped` status.

**Still unchecked on this path:** `ShippingAddressesService`, the user store and the toast store are
JavaScript. Checkout declares the address type itself, so its fields are checked but the route isn't.

## Phase 3 — keep the types current (open; mostly backend work)

CI here checks the code against the committed types, not against the backend, so stale types pass.

- The backend commits its `openapi.json`, and its CI fails when the file differs from what the app
  generates. An API change then shows up in the backend PR's diff.
- `gen:api` reads that file. The PR that changes the schema has a matching frontend PR.
- Routes with no `response_model` type as `unknown` (`POST /cart/add_cart`): give them one.
- Set `json_schema_serialization_defaults_required=True` on the backend's response models, then add
  `--default-non-nullable=false` to `gen:api`. Until then a request field with a default (`gateway` at
  checkout) has to be passed explicitly: the flag alone would also mark about 25 response fields
  optional that the backend always sends.

This can run before or alongside phase 2; neither blocks the other.

## Phase 4 — everything else (open)

1. Turn on `checkJs` for the remaining services without converting them. Tried once, not strict: 3
   errors, one a real bug (`shippingAddresses.service.js` called a method that no longer exists; fixed
   in phase 1).
2. Convert the remaining services to `route()`, then the remaining stores (user, toast, companies,
   tickets, lottery entries, notifications, concerts). `auth.service` and the
   `analytics`/`notification` utils carry the most logic and need the most care.
3. Components, money pages first (cart, history, product and ticket purchase, console sales), then the
   rest as they are touched. Convert the stores a page reads before the page (see phase 2). When every file is TypeScript, turn `allowJs` off.

Stopping after any step leaves a working app. Phases 2 and 3 carry most of the value.

## Not planned

- Runtime validation of responses (zod or similar). The types describe what the backend promises;
  the backend's own tests check that it keeps the promise.
- `<script setup>`, and upgrading axios (0.19). Each would be its own change.
