# I-Dolly Frontend

Frontend for **I-Dolly**, a mock idol/artist ticketing and merch storefront — browsing concerts and
member/idol/group profiles, direct-sale and lottery ticket flows, a merch store with cart/checkout
(mock gateway or PayPal), fan order/ticket/lottery history with notifications, and manager/admin
back-office CRUD for concerts, idols, groups, products and orders.

Built with Vue 3, Vite, Pinia and vue-i18n. Talks to a separate FastAPI backend
(`i-dolly-backend`, a sibling repo).

## Tech stack

- [Vue 3](https://vuejs.org/) — Options API throughout (no `<script setup>`/Composition API)
- [Vite](https://vitejs.dev/) — dev server & build
- [Vue Router 4](https://router.vuejs.org/) — `createWebHistory()`
- [Pinia](https://pinia.vuejs.org/) — state management, Options-style stores
- [vue-i18n](https://vue-i18n.intlify.dev/) — localization (`en`, `ja`), `legacy: true` mode
- [Axios](https://axios-http.com/) (pre-1.0, `^0.19.2`) — HTTP client, via a small `Http`/
  `BaseService` wrapper
- Sass (`@use` module API)
- Docker + nginx — optional containerized production build (see [Docker](#docker))
- TypeScript (strict), being adopted in phases: everything outside the components, and the money pages
  (see [`docs/plans/typescript.md`](docs/plans/typescript.md))
- Tests: [Vitest](https://vitest.dev/) for units, [Playwright](https://playwright.dev/) end to end
  against a mocked API in CI, and a live suite against a real backend (`e2e/live/`)

## Getting started

### Prerequisites

- Node.js 22+ (required by `vue-i18n` 11)
- Docker (optional — only for the [containerized build](#docker))
- A running instance of the [`i-dolly-backend`](../i-dolly-backend) API

### Install

```bash
npm install
```

### Configure

The API base URL comes from the `VITE_API_URL` env var (see [`src/env.ts`](src/env.ts)); with
nothing set it falls back to `http://localhost:8000`, so local dev needs no configuration as long
as the backend runs on its default port. To point at a different backend (e.g. a deployed one),
copy [`.env.example`](.env.example) to `.env.local` and set `VITE_API_URL` there.

### Develop

```bash
npm run dev
```

Starts the Vite dev server on `http://localhost:8080`.

### Build

```bash
npm run build
```

Outputs a production build to `dist/`.

### Preview a production build

```bash
npm run preview
```

### Lint and type check

```bash
npm run lint
npm run typecheck
```

### Test

```bash
npm test           # unit
npm run test:e2e   # end to end, mocked API
```

`typecheck` runs `vue-tsc` over the TypeScript files (see `docs/plans/typescript.md`). The API types
in `src/types/api.gen.ts` are generated from the backend's `openapi.json`. Regenerate them after a
backend change:

```bash
npm run gen:api
```

It reads `../i-dolly-backend/openapi.json`; set `API_SCHEMA` to a file or a URL to read another one.
CI warns when the types differ from the backend's `develop` (or `main`, for a release).

### Docker

The [`Dockerfile`](Dockerfile) is a multi-stage build: Node 22 runs `npm run build`, then the
static `dist/` is served by nginx (config in [`docker/nginx.conf`](docker/nginx.conf), with the same
SPA fallback as `vercel.json`).

```bash
# with docker compose — served on http://localhost:8080
VITE_API_URL=https://i-dolly-backend.onrender.com docker compose up --build

# or plain docker
docker build --build-arg VITE_API_URL=https://i-dolly-backend.onrender.com -t i-dolly-frontend .
docker run --rm -p 8080:80 i-dolly-frontend
```

`VITE_API_URL` is inlined by Vite **at build time**, so it is a build arg rather than a runtime env
var; rebuild the image to point at a different backend. Compose defaults it to
`http://localhost:8000`, and that URL is resolved by the user's browser, not inside the
container.

### Makefile

A [`Makefile`](Makefile) wraps the npm scripts and Docker commands above. Run `make` to list
every target.

| Target | What it does |
| --- | --- |
| `make install` | `npm ci` |
| `make dev` / `build` / `preview` | Vite dev server, production build, preview of that build |
| `make lint` / `typecheck` / `test` | ESLint, vue-tsc, vitest |
| `make clean` | Remove `dist/` and `node_modules/` |
| `make docker-build` / `docker-run` / `docker-stop` | Build the image, run it detached on `PORT`, stop it |
| `make up` / `down` / `logs` | `docker compose` up (with rebuild), down, follow logs |

`dev`, `build`, `lint`, `typecheck` and `test` run `npm ci` first if `node_modules/` is missing or older than
`package.json` / `package-lock.json`. Variables can be overridden on the command line, e.g.:

```bash
make build VITE_API_URL=https://i-dolly-backend.onrender.com
make docker-build docker-run VITE_API_URL=https://i-dolly-backend.onrender.com PORT=3000
```

`VITE_API_URL` is passed on only when set, so `make build` without it still picks up `.env.local`.

## Project structure

```
src/
├── assets/            Fonts, images and other static media
├── components/        Shared UI — cards, form primitives (Ui*), icons/, progress-loaders/
├── data/              Static lookup data (e.g. statusMeta.ts for StatusBadge)
├── i18n/              vue-i18n setup and locale files (en, ja)
├── layout/            App shell — index.vue (AppLayout), Header.vue, Footer.vue
├── mixins/            Global mixins (currentUser.ts → this.$currentUser)
├── pages/             Route-level page components, grouped into feature-area subfolders:
│                      auth/, events/, members/, store/, payment/, account/, static/, plus
│                      manager/ and admin/ for staff-only CRUD
├── plugins/           App-wide plugin registration (event bus via mitt)
├── router/            Router instance, routes and navigation middlewares
├── scss/              Global styles, variables and mixins
├── services/          API access layer — one *.service.(js|ts) per backend resource, all extending
│                      BaseService, grouped into the same feature-area subfolders as pages/
├── store/             Pinia stores, one per domain concern, same feature-area subfolders
├── types/             API types generated from the backend's OpenAPI schema, and their names
├── utils/             Stateless helper functions (format, tax, notification, palette, ...)
├── env.ts             Runtime environment config (API URL, domain title)
└── main.ts            App entry point
```

Docker-related files and the [`Makefile`](Makefile) live at the repo root: [`Dockerfile`](Dockerfile) (multi-stage build),
[`docker-compose.yml`](docker-compose.yml), [`.dockerignore`](.dockerignore), and
[`docker/nginx.conf`](docker/nginx.conf) (nginx config for serving the built SPA).

For a deeper, source-verified walkthrough of how the code is organized (routing conventions,
store/service patterns, i18n setup, styling) see [`docs/architecture.md`](docs/architecture.md).
For what the app actually models — roles, the concert/ticket/lottery/order domain, the business
rules the frontend enforces or mirrors — see [`docs/business_logic.md`](docs/business_logic.md).

### Key flows

- **Storefront**: browse events/members/groups/store (`EventsPage`, `MembersPage`, `GroupsPage`,
  `StorePage`) → event/product detail → cart → `CheckoutPage`.
- **Tickets**: direct-sale purchase (`TicketPurchasePage`) or lottery application
  (`LotteryEntryPage`, ranked preferences) → if the fan wins, pay via `LotteryPaymentPage`
  (reached from a "Pay for ticket" CTA on `LotteryResultDetailsPage`/history).
- **Payment**: every checkout (merch order, direct-sale ticket, lottery-won ticket) lets the fan
  choose **mock** (instant simulated approve/decline) or **PayPal** (redirects to PayPal, returns
  through `PaypalReturnPage`/`PaypalCancelPage` to capture or acknowledge the cancellation).
- **Fan account**: `HistoryPage` (orders/tickets/lottery entries), `NotificationsPage` +
  `NotificationDropdown` (short-polled unread notifications), `AccountSettingsPage`.
- **Console** (`pages/console/`, `/console/*`): one console for managers and admins — idols,
  groups, events (ticket types, lottery/direct-sale campaigns, running the draw), products,
  order/sales history, and for an owner the team and its activity log. A manager works on their
  own company; an admin picks a company once (kept across pages) and also gets companies (with
  each company's invitations), users, the audit log, and platform products. Each link and action
  shows for the permission it needs. The old `/manager/*` and `/admin/*` URLs redirect here.
  Each event has an analytics page: headline numbers, sales per day by sale method, and the
  lottery funnel.

### Services

API calls are grouped into one class per resource in `src/services/`, all extending
`base.service.ts`. Like `pages/`, they're organized into the same feature-area subfolders:
`auth/` (auth, users), `events/` (concerts, venues, ticketTypes, lottery, directSaleCampaign,
ticket), `members/` (idols, groups, idolColors, companies), `store/` (products, albumDetails,
cart, order), `payment/` (payment), `account/` (notification, shippingAddresses) — with
`base.service.ts`, `http.init.ts` and `util.ts` staying top-level as shared plumbing. `http.init.ts`
sets up the shared Axios instance; `auth.service.ts` handles login/refresh; `util.ts` provides the
`ResponseWrapper` every call resolves to, and `apiError.ts` the `ApiError` every failure becomes.

### Store

Pinia stores under `src/store/` follow the same subfolder split: `auth/` (auth, user), `events/`
(concerts, lotteryEntries, tickets), `members/` (idols, companies), `store/` (catalog, cart,
orders), `account/` (notifications) — with `pinia.ts`, `toast.ts` and `dom.ts` staying top-level as
cross-cutting infra used app-wide.

### Router

- `routes.ts` declares all routes — fan-facing, plus the console's `/console/*` gated by
  `meta.roles: ['manager', 'admin']` and each page's `meta.permission`.
- `middlewares.ts` handles current-user initialization (session restore on load), route access
  checks (`meta.isAuth`/`meta.roles`/`meta.permission`/`meta.ownCompany`) and page title updates.

## License

Source-available for review; not licensed for reuse. This project began as a fork of
**beauty-vuejs-boilerplate** by Oleksandr Zmiievets, and the parts that remain from it stay under its
MIT License. See [`LICENSE`](LICENSE) for both terms.
