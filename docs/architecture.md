# Architecture

How this codebase is put together and how to extend it consistently. This describes the
**actual current state of the code**, verified against the source — keep it that way as things
change. For *what the app actually does* (domain model, business rules, the concert/lottery/order
flow), see `business_logic.md` in this same folder. The backend lives in a sibling repo,
`i-dolly-backend`, with its own `docs/architecture.md` / `docs/database-design.md` /
`docs/api-spec.md` / `docs/project_status.md` — this frontend mirrors a lot of that backend's
domain model client-side (see `business_logic.md`), so when in doubt about a business rule, that
repo's docs (or the running API itself) are the source of truth, not this one.

## 1. Tech stack

- **TypeScript** (`~5.6`), being adopted in phases (`docs/plans/typescript.md`). The service
  layer's plumbing, the typed services (order, cart, payment, products, analytics), the pure
  helpers in `utils/`, and the order path (the orders, cart and catalog stores, `OrderDetailsPage`,
  `CheckoutPage`, `ConsoleOrdersPage`) are strict TypeScript; everything else is still JavaScript,
  allowed but not checked (`allowJs`, no `checkJs`). API shapes come from the backend's OpenAPI
  schema: `src/types/api.gen.ts` is generated from the backend's `openapi.json` (`npm run gen:api`)
  and never edited, and `src/types/api.ts` names the types code uses. `src/vue-globals.d.ts` types what the app
  adds to every component. `npm run typecheck` runs `vue-tsc`.
- **Vue 3** (`^3.4.21`), **Options API** throughout — no `<script setup>`/Composition API in this
  codebase, stay consistent with that.
- **Vite** (`^5.1.6`) — dev server, build, and preview all go through it (`npm run dev` / `build` /
  `preview`).
- **Vue Router 4** (`^4.3.0`), `createWebHistory()` (not hash mode) — see §3.
- **Pinia** (`^2.1.7`), Options-style stores (`defineStore(id, { state, getters, actions })`) — see
  §4.
- **vue-i18n** (`^11.4.10`), `legacy: true` (deliberate — gives every Options-API component
  `this.$t`/`this.$i18n` without composition boilerplate) — see §6.
- **axios** (`^0.19.2`, notably pre-1.0 — check behavior against that version specifically if
  something axios-related looks off) via a small `Http`/`BaseService` wrapper — see §5.
- **Sass** (`^1.103.1`) for styling — see §7.
- **ESLint** (`^8.57.0` + `eslint-plugin-vue` `^9.23.0`) — `npm run lint` runs `eslint src --ext
  .js,.ts,.vue`. Config in `.eslintrc.cjs`: `eslint:recommended` + `plugin:vue/vue3-essential`
  (and `@typescript-eslint/recommended` for `.ts` files),
  `vue/multi-word-component-names` and `vue/no-reserved-component-names` both off (this codebase's
  convention includes single-word names like `Header`, `Footer`, `Login`, icon components).
- **Tests:** Vitest unit tests (`npm test`, files under `src/**/__tests__/`) and a Playwright suite
  against a mocked backend (`npm run test:e2e`, `e2e/`, the fake API in `e2e/support/mockApi.js`);
  `e2e/live/` needs a real backend and stays manual. CI (`.github/workflows/test.yml`) runs lint,
  the type check, unit tests, the build and the mocked Playwright suite on every push and pull request.

## 2. Project structure

