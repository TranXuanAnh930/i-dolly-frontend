# Changelog

English | [日本語](CHANGELOG_JP.md)

The frontend's version is `version` in `package.json`; releases follow the backend's numbers
(`i-dolly-backend/CHANGELOG.md`). Work lands on `develop`, and a release is one commit on `main`
named `release X.Y.Z`. Releases before 1.5.0 are not listed here; see the `release` commits on
`main`.

**To cut a release:** move the items under *Unreleased* into a new section, set `version` in
`package.json` (and the two root entries in `package-lock.json`), then merge to `main` with the
`release X.Y.Z` commit.

## Unreleased

## 1.8.0 — 2027-01-02

**Upgrading:** deploy backend 1.8.0 first. No setting is added or changed.

### PayPal payments

- **Changed — the page after PayPal** (`PaypalReturnPage.vue`) asks for the payment's status up to three
  more times while it is `pending`, so an answer that arrives seconds later is shown. Then it says the
  payment is being processed.
- **Fixed — the cancel page said "Payment cancelled" for a payment already being taken.** It now says the
  payment is being processed and not to pay again.
- **Added** messages for the backend's new error codes, `payment_in_progress` and `payment_not_approved`.

## 1.7.1 — 2027-01-01

**Upgrading:** deploy backend 1.7.1 first. No setting is added or changed.

### Past events

- **Changed — upcoming events come first.** The events page and the group page list upcoming events
  soonest first, then past ones in their own section, latest first. Before, an old event stayed at the
  top of the list.
- **Fixed — an event that had started could still look on sale** (`utils/concertDate.ts`). It now shows
  as completed from its start time, when the backend stops selling (backend 1.7.1).
- **Added** a message for the backend's new error code, `concert_closed`.

## 1.7.0 — 2026-12-23

**Upgrading:** needs backend 1.7.0 (the order page reads the new `line_total`). Deploy the backend
first. No setting is added or changed.

### Tickets, lottery wins and the cart

- **Fixed — buying a direct-sale ticket with PayPal** showed "declined" and never opened PayPal: the page
  waited for the ticket status `pending`, but an unpaid ticket is `pending_payment`. History now lists
  such a ticket as awaiting PayPal payment.
- **Fixed — History showed an expired ticket as "Ticket confirmed".** It now says the payment deadline
  passed.
- **Fixed — a lottery win that expired or was cancelled still asked for payment.** The entry stays "won",
  so the result page kept its pay link and History said "pay now", also for a win already paid. Both now
  follow the win's ticket (`utils/lotteryWin.ts`).
- **Fixed — removing a guest's cart item right after signing in**, before the server cart had loaded,
  sent a delete for a row that doesn't exist. It now loads the server's cart.
- **Fixed — a failed address load in account settings** showed a raw JavaScript error instead of the
  translated message.

### Whole-yen prices

- **Changed — prices are whole yen** (backend `plans/integer-yen.md`). The product form takes whole yen
  (`step="1"`, was `0.01`), and `withTax` is integer arithmetic, giving the same yen as before for
  every price and the same as the backend's.
- **Fixed — an order's lines didn't add up to its total.** The order page showed each line as
  `price × qty` (the taxed unit price), while checkout taxes each line, so 2 × ¥15 read ¥34 against a
  ¥33 total. It now shows the line's `line_total` from the API (backend `bugs.md` #44).

### TypeScript

- **Added — TypeScript, phase 1** (`docs/plans/typescript.md`). API types are generated from the
  backend's OpenAPI schema (`npm run gen:api` → `src/types/api.gen.ts`); the service plumbing, the
  order, cart, payment, products and analytics services, and the helpers in `utils/` are now strict
  TypeScript. Those services call routes through the schema, so a renamed route or a changed response
  model fails `npm run typecheck` (`vue-tsc`, in CI).
- **Added — TypeScript, phase 2: orders end to end.** The orders, cart and catalog stores and the order
  details, checkout and console orders pages are strict TypeScript, so renaming an API field they show
  (such as `line_total`) fails the type check.
- **Added — TypeScript, phase 3: types that stay current.** `npm run gen:api` reads the `openapi.json`
  the backend now commits, and CI warns when the types differ from the backend's branch. Request
  fields with a default can be left out.
- **Added — TypeScript, phase 4, first part: everything outside the components.** All services, stores,
  router files, mixins, plugins, i18n and helpers are strict TypeScript, and every service call is
  checked against the backend's schema. Removed because nothing uses them any more: `BaseService`'s
  generic `create`/`update`/`remove`/`getAllPublic`/`getByIdPublic`/`getStaffPage`, `core/assert` and
  the `util` dependency. No behaviour change intended.
