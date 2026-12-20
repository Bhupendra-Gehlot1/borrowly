# Borrowly — loan marketplace

A loan marketplace simulation: a user applies once and receives competing offers from four fictional
lenders. It is a focused project about the backend patterns that matter in real fintech systems — auth,
async jobs, webhooks, idempotency and transactions — not a complete lending platform.

> Not a banking app. Credit decisions, offers and payments are all simulated.

**Stack:** React 19 + TypeScript + Vite + Tailwind v4 · Express 5 + TypeScript · PostgreSQL + Prisma 7
(`@prisma/adapter-pg`) · Redis · BullMQ · Zod · JWT · bcrypt.

---

## Product flow

```mermaid
stateDiagram-v2
  [*] --> PENDING: POST /applications
  PENDING --> UNDER_REVIEW: worker picks up the job
  UNDER_REVIEW --> REJECTED: bureau webhook (10%)
  UNDER_REVIEW --> OFFER_READY: bureau webhook (90%), 4 offers created
  OFFER_READY --> OFFER_ACCEPTED: user accepts one offer (transaction)
  OFFER_ACCEPTED --> COMPLETED: payment webhook SUCCESS
```

1. The user registers and logs in (email + password).
2. The user submits a loan application (`amountRequested`). The API stores it and enqueues a job, then
   responds immediately.
3. A separate **worker** marks it `UNDER_REVIEW`, waits 5 seconds (simulated bureau), picks approve/reject
   at random (90% approve) and reports the result by calling the API's own **credit-bureau webhook**.
4. On approval the webhook creates one offer per lender (**Swift Finance, Apex Capital, Nova Lending,
   Horizon Credit**) with a random 5–15% rate, and moves the application to `OFFER_READY`.
5. The user accepts one offer. In **one database transaction** that offer is accepted, the others are
   rejected, the application becomes `OFFER_ACCEPTED`, and a `PENDING` payment with an idempotency key is
   created.
6. The user triggers the simulated payment gateway, which calls the **payment webhook** (95% success).
   On `SUCCESS` the application becomes `COMPLETED`.
7. The history page lists all of the user's applications with their offers and payments.

The status page polls the API every 2 seconds; the backend is the single source of truth, so a reload
never loses state.

---

## Architecture decisions

**PostgreSQL, not a document store.** Applications, offers and payments have strict relational integrity
and need atomic multi-row writes (accepting an offer touches three tables). Foreign keys and real
transactions are a requirement here, not a preference.

**UUID primary keys.** Resource IDs appear in URLs (`/applications/:id`). Sequential integers are
enumerable; UUIDs leak neither guessability nor record volume.

**`Decimal`, never `Float`, for money.** Binary floating point cannot represent most base-10 fractions
exactly, and errors compound. Prisma `Decimal` maps to Postgres `NUMERIC`.

**Postgres enums for statuses.** The database rejects invalid states at the schema level.

**Two-token auth.** A 15-minute access token (JWT, `Authorization: Bearer`) and a 7-day refresh token
(JWT carrying a random `sessionId`). The session ID is stored in Redis (`refresh:<sessionId>`), so a
refresh token can be revoked server-side and is **rotated on every use**: the old session is deleted the
moment it is used, so replaying it is rejected.

**Access token in memory, refresh token in an `httpOnly` cookie.** The access token is never written to
`localStorage` (readable by any injected script). The refresh token cookie is `httpOnly`, `sameSite=strict`
and `secure` in production, so client-side JS can never read it.

**BullMQ for slow work.** The simulated bureau check must not block a request. The API enqueues a job; a
separate worker process runs it and can be restarted or scaled independently.

**Webhooks with a shared secret and state checks.** Both the bureau and the payment flow report results by
webhook (self-called, since there is no real third party). Each webhook:

- rejects requests without the correct `x-webhook-secret` header, and
- checks the resource is still in the expected state (`UNDER_REVIEW` for the bureau, `PENDING` for the
  payment, which is looked up by its `idempotencyKey`) before acting, so a re-delivered event is a no-op.
  Real senders such as Stripe guarantee at-least-once delivery, not exactly-once.

**Prisma `$transaction` for offer acceptance.** Four writes succeed or fail together, so two offers can
never end up `ACCEPTED`.

**Layers added when they earned their place.** Routes → controllers → utilities; no repository layer yet.

---

## Project structure

```
apps/
  backend/
    prisma/                 schema.prisma + migrations
    src/
      config/               env validation (Zod)
      constants/            user-facing messages, token TTLs, lender names
      controller/           auth, application, accept-offer, payment
      middleware/           requireAuth, logger, not-found
      queues/               BullMQ queue (credit-bureau-processing)
      workers/              BullMQ worker; worker.ts is its entry point
      routes/               health, auth, applications, payments, webhooks
      utils/                prisma client, redis client, token helpers
      webhooks/             credit-bureau and payment webhook handlers
      app.ts, server.ts     Express app and API entry point
  frontend/
    src/
      pages/                Login, Register, Apply, ApplicationStatus, History
      utils/                axios client (token refresh), auth context
      config/env.ts         reads VITE_API_GATEWAY_HOST
```