```
src/
  pages/              one file per route (see routes.js), grouped into feature-area subfolders:
                       auth/ (login/register/password reset), events/ (browse + ticket/lottery
                       purchase), members/ (idols/groups), store/ (catalog/cart/checkout),
                       payment/ (PayPal return/cancel landing pages), account/ (history,
                       notifications, order/ticket/lottery detail, settings), static/ (about/
                       contact/guidelines/404), plus console/ for the staff console (one set
                       of pages for managers and admins, see §3)
  layout/              index.vue (AppLayout, mounted once for the whole session), Header.vue,
                       Footer.vue
  components/          shared UI — cards, form primitives (Ui*), icons/, progress-loaders/,
                       analytics/ (the event analytics charts, see §3)
  store/               Pinia stores, one per domain concern — see §4
  services/            one *.service.(js|ts) per backend router, all extending BaseService — see §5
  router/              routes.js (route table), middlewares.js (guards), index.js (router instance)
  i18n/                index.js (i18n instance) + locales/en.js + locales/ja.js — see §6
  scss/                _variables.scss, _fonts.scss, _mixins.scss, _medias.scss, _global.scss,
                       style.scss (entry point) — see §7
  utils/               pure helper functions (format, media, notification, palette, tax,
                       permissions, ...)
  mixins/              currentUser.js ($currentUser, $isStaff, $can(permission)) + index.js
                       (registration); consoleCompany.ts (a console page's working company,
                       see §3) is imported by the pages that use it
  data/                static lookup data (e.g. statusMeta.js for StatusBadge)
  core/                small internal helpers (assert/, index.js)
  plugins/              registerPlugins(app) — currently just globalEventBus (mitt)
  types/               api.gen.ts (generated from the backend's OpenAPI schema) + api.ts (names)
  env.ts               the one place env vars are read — see §8
  main.js              app bootstrap: createApp → use(pinia/router/i18n) → registerMixins/Plugins
                       → mount
```

## 3. Routing (`src/router/`)

**`routes.js`** — one array of route objects. Conventions, confirmed consistent across every
route:
- `name` is kebab-case and mirrors the path segments (`/console/companies/:id/edit` →
  `console-companies-edit`, `/console/products/:id/sales` → `console-products-sales`). The one
  exception is the aliased root: `path: '/events'` with `alias: '/'`, `name: 'events'`.
- `meta.title` — every route sets `` `${DOMAIN_TITLE} | <section>` ``, applied to
  `document.title` by `setPageTitleMiddleware`.
- `meta.isAuth: true` — gates any route requiring a logged-in session (checkout, history,
  notifications, account settings, every console route, event-tickets, event-lottery-entry,
  lottery-details/payment). Enforced by `checkAccessMiddleware`; redirects to `login` if the
  visitor has no `currentUser.id`.
- `meta.roles` — the account types a route is for. Every console route (`/console/*`) lists
  `['manager', 'admin']`: managers and admins share one console, and what each sees in it comes
  from `meta.permission` below. The exception is `console-unavailable` (`['manager']`). Checked by
  the same guard (redirects to `events` if the current role isn't listed), so a fan never opens
  the console. `meta.ownCompany` marks a page about the account's own company (`console-team`,
  `console-activity`): it also needs a `company_id`, which an admin doesn't have (admins reach
  teams through Users and a company's Invitations).