- **Added — TypeScript, phase 4, second part: the money pages.** Cart, product detail, history, ticket
  purchase and details, lottery entry, result and payment, PayPal, and the console's sales and
  analytics pages are strict TypeScript. 74 of 93 `.vue` files are still JavaScript.

### License

- **License notice restored.** `LICENSE` again carries the MIT notice of beauty-vuejs-boilerplate
  (Oleksandr Zmiievets), which this project was forked from and which was removed during the I-Dolly
  rebrand; the I-Dolly code is source-available for review, not licensed for reuse.

## 1.6.0 — 2026-12-22

**Upgrading:** needs backend 1.6.0 (it reads `company` and `permissions` from `/profile/me`, and
uses the invitation, team, admin-user, audit and analytics endpoints). Deploy the backend first.
Old `/manager/*` and `/admin/*` bookmarks redirect to `/console/*`. After the backend deploy, an
admin names each company's owner (**Console › Users**, Make Owner) so owners get the Team page.

### Console, permissions and teams

- **Another company's record says so (backend `other_company`).** A 403 with code `other_company`
  shows "This belongs to another company (or to the platform), so you can't open or change it."
  instead of "You need the … permission", and doesn't make the console re-read the account.
- **One console for managers and admins (F5).** The manager and admin consoles are merged into
  one at `/console/*` (`pages/console/`); the eight pages that existed twice (idols, groups,
  events, products and their forms) are now one each. The header's console menu shows each link
  for the permission its page needs, so an admin gets the company pages and Companies, Users and
  the Audit log together, and an owner gets Team. A manager works on their own company; an admin
  picks a company once (**Company** picker), kept for the tab's session across pages and reloads
  and cleared on logout. Idols, groups and events wait for a pick; products and orders list every
  company until one is picked. New in the product form: an admin can create a **platform
  product** (no company, no release details). The events table keeps the old admin table's
  **Cancel event** (for anyone with `event.manage`); the lottery draw is run from the event's form,
  where it waits until every open entry window has closed. The old `/manager/*` and `/admin/*`
  URLs redirect to the same page under `/console/`. Tests: `e2e/console.spec.js` (14 cases: the
  redirects, the menu per account, the picker across pages, creating in the picked company, the
  platform product, cancelling an event), unit tests for the console store and company context and for the guard's
  own-company rule; every existing spec now uses the `/console/` URLs.
- **Live end-to-end tests for the authorization redesign (F4).** `e2e/live/rbac.live.spec.js`
  against a real backend: an admin invites a company's first owner, who accepts through the
  emailed link and logs in to the console; the owner invites a viewer, who reads the console but
  gets no buyer data and no edit buttons; the last owner can't step down; deactivating the company
  shows its staff why the console is closed, reactivating lets them back. The live suite can also
  run against a backend started without Docker (`LIVE_LOCAL=1`, `e2e/live/README.md`).
- **Admin users, company deactivation and the audit log (backend RBAC redesign, F3).** New
  **Admin › Users** (`/admin/users`): search by name or email, filter by account type and company,
  and per account Deactivate/Reactivate, Make Owner/Editor/Viewer (a manager's company role: how an
  existing company gets its owner), Make admin / Make fan; nothing is offered on the admin's own
  row. **Admin › Companies** shows each company's state with Deactivate/Reactivate, and an
  **Invitations** page per company (`/admin/companies/:id/invitations`) to invite its first owner.
  **Audit logs:** Team › Activity for owners (`/manager/activity`) and Admin › Audit log
  (`/admin/audit`, with a company column and filter): who, what (translated), and each change as
  "field: before → after", "System" / "Deleted account" for no actor; kept 90 days.
- **Removed:** the admin "Create manager account" page (`/admin/companies/:id/managers/new`,
  backend `POST /profile/create-manager`, deprecated there). Managers join by invitation.
- **Team management and invitations (backend RBAC redesign, F2).** Owners get a **Team** page
  (`/manager/team`): members with a role dropdown and Remove (asks first; the member stays listed as
  removed), pending invitations with an Expired badge, Resend and Revoke, and an Invite form (email
  and role). Refusals show their message (`last_owner`, `invitation_pending`, …). An owner who
  steps down is sent back to the console. New public page `/invite/accept?token=…`, the link in the
  invitation email: shows the company and role, creates the account, then opens login with the
  email filled in; an invalid or used link, or an email that already has an account, says so
  instead. Tests: 11 Playwright cases, and a unit test that compiles every en/ja message (an
  unescaped `@` blanked the team page until it was written as `{'@'}`).
