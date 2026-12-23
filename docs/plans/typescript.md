# Plan: TypeScript, in phases

English | [日本語](typescript_JP.md)

**Status:** phase 1 done (unreleased). Phases 2 and 3 are open.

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
- `npm run gen:api` writes `src/types/api.gen.ts` from the backend's `/openapi.json` (or
  `API_SCHEMA=<file>`). It's committed so CI and Vercel need no backend; regenerate it with the
  backend change that alters the schema. `src/types/api.ts` names the types code uses
  (`Order`, `OrderItem`, `CartDetail`, `Payment`, ...) and `ResponseOf<path, method>` /
  `BodyOf<path, method>` for any route.
- `src/types/api.check.ts` fails the type check if a route a typed service calls disappears from the
  schema or loses its response model.
- Converted to `.ts`: `env`, `services/{http.init,base.service,util,apiError}`, the order, cart,
  payment, products and analytics services, and the pure helpers in `utils/` (tax, format,
  pagination, stock, labels, formData, audit, permissions, media, palette, idolPortrait, pageTitle).
- Changes in behavior: none intended. `Http` (a class whose constructor returned an axios instance)
  became `createHttp()`, and `BaseService.call()` replaces the try/catch block repeated in every
  method. `ResponseWrapper` lost `success`, `statusMessage` and `message`, which nothing read.

**Checked:** lint, type check, 160 unit tests, build, 96 mocked e2e tests. The type check was shown to
fail on a wrong response type in a service (`Order` for `Order[]`) and on a string passed to
`withTax`; ESLint fails on an unused variable in a `.ts` file.

## Phase 2 — the rest of the services and the stores (open)

Convert the remaining services (events, members, account, auth, admin, support) the same way, then
the Pinia stores, typing state with the generated shapes. `auth.service` and `analytics`/`notification`
utils carry the most logic and need the most care.

## Phase 3 — components (open)

Move components to `<script lang="ts">` with `defineComponent`, pages that show money and orders
first (order details, checkout, cart, console orders and sales). The Options API stays; this project
doesn't switch to `<script setup>`. When every file is TypeScript, turn `allowJs` off.

## Not planned

- Runtime validation of responses (zod or similar). The types describe what the backend promises;
  the backend's own tests check that it keeps the promise.
- Upgrading axios (0.19) as part of this. It has its own plan if needed.
