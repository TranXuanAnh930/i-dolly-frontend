# Plan: TypeScript, in phases

English | [日本語](typescript_JP.md)

**Status:** phases 1 to 3 are done, and phase 4 for everything outside the components and for the
money pages (released in 1.7.0). 74 of 93 `.vue` files are still JavaScript.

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
- `npm run gen:api` writes `src/types/api.gen.ts` from the backend's schema (phase 3 says which). The
  file is committed so CI and Vercel need no backend. `src/types/api.ts` names the shapes code uses
  (`Order`, `CartDetail`, ...).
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

## Phase 3 — keep the types current (done)

CI here checks the code against the committed types, so types that no longer match the backend pass.
Three things keep them current:

- The backend commits `openapi.json` (`make openapi`), and its CI fails when the file differs from what
  the app generates, so an API change shows in the backend PR's diff.
- `gen:api` reads that file from the backend checkout next to this one.
- CI here compares the types with the backend branch of the same name as the PR's target
  (`scripts/check-api-types.sh`). A difference is a warning, not a failure, so that a backend merge
  doesn't block unrelated frontend work.

On the backend, every route now has a response model, so nothing types as `unknown`
(`CartService.add` returns `CartRead`), and every response field is required. That made
`--default-non-nullable=false` safe to turn on: a request field with a default, such as `gateway` at
checkout, can be left out, and no response field turned optional.

**After a backend change:** `npm run gen:api`, `npm run typecheck`, fix what it reports, and commit
the types with the fix.

**Limit:** a warning can be ignored. Run `scripts/check-api-types.sh main` before a release.

## Phase 4 — everything else (74 components open)

**Done: everything outside the components.** All services, stores, router files, mixins, plugins,
i18n and `utils/` are strict TypeScript; only the unit tests stay JavaScript.

- Every service call goes through `route()`, except login, register, refresh and logout, which
  `auth.service.ts` sends itself with the schema's types.
- `BaseService`'s generic `create`, `update`, `remove`, `getAllPublic`, `getByIdPublic` and
  `getStaffPage` built their URL from a string and returned `unknown`. Each entity now has its own
  typed method, so they are gone, along with `entity`, `core/assert` (it checked those methods'
  arguments at run time) and the `util` dependency.
- `route-meta.d.ts` types a route's `meta`, so a misspelled permission or role in `routes.ts` fails.

**Checked:** the 84 service calls recorded before and after send the same requests. Each of these edits
to `api.gen.ts` fails `npm run typecheck`: renaming a route, a path parameter, `access_token`,
`/profile/me`'s `permissions`, the unread `count`, a campaign's `draw_at` or a notification type, and
adding a concert status.

**Done: the money pages.** Cart, product detail, history, ticket details, ticket purchase, lottery
entry, lottery result and payment, the two PayPal pages, the console's sales and analytics pages, and
the components they show data in (`ReleaseCard`, `DailySalesChart`, `LotteryFunnel`).

- A status that decides what a page says is looked up in a `Record<Status, ...>`, not a chain of
  `===` with a default. A status added on the backend is then a type error, not a page that silently
  says "confirmed".
- The check found two bugs. A PayPal ticket purchase compared the ticket's status with `'pending'`,
  which no ticket has (it is `pending_payment`), so the buyer saw "declined" and was never sent to
  PayPal. History called an expired ticket "confirmed".

**Checked:** each of these edits to `api.gen.ts` fails `npm run typecheck`: adding a ticket, order or
payment status; renaming `pending_payment`, `price`, `resale_cap_quantity`, `pg_approval_url`,
`line_total`, a sale's `source` or the analytics' `win_rate`.

**Open: the other 74 of 93 `.vue` files** are still JavaScript, so those pages can still pass a wrong
field to a typed service. Convert them as they are touched. When every file is TypeScript, turn
`allowJs` off.

## Not planned

- Runtime validation of responses (zod or similar). The types describe what the backend promises;
  the backend's own tests check that it keeps the promise.
- `<script setup>`, and upgrading axios (0.19). Each would be its own change.
