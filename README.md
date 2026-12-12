# Digital Checkpoint System — MERN

A checkpoint pass system for tourist routes. Visitor groups register online and receive an **opaque pass code** (plus a QR of the same code). Checkpoint officers sign in, look up the code, **approve or reject entry**, **record exit**, and watch **live status counts**.

Stack: **MongoDB (Atlas) · Express 5 · React 19 (Vite + Tailwind v4) · Node.js**, tested with **Jest + Supertest + mongodb-memory-server**.

---

## Quick start

```bash
# 1. Install both apps
npm run install:all

# 2. Configure the API
cp server/.env.example server/.env      # then fill in MONGODB_URI and JWT_SECRET

# 3. Create the 2 routes and 1 officer (safe to run repeatedly)
npm run seed

# 4. Run (two terminals)
npm run dev:server      # http://localhost:4000
npm run dev:client      # http://localhost:5173

# 5. Tests (no Atlas needed — uses an in-memory MongoDB)
npm test
```

Officer login: the `SEED_OFFICER_USERNAME` / `SEED_OFFICER_PASSWORD` values in `server/.env`.

**Atlas checklist:** cluster created → database user created → your IP allowed under *Network Access* → connection string pasted into `MONGODB_URI` with a database name, e.g. `...mongodb.net/digital_checkpoint?retryWrites=true&w=majority`.

---

## Project structure

```
server/
  src/
    config/        env.js (validated config), db.js (connect/disconnect)
    models/        Route, User, Visit (embedded audit history)
    middleware/    auth.js (JWT), validate.js (zod), errorHandler.js
    services/      visitTransitionService.js  ← state machine + atomic updates
    controllers/   auth, route, visit
    routes/        auth, route, visit routers
    validators/    zod request schemas
    utils/         AppError, passCode generator, response serializers
    seed.js        idempotent seed
    app.js         Express app (exported for Supertest)
    server.js      connects to MongoDB, then listens
  tests/           Jest + Supertest integration tests
client/
  src/
    api/           client.js (fetch wrapper, JWT, errors), endpoints.js
    auth/          AuthContext (token storage, login/logout)
    components/    StatusBadge, PassCard, LookupBar, StatusCounts, VisitTable, VisitDetail, ...
    pages/         RegisterPage, PassViewPage, OfficerLogin, OfficerDashboard
```

---

## API

All errors share one shape:

```json
{ "error": { "code": "VALIDATION_ERROR", "message": "Request validation failed",
             "details": [{ "path": "groupSize", "message": "groupSize must be at least 1" }] } }
```

| Method & path | Auth | Body / query | Success | Errors |
|---|---|---|---|---|
| `POST /api/auth/login` | public | `{ username, password }` | `200 { token, user }` | 400, 401 |
| `GET /api/routes` | public | — | `200 { routes: [{ id, name, code }] }` | — |
| `POST /api/visits` | public | `{ routeId, leaderName, phone, vehicleNumber?, groupSize }` | `201 { pass }` (visitor-safe fields only) | 400 |
| `POST /api/visits/lookup` | officer | `{ passCode }` | `200 { visit }` | 400, 401, 404 |
| `GET /api/visits?status=` | officer | `status` ∈ pending/inside/exited/rejected (optional) | `200 { visits, counts }` | 400, 401 |
| `PATCH /api/visits/:id/status` | officer | `{ action: approve\|reject\|exit, note? }` | `200 { visit }` | 400, 401, 404, **409** |

Officer requests send `Authorization: Bearer <token>`.

---

## Key design decisions

### 1. Atomic state machine
```
pending --approve--> inside --exit--> exited
pending --reject---> rejected
```
The server owns the rules (`TRANSITIONS` in `visitTransitionService.js`). The client sends only the **action**; the server knows which status the visit must currently be in, and puts that in the update **filter**:

```js
Visit.findOneAndUpdate(
  { _id: id, status: expectedCurrentStatus },          // the guard
  { $set: { status: nextStatus }, $push: { history: auditEntry } }
)
```
MongoDB updates a single document atomically, so the check and the write cannot be separated. If two officers approve at the same instant, one matches and the other finds nothing → **409 Conflict**. Status and audit entry are always written together.

### 2. Opaque pass codes
`DCP-XXXX-XXXX` built with `crypto.randomInt` from a 31-character alphabet without look-alikes (no 0/O/1/I/L) — about 40 bits of randomness, unrelated to the database id, protected by a unique index (with retry on the near-impossible collision). Looked up via `POST` so codes don't end up in URLs or access logs.

### 3. Validation and errors
zod schemas with **strict objects** (unknown keys such as `status` are rejected), `groupSize` must be a real integer 1–50. One central error handler converts `AppError`, bad JSON, cast errors and duplicate keys into the same JSON shape; unknown errors return a generic 500 without leaking internals.

### 4. Authentication
Passwords hashed with bcrypt (`bcryptjs`, no native build). Login returns the same 401 for unknown user and wrong password and still runs a bcrypt compare for unknown users, so timing doesn't reveal valid usernames. JWT carries `sub`, `username`, `role`, expires in 8h.

### 5. Visitor vs officer data
Serializers decide exactly which fields leave the server: visitors never receive phone number, database id or audit history.

---

## What changed from the original prototype

| Original | Rebuild |
|---|---|
| MySQL password hard-coded in `server.js` | Secrets only in git-ignored `.env`, validated at startup |
| Officer login checked in browser JavaScript (`officer/1234`) | bcrypt + JWT verified on the server for every officer request |
| QR contained `TOURIST_ID:<sequential number>` (guessable) | Random opaque pass code, unique index |
| Errors returned as plain text with HTTP 200 | Proper status codes + consistent JSON error shape |
| No input validation | Strict zod schemas on every endpoint |
| Status in two loosely related columns (`entry_status`, `exit_status`) | Single `status` field + explicit state machine |
| No audit trail | Embedded `history` written atomically with each change |
| No tests | Jest + Supertest suite incl. concurrency test |

---

## Tests

`npm test` runs every file in `server/tests` against a fresh in-memory MongoDB per file:

- **auth** — login success / wrong password / unknown user / missing fields; 401 on all officer endpoints without or with a forged token
- **registration** — valid registration returns only safe fields; unique codes; 400 for groupSize `0`, `-2`, `2.5`, `"4"`, `51`; missing fields; unknown `status` key; unknown route; malformed JSON
- **officer** — unknown pass code → 404; case-insensitive lookup; list counts and `?status=` filter
- **transitions** — happy path with audit history; 409 for exit-before-entry, approve-after-reject, reject-when-inside, double exit; 404/400 cases; **two concurrent approvals via `Promise.all` → exactly one 200 and one 409**
- **seed** — idempotent; passwords stored as bcrypt hashes

The first run downloads a MongoDB binary (~100 MB) for mongodb-memory-server, so it needs internet once.

---

## Out of scope (by design)
Live maps, geolocation, SMS/email, camera QR scanning, admin panel. Natural next steps: rate limiting on login, `helmet` security headers, a public "check my pass status" endpoint, pagination on the officer list, and deployment config.
