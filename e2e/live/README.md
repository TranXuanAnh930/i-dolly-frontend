# Live e2e tests (real backend)

`e2e/live/` runs the frontend against a real `i-dolly-backend` instead of
mocks. They expect an **isolated** backend stack (own containers, ports
5434/6380/8001 and DB volume) so they never touch your dev database.

## Run

From a backend checkout of the branch you want to test (e.g. `develop`),
with its `.env` in place:

```sh
cp ../i-dolly-frontend/e2e/live/backend-compose.e2e.yaml compose.e2e.yaml
docker compose -p idolly-e2e --env-file .env -f docker-compose.yaml -f compose.e2e.yaml up -d --build
docker exec idolly-e2e-backend python scripts/seed.py
```

Then from the frontend:

```sh
make e2e-live
```

Stop the stack with `docker compose -p idolly-e2e down` (add `-v` to drop its DB).

### Without Docker (`LIVE_LOCAL=1`)

Against a backend started directly on this machine: Postgres and Redis running locally, the API
on port 8001 and a Celery worker with its embedded Beat (`--beat`: the analytics ETL runs on it),
both with `DEBUG=true`, `FRONTEND_BASE_URL=http://localhost:8080`
and `CORS_ORIGINS=http://localhost:8080`, the database migrated and seeded (`scripts/seed.py`),
and each process's output written to `<LIVE_LOG_DIR>/idolly-e2e-backend.log` and
`<LIVE_LOG_DIR>/idolly-e2e-worker.log` (the emails are read from there). Then:

```sh
LIVE_LOCAL=1 LIVE_LOG_DIR=/path/to/logs PGHOST=localhost PGUSER=… PGPASSWORD=… \
  POSTGRES_USER=… POSTGRES_DB=… npx playwright test -c playwright.live.config.js
```

SQL and Redis commands then run on this machine (`psql`, `redis-cli`) instead of in containers.

## How it works

- The override turns on `DEBUG` (emails are logged, not sent; the reset-link
  tests read them from the logs) and allows CORS from `http://localhost:8080`.
- The Playwright container joins the stack's network and forwards
  `localhost:8001` to the API (`LIVE_API_PROXY_TARGET`), because the refresh
  cookie is `Secure; SameSite=None`, which Chromium accepts over http only on
  `localhost`.
- Through the Docker socket the tests read logs, run SQL (e.g. turn an order
  back to unpaid) and clear Redis rate-limit counters between tests, since
  every request comes from one IP.
- Each test registers its own fan; shared seed products are reactivated in
  `finally` blocks.
- `rbac.live.spec.js` (the backend's authorization redesign) creates its own company per run: an
  admin invites its first owner, who accepts through the emailed link and logs in; the owner
  invites a viewer, who gets no buyer data (the API's 403 names `buyer.read`) and no edit buttons;
  the last owner can't step down; deactivating the company shows its staff the console-closed
  page. Its tests run in order.
- `analytics.live.spec.js` creates its own Nova event per run, with a direct-sale tier and a
  one-seat lottery tier: a fan buys a ticket, two fans enter the lottery, the entry window is closed
  in the database and the owner draws, the winner pays; it then waits for the worker's ETL (up to
  2.5 minutes) and checks the numbers in `GET /analytics/concerts/{id}` and on the analytics page
  (owner from the events table, admin), and that another company's owner gets `other_company`.
- `ticket-purchase.live.spec.js` creates its own Nova event the same way and goes through the pages a
  fan pays on, in the browser: a direct purchase, a declined one, and a lottery entry that is made,
  drawn and paid.

## Known gaps

- The PayPal sandbox test skips unless `PAYPAL_CLIENT_ID`/`SECRET` are valid
  sandbox credentials. A successful or failed *capture* needs a person to
  approve on PayPal, so it isn't covered here (the mocked suite covers the UI).