---

## Getting started

### Prerequisites

- Node.js 20.19+ or 22.12+ (required by Vite 8)
- PostgreSQL running locally, with an empty database
- A Redis-compatible server (Redis on macOS/Linux, Memurai on Windows)

Everything runs against local Postgres and Redis; no Docker is needed.

### Backend

```bash
cd apps/backend
npm install
```

Create `apps/backend/.env`. All values are validated at startup with Zod:

```env
PORT=3000
NODE_ENV=development
DATABASE_URL="postgresql://postgres:<password>@localhost:5432/loan_marketplace?schema=public"
REDIS_URL="redis://localhost:6379"
JWT_ACCESS_SECRET=<random 32+ characters>
JWT_REFRESH_SECRET=<random 32+ characters, different from the access secret>
CREDIT_BUREAU_WEBHOOK_SECRET=<random string>
PAYMENT_WEBHOOK_SECRET=<random string>
APP_BASE_URL=http://localhost:3000
```

- URL-encode special characters in `DATABASE_URL` (`@` becomes `%40`).
- Always set `REDIS_URL` explicitly.
- `APP_BASE_URL` must be the API's own URL: the worker and the payment simulator call the webhooks there.

Run migrations and generate the Prisma client (`prisma.config.ts` loads the same env validation, so the
`.env` above must be complete):

```bash
npx prisma migrate dev
npx prisma generate
```

Run the API and the worker **in separate terminals**. They are independent processes by design:

```bash
npm run dev       # API on http://localhost:3000
npm run worker    # BullMQ worker
```

### Frontend

```bash
cd apps/frontend
npm install
echo "VITE_API_GATEWAY_HOST=http://localhost:3000" > .env.local
npm run dev       # http://localhost:5173
```

The API allows the origin `http://localhost:5173` with credentials (set in `src/app.ts`).

### Try it

1. Open http://localhost:5173/register and create an account, then log in.
2. Apply for a loan. The status page moves `PENDING` → `UNDER_REVIEW` → `OFFER_READY` (about 5 seconds).
3. Accept an offer, then run the simulated payment. The application ends as `COMPLETED`.

---

## API

| Method | Route                                        | Auth            | Description                                       |
| ------ | -------------------------------------------- | --------------- | ------------------------------------------------- |
| GET    | `/`                                          | —               | Health check                                      |
| POST   | `/auth/register`                             | —               | Create a user (`email`, `password` 8+ chars)      |
| POST   | `/auth/login`                                | —               | Returns an access token and sets the refresh cookie |
| POST   | `/auth/refresh`                              | Refresh cookie  | Rotates the refresh token, returns a new access token |
| POST   | `/auth/logout`                               | Refresh cookie  | Revokes the session, clears the cookie            |
| POST   | `/applications`                              | Access token    | Submit an application (`amountRequested`)         |
| GET    | `/applications`                              | Access token    | The user's applications, newest first             |
| GET    | `/applications/:id`                          | Access token    | One application with its offers and payments      |
| POST   | `/applications/:id/offers/:offerId/accept`   | Access token    | Accept an offer (transactional)                   |
| POST   | `/payments/simulate`                         | **None**        | Simulated gateway: sends `{ idempotencyKey }` to the payment webhook |
| POST   | `/webhooks/credit-bureau`                    | Shared secret   | Internal: reports the credit decision             |
| POST   | `/webhooks/payment`                          | Shared secret   | Internal: reports the payment result              |

---

## Known limitations

These are deliberate scope limits or open items, listed so the README stays honest:

- **No automated tests yet.**
- **`/payments/simulate` has no auth.** In a real system the gateway would be external; here, anyone who
  knows a payment's idempotency key can trigger it.
- **Webhooks use a shared-secret header, not an HMAC signature**, and the state check is read-then-write
  rather than atomic.
- **A failed payment is terminal.** The payment becomes `FAILED` but cannot be retried, and the
  application stays `OFFER_ACCEPTED`.
- **The refresh cookie has no `path`**, so the browser sends it to every API route, not only `/auth/*`.
- **Refresh rotation rejects a replayed token but does not detect reuse** or revoke the whole session
  family.
- **Not deployable as-is:** the CORS origin is hard-coded to `http://localhost:5173`, the cookie is
  `sameSite=strict` (a frontend and API on different sites would not receive it), and the backend has no
  `build`/`start` scripts.
- **Lenders are created on first approval** (upsert in the webhook); there is no seed script.

---

## What this demonstrates

- Relational schema design with enums, `Decimal` money and non-guessable IDs
- Two-token JWT authentication with rotation and server-side revocation
- Async job processing decoupled from the request cycle
- Webhook consumption with secret verification and replay-safe handlers
- Multi-table atomic operations with database transactions
- A frontend that treats the backend as the source of truth
