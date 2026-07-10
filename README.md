# Borrowly — Loan Marketplace

A portfolio-quality, production-inspired loan marketplace where users apply once and receive competing offers from multiple fictional lenders. Built to demonstrate real backend architecture patterns — not just CRUD.

> Not a banking app. Not a complete lending platform. A focused simulation of a multi-lender loan marketplace, covering the parts of backend engineering that matter most in interviews: auth, async processing, webhooks, transactions, and idempotency.

---

## Tech Stack

| Layer          | Choice                          |
|----------------|----------------------------------|
| Frontend       | React + TypeScript + Vite + Tailwind CSS (v4) |
| Backend        | Express + TypeScript            |
| Database       | PostgreSQL                      |
| ORM            | Prisma (driver-adapter, `@prisma/adapter-pg`) |
| Cache / Queue store | Redis (Memurai on Windows) |
| Job Queue      | BullMQ                          |
| Validation     | Zod                             |
| Auth           | JWT (access + rotating refresh tokens) |
| Testing        | Jest + Supertest                |

No Docker in local development — everything runs against locally installed Postgres and Redis.

---

## Product Flow

1. User registers and logs in.
2. User submits a loan application (`amountRequested`).
3. Application is enqueued as a background job — API responds immediately.
4. A worker simulates credit bureau processing (delay + approve/reject), then calls a **webhook** (simulating an external bureau's callback) to report the decision.
5. On approval, offers are generated from 4 fictional lenders: **Swift Finance**, **Apex Capital**, **Nova Lending**, **Horizon Credit**.
6. User accepts one offer — this atomically accepts that offer, rejects the others, updates the application, and creates a pending payment record, all in a single database transaction.
7. A simulated payment gateway calls a **payment webhook** with an idempotency key to confirm payment success/failure.
8. On success, the application is marked `COMPLETED`. Users can view their full loan history.

---

## Architecture Decisions & Why

These are the decisions worth being able to explain in an interview — they're the actual point of this project.

**PostgreSQL over a document store**
Loan applications, offers, and payments have strict relational integrity requirements (an offer must belong to a real application and a real lender) and need atomic multi-row transactions (accepting an offer touches 3 tables at once). A relational database with real transactions and foreign key constraints is the right tool — not a stylistic preference, but a requirement.

**UUID primary keys, not auto-increment integers**
Financial resource IDs are exposed directly in API URLs. Sequential integer IDs are enumerable/guessable (`/applications/4521` implies `/applications/4522` exists) — a real security concern in a financial product. UUIDs are non-guessable and expose no information about record volume or creation order.

**`Decimal` for all money fields, never `Float`**
Binary floating-point cannot exactly represent most base-10 decimals, and errors compound across repeated calculations. `Decimal` (Postgres `NUMERIC`) stores exact values with no rounding drift — non-negotiable for financial data.

**Postgres enums for status fields**
The database itself rejects invalid state values at the schema level, rather than relying on application code to never introduce a typo or bad value.

**Two-token auth (short-lived access + rotating refresh)**
JWTs are stateless and cannot be revoked early once issued. The access token is short-lived (15 min) to limit the blast radius of theft. The refresh token is stored server-side (Redis, keyed by a random session ID — never the raw token) so it *can* be revoked, and is rotated on every use: a stolen-and-reused refresh token is detectable and rejected, since the original session ID is deleted the moment it's used once.

**Access token in memory, refresh token in an `httpOnly` cookie**
The access token lives only in JS memory (never `localStorage`, which is readable by any injected script — an XSS risk). The refresh token is `httpOnly`, so client-side JS can never read it at all; the browser attaches it automatically only to `/auth/refresh` and `/auth/logout`.

**BullMQ for credit bureau processing**
Simulated credit checks are slow and shouldn't block the HTTP request/response cycle. The API enqueues a job and responds immediately; a separate worker process handles the slow work, can retry on failure, and scales independently of the API server.

**Webhooks with signature verification and idempotency**
Both the credit bureau and payment flows use webhooks (self-called in this project, since there's no real external service) to simulate how a real third-party integration reports results asynchronously. Every webhook:
- Verifies a shared-secret header before processing anything.
- Checks whether the resource has already moved past the expected state before acting — since real-world webhook senders (Stripe, etc.) guarantee *at-least-once* delivery, not exactly-once. Processing the same event twice must be a safe no-op.

**Prisma `$transaction` for offer acceptance**
Accepting an offer requires three writes (accept the chosen offer, reject the others, update the application status) plus creating the pending payment record — four operations that must all succeed together or not at all. Wrapped in a single `$transaction`, a failure at any point rolls back everything, preventing an inconsistent state (e.g. two offers marked accepted).

**Growing the architecture organically**
No `controllers/services/repositories` split was introduced until routes started needing it. Layers were added when they earned their place, not upfront — avoiding premature abstraction.

---

## Project Structure

```
loan-marketplace/
  apps/
    backend/
      src/
        config/         # env validation (Zod)
        controller/      # route handler logic
        middleware/       # auth guard, etc.
        queues/          # BullMQ queue definitions
        workers/         # BullMQ worker processes
        routes/          # Express routers
        utils/           # prisma client, redis client, token helpers
        generated/       # Prisma-generated client (gitignored)
      prisma/
        schema.prisma
        migrations/
    frontend/
      src/
        pages/           # Login, Register, Apply, Status, History
        lib/ or utils/   # axios client, auth context
  packages/
    shared/
  docs/
```

---

## Getting Started

### Prerequisites
- Node.js
- PostgreSQL running locally, with a dedicated database created
- Redis-compatible server running locally (Redis on Mac/Linux, Memurai on Windows)

### Backend Setup

```bash
cd apps/backend
npm install
```

Create `.env` with the following (all required, validated at startup via Zod):

```
PORT=3000
NODE_ENV=development
DATABASE_URL="postgresql://postgres:<password>@localhost:5432/loan_marketplace?schema=public"
REDIS_URL="redis://localhost:6379"
JWT_ACCESS_SECRET=<random 32+ char string>
JWT_REFRESH_SECRET=<random 32+ char string, different from above>
CREDIT_BUREAU_WEBHOOK_SECRET=<random string>
PAYMENT_WEBHOOK_SECRET=<random string>
APP_BASE_URL=http://localhost:3000
```

> Special characters in `DATABASE_URL` (e.g. `@` in a password) must be URL-encoded (`@` → `%40`).

Run migrations and generate the client:

```bash
npx prisma migrate dev
npx prisma generate
```

Run the API server and the worker **in separate terminals** — they are independent processes by design:

```bash
npx tsx watch src/server.ts
npx tsx watch src/worker.ts
```

### Frontend Setup

```bash
cd apps/frontend
npm install
npm run dev
```

Ensure the backend has CORS configured to allow the frontend's origin with credentials:
```ts
app.use(cors({ origin: "http://localhost:5173", credentials: true }));
```

---

## API Overview

| Method | Route | Auth | Description |
|--------|-------|------|-------------|
| POST | `/auth/register` | — | Create a new user |
| POST | `/auth/login` | — | Log in, returns access token + sets refresh cookie |
| POST | `/auth/refresh` | Refresh cookie | Rotates refresh token, returns new access token |
| POST | `/auth/logout` | Refresh cookie | Revokes the current session |
| POST | `/applications` | Access token | Submit a loan application |
| GET | `/applications` | Access token | List the current user's applications (history) |
| GET | `/applications/:id` | Access token | View a single application + its offers |
| POST | `/applications/:id/offers/:offerId/accept` | Access token | Accept an offer (transactional) |
| POST | `/payments/simulate` | Access token | Trigger the simulated payment gateway |
| POST | `/webhooks/credit-bureau` | Shared secret | Internal — reports credit decision |
| POST | `/webhooks/payment` | Shared secret | Internal — reports payment result |

---

## What This Project Demonstrates

- Relational schema design with proper normalization, constraints, and indexing decisions
- Two-token JWT authentication with rotation and server-side revocation
- Async job processing decoupled from the request/response cycle
- Webhook consumption with signature verification and idempotent event handling
- Database transactions for multi-table atomic operations
- A frontend that treats the backend as the single source of truth (no client-side state assumptions that break on reload)