- `meta.permission` — what the account must be allowed to do on that page, one of the backend's
  permissions (`'console.read'`, `'buyer.read'`, `'talent.manage'`, …; the matrix is in the
  backend's `docs/api-spec.md` §0, the constants in `src/utils/permissions.ts`). Every staff route
  has one: list and sales pages `console.read`, orders and lottery results `buyer.read`, the create/
  edit forms the matching `*.manage`, companies `platform.companies`, users and the audit log
  `platform.users`. Missing it, the guard sends the visitor to `staffHomeFor(user)` — the console
  home (`console-events` for a manager, `console-companies` for an admin), or
  `console-unavailable` (a manager
  with no company or a deactivated one holds no permission and gets a page saying so instead of an
  empty console). Inside a page, actions render from `$can(...)` the same way (a viewer sees no
  Add/Edit/Deactivate, no Ship, no draw button), and the header's console menu shows each link
  for the permission its page needs. `console-team` (`members.manage`, owners) is the team page:
  members and invitations through `services/members/team.service.js`; `console-activity`
  (`audit.read`) its audit log. The platform pages: `console-companies` (with
  `console-company-invitations`), `console-users` and `console-audit`, through
  `services/admin/admin.service.js` (the backend's `/admin/*`). Two shared components serve the
  team and the platform pages: `InvitationsPanel` (given an `api` of list/invite/resend/revoke)
  and `AuditLogTable` (given `fetchPage`, plus `companies` for the admin's company column and
  filter; `utils/audit.ts` formats actors and changes).
- **The working company.** A manager always works on their own company; an admin picks one with
  `ConsoleCompanyPicker`, kept in `store/console.js` for the tab's session (it survives moving
  between pages and a reload, and is cleared on logout). Pages read it through the
  `consoleCompany` mixin: `companyId` (the manager's own, or the admin's pick, `''` until picked)
  and `ofCompany(rows)` (an admin gets every company's rows from the server, so this narrows them;
  a manager's rows were already scoped and pass through). Idols, groups and events need a pick
  before an admin sees a list or the Add link; products and orders list every company until one
  is picked, then send `company_id` (the backend then adds the platform's own products). On a
  create form the new row goes to the working company, and an admin may also create a platform
  product (no company, no album/merch detail row, `POST /products/add_product`, offered for
  `platform.catalog`). The events table cancels an event in place (`event.manage`); the lottery
  draw runs from the event's form only, which knows whether every open entry window has closed.
- **Event analytics.** `console-events-analytics` (`/console/events/:id/analytics`,
  `console.read`, linked from each events-table row) reads `GET /analytics/concerts/{id}` through
  `services/analytics/analytics.service.ts`: five headline tiles, tickets or revenue per Japan day
  by sale method (`components/analytics/DailySalesChart.vue`, a stacked bar per day in plain SVG,
  with a hover/focus tooltip and a table view), and the lottery funnel
  (`components/analytics/LotteryFunnel.vue`). `utils/analytics.js` shapes the response: days stay
  `YYYY-MM-DD` strings (a `Date` would shift them by the browser's time zone), and the days
  without sales between the first and the last are filled with zeros. No chart library: the two
  series' colours (blue, orange) and the funnel's three blues were checked for colour-blind
  separation and contrast; the orange is under 3:1 on white, which is why the table view and the
  legend are always there. The numbers come from the backend's analytics facts, refreshed about
  every minute, and miss sales from before analytics was switched on: the page says so.
- The two old console trees' URLs (`/manager/*`, `/admin/*`) redirect to the same path under
  `/console/`, so bookmarks and links in older emails still open.
- Public routes (events/members/groups/store, their detail pages, guidelines/about/contact,
  login/register/forgot/reset-password, and `invite-accept` — the invitation email's link, whose
  `?token=` is the credential) carry neither `isAuth` nor `roles`.
- `/settings` (`name: 'settings-root'`) is a special case: `isAuth`-only, no component — a pure
  redirect target. It's resolved by a *guard* (`redirectSettingsRootMiddleware`), not a static
  `redirect:` on the route, specifically so it runs after `initCurrentUserStateMiddleware` and can
  rely on `currentUser.role` actually being populated, including right after a hard reload.

**`middlewares.js`** — four guards, registered in `router/index.js` in this exact order (confirmed
exhaustive, nothing else registered):
```js
router.beforeEach(initCurrentUserStateMiddleware)   // restores a session from the refresh cookie
router.beforeEach(redirectSettingsRootMiddleware)    // /settings -> role-appropriate landing route
router.beforeEach(checkAccessMiddleware)             // isAuth / roles enforcement
router.beforeEach(setPageTitleMiddleware)            // document.title from meta.title
```
`initCurrentUserStateMiddleware` **must always call `next()`**, even when its token-refresh attempt
fails — a swallowed error that never calls `next()` leaves the navigation (and `<router-view>`)
hanging forever. See §5 for why this only matters when the frontend and backend are cross-origin.

## 4. State management (Pinia, `src/store/`)

Stores are grouped into the same feature-area subfolders as `pages/` (§2) — `auth/` (auth, user),
`events/` (concerts, lotteryEntries, tickets), `members/` (idols, companies), `store/` (catalog,
cart, orders), `account/` (notifications) — with `pinia.js`, `toast.js`, `dom.js` and `console.js`
(an admin's working company in the console, §3) staying at the top level as cross-cutting infra used everywhere, not owned by any one feature. A store's module is
chosen by the backend resource it wraps (e.g. `tickets.js` → `events/`, since a ticket is bought
either direct-sale or via lottery), not by which page happens to render it — most stores are
consumed from several different page modules regardless of where the store itself lives.

Most stores that fetch a collection from the backend follow the same shape:

```js
state: () => ({ items: [], loading: false, loaded: false, error: null }),
actions: {
  async fetchAll ({ force = false } = {}) {
    if (this.loaded && !force) return
    if (fetchAllPromise) return fetchAllPromise   // only in stores that need it, see below
    this.loading = true
    ...
  },
  clearOnLogout () { this.items = []; this.loaded = false; this.error = null }
}
```
- `loaded` makes `fetchAll()` a safe no-op to call from multiple places (every page that needs the
  data just calls it in `created()`; only the first caller actually hits the network).
- `clearOnLogout()` exists on every store holding fan-specific data (orders, tickets,
  lotteryEntries, notifications, cart) — `Header.vue`'s `$currentUser.id` watcher calls all of them
  on logout so the next person on the device (or a guest) never sees a stale fan's data. Stores
  holding only public/catalog data (catalog, idols, concerts, companies) have no `clearOnLogout` —
  there's nothing fan-specific to clear.
- **In-flight de-dupe**: `concerts.js`, `lotteryEntries.js`, and `notifications.js` additionally
  track a **module-level** (not reactive-state) `let fetchAllPromise = null` so that two callers
  firing `fetchAll()` in the same tick (e.g. `Header.vue`'s `created()` plus whichever page also
  calls it) share one in-flight request instead of each firing its own. Module-level rather than
  state because a `setInterval` id, a DOM listener reference, or an in-flight `Promise` shouldn't
  live inside a reactive Pinia proxy (storing a raw `Promise` in reactive state can break its
  `.then()` — Vue's `reactive()` wrapping doesn't play well with Promise internals). Add this
  pattern to any *new* store where multiple independent call sites might race on first load.

**Deviations from the fetchAll/loaded pattern** (all confirmed intentional, not oversights):
- `notifications.js` — no `loaded` flag; it's poll-driven, not fetch-once. Owns its own polling
  loop (`startPolling`/`stopPolling`, 20s interval, pauses on `visibilitychange`) — see
  `business_logic.md` §6 for the actual polling contract this implements.
- `cart.ts` — no `loaded`; always considered ready, either localStorage-backed (guest/non-fan) or
  server-backed (fan), gated by an `isServerBacked` getter. `clearOnLogout` empties it rather than
  restoring a pre-login guest cart.
- `user.js` — no fetchAll/loaded pattern at all: a single `getCurrent()` action plus
  `setCurrentUser()`. This store's `currentUser.id` is the "am I logged in" source of truth every
  other store's actions gate on (`if (!user.id || user.role !== 'fan') return`). `currentUser`
  mirrors `GET /profile/me`, including `company` and `permissions`; getters `permissions` and
  `isStaff` (account type). `permissionsOf()` derives the list from `role`/`company_role` when a
  backend older than the permissions contract sends none, so a manager isn't locked out.
- `auth.js` — trivial, just `{ accessTokenExpDate }` for `AuthService`'s expiry check.
- `dom.js` — viewport-width tracker (`windowWidth` + `isExtraSmall/isSmall/isTablet/isDesktop`
  getters), driven by a resize listener in `layout/index.vue`.
- `toast.js` — a plain queue (`toastsList`), not a fetch-backed store at all.

## 5. Service layer (`src/services/`)

Services are grouped into the same feature-area subfolders as `pages/`/`store/` (§2/§4) — e.g.
`concerts.service.js`/`ticketTypes.service.js`/`ticket.service.js` under `events/`,
`idols.service.js`/`companies.service.js` under `members/` — with `base.service.ts`, `http.init.ts`
and `util.ts` staying at the top level (shared plumbing every service imports, regardless of its
own module). Every moved file imports these three via `'../base.service'`/`'../http.init'`/
`'../util'`; cross-module references (e.g. `auth.service.js` reaching `store/auth/user.js`) go
through the `@/` absolute alias instead of a relative path, so they don't break if either side
moves again.

Every service extends `BaseService` (`base.service.ts`), which provides:
- `static get entity()` — the REST resource name, e.g. `'concerts'`.
- `request({ auth: true|false })` — returns a fresh axios instance (`createHttp`,
  `http.init.ts`). `auth: true` attaches an interceptor that sets the bearer header and, if the
  access token is expired, refreshes it first — see §8 for the full token lifecycle.
- `call(send)` — sends one request and resolves to a `ResponseWrapper<T>` (`services/util.ts`:
  `.data` and `.status`); any failure is thrown as an `ApiError` (`services/apiError.ts`). A typed
  service declares `T` (e.g. `OrderService.fetchAll(): Promise<ResponseWrapper<Order[]>>`).
  `responseWrapper(response, data)` is the same wrapper for a reshaped body.
- `route(method, path, options)` — how a `.ts` service sends a request:
  `this.call(() => this.route('patch', '/order/{order_id}/ship', { auth: true, path: { order_id } }))`.
  The path is a key of the generated schema, and decides the response type and the path params, query
  and body the call must pass. After `gen:api`, a renamed route or a changed response model fails the
  type check in the service.
- Generic inherited methods: `getAllPublic()` (`GET {entity}/all`, 404→`[]`),
  `getByIdPublic(id)` (`GET {entity}/{id}`), and the auth-required `create`/`update`/`remove`.
- `getStaffPage(page, params)` — `GET {entity}/{page}` for the manager/admin settings-page
  bundles (`manager-idols-page`, `manager-events-page`, ...). Sends the bearer token, and on
  `401` refreshes once and retries (then drops the session and goes to login), on `403` reloads
  the current user and leaves the staff area (but not for `other_company`: another company's or
  the platform's record, refused with a permission the account does hold, so there's nothing to
  reload and the page shows "This belongs to another company"), and on `429` waits the seconds the `detail` names
  (capped at 60) before one retry. An error that already redirected carries `redirected: true`,
  so pages skip showing it.
- **404-as-empty-list convention**: any list endpoint that 404s on an empty result (rather than
  returning `[]`) has its own try/catch translating that specific 404 into
  `this.responseWrapper(error.response, [])` — see `lottery.service.js`'s `getMyEntries`,
  `notification.service.js`'s `getMine`, etc. for the pattern to copy in a new service method.
- **"Page-shaped" bundled endpoints**: rather than a page firing several requests for
  concert+venue+ticket_types+lineup+campaigns separately, the backend bundles all of it into one
  response the frontend just destructures (`ConcertsService.getDetailPublic(id)` →
  `response.data.{concert,venue,ticket_types,lineup,performing_groups,lottery_campaigns,
  direct_sale_campaigns,has_ticket,has_won_lottery,entered_campaign_ids,my_lottery_preferences}`).
  The same convention exists for `getEventsPagePublic`, `getStorePagePublic`,
  `getMembersPagePublic`, `getGroupsPagePublic`, and every manager/admin `getManagerXPage` /
  `getManagerXFormPage` method. **When a page needs data from more than one place, check for
  an existing bundled endpoint (or ask whether one should be added) before reaching for several
  parallel service calls** — this is a deliberate, established convention, not just an
  optimization.
- **Confirmed deviations** (intentional, not bugs): `auth.service.js` isn't a `BaseService`
  subclass at all (unauthenticated calls use raw `axios` directly, since login/register/refresh
  can't attach a bearer token that doesn't exist yet); `cart.service.ts` uses its own
  `add_cart`/`see_cart`/`delete_cart` action-verb routes instead of the generic
  create/getAllPublic/remove; `ticketTypes.service.js` has no bulk `/all` route (a ticket type is
  always scoped to one concert, fetched via `getByConcertPublic`); `shippingAddresses.service.js`
  uses `/fetch` rather than `/all`.

## 6. i18n (`src/i18n/`)

- Exactly two locales: `en.js` and `ja.js` (kept in lockstep — same key structure, verbatim). No
  third locale exists.
- `createI18n({ legacy: true, locale, fallbackLocale: 'en', messages: { en, ja } })`.
- Active locale persists to `localStorage['i-dolly-locale']` (exported as `LOCALE_STORAGE_KEY`),
  read on boot (defaults to `'en'` if unset/invalid). `LanguageSwitcher.vue` sets
  `this.$i18n.locale` directly and writes back to storage.
- Locale files are namespaced per page/feature area (`common`, `nav`, `events`, `eventDetail`,
  `lotteryEntry`, `managerIdols`, `adminCompanies`, ...) — **when adding UI text for a new page,
  add a new top-level key matching the page name**, don't scatter strings across unrelated
  namespaces. **A literal `@`, `|`, `{` or `}` in a message is vue-i18n syntax** — write `{'@'}`
  (e.g. an email placeholder); `src/i18n/__tests__/messages.spec.js` compiles every message of
  both locales so a broken one fails the unit tests instead of blanking its page. The console's
  idol/group/event/product/order pages use the `managerX`/`managerXForm` namespaces (named before
  the two consoles became one); the platform pages use `adminCompanies`, `adminCompanyInvitations`
  and `adminUsers`. The audit log's `auditLog`, `auditActions` and `auditFields` serve the
  activity and audit pages.

## 7. Styling (`src/scss/`)

- **Color tokens** (`_variables.scss`): `$color-white`, `$color-body`, `$color-error`,
  `$color-line`, `$color-black-transparent`, `$color-font-main`, `$color-font-dim`,
  `$color-font-placeholder`, `$color-gray-50/100/200/300/400/450/500`, `$color-brand`,
  `$color-brand-deep`, `$color-brand-tint`, `$color-brand-tint-2`, `$color-ink`, and
  `$gradient-backdrop` (the six-stop pastel gradient behind every page). Use these, don't hardcode
  hex values in a component.
- **Font tokens** (`_fonts.scss`): `$font-title`, `$font-content`, `$font-content-alt` — all three
  currently resolve to the same family (`'M PLUS 1', sans-serif`); weight (400–900) does the
  differentiation, not family swapping.
- **Media-query mixins** (`_medias.scss`): `media_mobile` (≤640px), `media_tablet` (≤1024px),
  `media_desktop` (≤4096px) — `@include media_mobile { ... }` etc. (`media_ie`/`media_edge` also
  exist but are legacy, unlikely to be relevant to new work).
- **`_global.scss`** carries a handful of `!important`-forced global resets that every component
  relies on implicitly:
  - `select { appearance: none !important; ...background-image: <inline chevron svg>... }` — a
    custom chevron replaces the native dropdown arrow site-wide; don't re-implement this per
    component.
  - `input, textarea, select { font-size: 16px !important; }` under `media_mobile` — stops iOS
    Safari auto-zooming on focus.
  - `.wrapper` — the site's central max-width container (1200px desktop / 1024px tablet,
    `min-width: 300px`), used on every page's hero/content sections.
  - `.fade-enter-active`/`.fade-enter`/`.fade-leave-to` — the route-transition fade used by
    `layout/index.vue`'s `<transition name="fade">`.
- **Known gotcha worth remembering**: a `.field-grid { grid-template-columns: repeat(2, 1fr) }`
  two-column form grid whose grid-item class (`.field`) doesn't set `min-width: 0` will render
  unequal columns the moment a `<select>` inside it has a long `<option>` (grid items default to
  `min-width: auto`, so the longest option's min-content width overrides the `1fr` split). Every
  form page using this pattern with a `<select>` needs `min-width: 0` on `.field` — see
  `ConsoleEventFormPage.vue`/`ConsoleProductFormPage.vue`/`ConsoleIdolFormPage.vue` for the fix
  already applied; apply the same one-line fix to any *new* two-column form with a select.
- **Another gotcha**: a table row whose thumbnail `<img v-if="...">` renders nothing for a
  no-image record collapses shorter than every other row. The fix is a `v-else` placeholder
  (`<span class="thumb thumb--empty">`) reserving the same footprint — see
  `ConsoleProductsPage.vue`/`ConsoleIdolsPage.vue`.

## 8. Auth flow

- **Access token**: a short-lived JWT held only in an in-memory module variable
  (`auth.service.js`'s `BEARER`) — never persisted, so it's gone on every full page reload by
  design.
- **Refresh token**: an opaque token delivered as an `httponly` cookie by the backend
  (`POST /account/login` / `POST /account/refresh`), `Secure` + `SameSite=None` — `None` (not
  `Lax`) specifically because the frontend (Vercel) and backend (a separate host, e.g. Render) are
  different origins in production; a `Lax` cookie is never sent on the cross-site XHR/fetch
  `POST /account/refresh` call this app makes, only on top-level navigations, so `Lax` here means
  every reload silently fails to restore the session in production even though it "works" in local
  dev (same site there, since `localhost:8080`/`:8000` differ only by port, and "site" ignores
  port).
- **`createHttp`** (`http.init.ts`): when called with `{ auth: true }`, the instance's request
  interceptor dynamically imports `AuthService` (breaking a
  `http.init → auth.service → store/user → users.service → base.service → http.init` circular
  import), sets the bearer header, and — if `AuthService.isAccessTokenExpired()` and a refresh
  token exists — calls `AuthService.refreshTokensOnce()` first and retries with the new token.
- **Session restore on boot/reload**: `initCurrentUserStateMiddleware` (see §3) is what actually
  recovers a session after a reload: if a refresh-token flag exists in `localStorage` but
  `currentUser.id` is empty (fresh page load), it awaits a token refresh + `userStore.getCurrent()`
  before letting navigation proceed. This is a router *guard*, not a page-level concern — a page
  never needs to think about "am I logged in yet" during its own `created()`.
- **Boot loading state**: `layout/index.vue` shows `<UiPageLoader/>` in place of `<router-view>`
  until `router.isReady()` resolves, specifically to cover the window where the guard above is
  still awaiting a slow/cold backend — without it, a slow first navigation renders as a blank page
  under an otherwise-fine header (the header lives outside `<router-view>`, so it always renders
  immediately regardless of navigation state).

## 9. Deployment

- **Frontend**: Vercel (`vercel.json` at the repo root — a single SPA-fallback rewrite,
  `"/(.*)" → "/index.html"`, required because `createWebHistory()` needs the server to serve
  `index.html` for every path). No other root-level deployment config.
- **Backend**: a separate host (a different origin from the Vercel frontend in production — this
  is *why* the `SameSite=None` cookie requirement in §8 exists at all; it wasn't needed back when
  everything ran on `localhost`).
- **The one env var this app reads**: `VITE_API_URL` (`src/env.ts`) — the backend's base URL.
  Falls back to `http://localhost:8000` if unset. `DOMAIN_TITLE` (`'I-Dolly'`) is hardcoded, not an
  env var.
