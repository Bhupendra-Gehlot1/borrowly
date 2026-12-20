# Borrowly — frontend

React 19 + TypeScript + Vite + Tailwind CSS v4 client for the Borrowly loan marketplace.
Project overview, architecture and API: see the [root README](../../README.md).

## Pages

| Route                 | Auth | Purpose                                                  |
| --------------------- | ---- | -------------------------------------------------------- |
| `/login`, `/register` | —    | Create an account or sign in                             |
| `/apply`              | yes  | Submit a loan application                                |
| `/applications/:id`   | yes  | Live status (polls every 2 s), offers, accept, pay       |
| `/history`            | yes  | All of the user's applications                           |

Unknown routes redirect to `/apply`; unauthenticated visits to protected routes redirect to `/login`.

## Run

Requires Node 20.19+ or 22.12+ and the backend running (see the root README).

```bash
npm install
echo "VITE_API_GATEWAY_HOST=http://localhost:3000" > .env.local
npm run dev        # http://localhost:5173
```

| Script            | Does                              |
| ----------------- | --------------------------------- |
| `npm run dev`     | Vite dev server                   |
| `npm run build`   | `tsc -b`, then production build   |
| `npm run lint`    | ESLint                            |
| `npm run preview` | Serve the production build        |

`VITE_API_GATEWAY_HOST` is the backend's base URL, inlined at build time.

## Auth in the browser

The access token lives only in memory (`src/utils/api.ts`), never in `localStorage`. On load, the app
silently calls `POST /auth/refresh` (the `httpOnly` refresh cookie is sent automatically) to restore the
session. A `401` triggers one refresh-and-retry before sending the user to `/login`.