- **Permissions instead of role strings (backend RBAC redesign, F0–F1).** The app reads `company` and
  `permissions` from `/profile/me` and shows staff pages, menu entries and actions from them: a
  viewer gets no Orders or Lottery results, no Add/Edit/Deactivate, no Ship and no draw button, and
  a typed URL to such a page lands on the events console. A manager whose company is deactivated
  (or who has none) sees a page saying so instead of an empty console. A 403 naming a missing
  permission says "You need the “…” permission to do that." New error messages (en/ja) for
  `no_company`, `company_inactive`, `company_not_empty`, `last_owner`, `invitation_pending`,
  `invitation_invalid`, `email_in_use`, `cannot_change_self` and `not_company_staff`. Works with a
  backend that doesn't send `permissions` yet (derived from the role). Tests: permissions per
  role, the route guard and the 403 message (unit), a viewer, an editor and a deactivated company
  (Playwright).

### Analytics

- **Event analytics page.** `/console/events/:id/analytics` (anyone with `console.read`, linked as
  **Analytics** from each row of the events table) shows one event's numbers from the backend's
  analytics pipeline (`GET /analytics/concerts/{id}`): tickets sold, revenue, lottery entries, win
  rate and the winners' payment rate; tickets or revenue per Japan day, stacked by direct sale and
  lottery, with a tooltip per day and a table view; and the lottery funnel (entries → wins →
  paid). Charts are plain SVG, no new dependency. The page notes that numbers trail purchases by
  about a minute and leave out sales from before analytics was switched on. Tests:
  `e2e/event-analytics.spec.js` (8), `e2e/live/analytics.live.spec.js` (3, a real purchase and
  draw through the backend's ETL to the page) and unit tests for the data shaping
  (`utils/analytics.js`).

### Reliability

- **Busy server message (backend #38).** A 503 `server_busy` (the backend queued the request during
  a traffic spike and nothing was done), or a bare 503 from the platform, shows "The site is very
  busy right now. Please try again in a moment." instead of the generic error. Purchases are not
  retried automatically.

### CI and tests

- **CI:** `.github/workflows/test.yml` runs lint, unit tests, the build and the mocked Playwright
  suite on every push and pull request to `main` and `develop`.
- **Tests:** unit tests for the cart, orders, tickets and lottery-entry stores (fan-only fetching,
  caching, shared requests, per-line tax, guest storage), the tax amount matching the backend's
  rounding, stock and label helpers, date formats in both locales, and en/ja translation keys
  being identical (105 unit tests, up from 49).

## 1.5.0 — 2026-12-07

**Upgrading:** needs backend 1.5.0. Deploy the backend first. Backend bug numbers below refer to
`i-dolly-backend/docs/bugs.md`.

### Accounts

- **Changing the password keeps you signed in (#18).** The request is sent with credentials and
  the page stores the new access token and refresh cookie the backend returns; other devices are
  signed out.
- **Reset links and limits (#19, #7, #35).** A used or outdated reset link shows a clear message;
  the per-email login lockout (`too_many_login_attempts`, with a reset-password link) and the
  reset-request limit (`too_many_reset_requests`) have their own messages.

### Store and orders

- **Deactivated products (#2).** The manager and admin products pages show a status column and
  Deactivate/Reactivate instead of Delete; the edit form notes an inactive product; Add to cart on
  a product that was deactivated meanwhile shows "not found"; checkout handles
  `product_unavailable` by refetching the cart.
- **Order item names (#34).** Order details show each item's name from the order itself, so a
  deactivated product no longer appears as "Unknown product".
- **Unpaid orders (#26).** The manager orders page labels an unpaid order "Awaiting payment",
  hides Ship on it, and explains `order_not_paid`.
- **Real page totals (#23).** The manager orders and sales pages use the real total `count`, so
  "Next" is disabled exactly on the last page.

### Tickets and PayPal

- **Backing out on PayPal (#12, #27).** The PayPal cancel page cancels the checkout, so the fan
  isn't locked out of buying again, and History is refreshed.
- **Failed, pending and unknown captures (#31, #33, #32, #8).** A failed capture explains that
  nothing was charged and refreshes History; a capture PayPal hasn't settled yet shows "being
  processed" and asks the fan not to pay again; a lost connection during capture no longer claims
  nothing was charged.
- **PayPal unavailable at checkout (#36).** A `502 payment_gateway_unavailable` gets its own
  message; the cart is unchanged.
- **Lottery entry blocks direct sale.** With a pending or won lottery entry for a concert, its
  direct-sale tiers are blocked at selection with a link to the entry, instead of failing at the
  last step; the entries are refetched so a lost draw doesn't keep blocking.

### Tests

- Playwright suites: mocked end-to-end tests for every item above (`e2e/`, 49 tests) and live
  tests against a real backend (`e2e/live/`).
