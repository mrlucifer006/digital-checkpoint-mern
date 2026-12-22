# Digital Checkpoint System — MERN

[![Tests](https://github.com/mrlucifer006/digital-checkpoint-mern/actions/workflows/test.yml/badge.svg)](https://github.com/mrlucifer006/digital-checkpoint-mern/actions/workflows/test.yml)
![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)
![Express](https://img.shields.io/badge/Express-5-000000?logo=express)
![MongoDB](https://img.shields.io/badge/MongoDB-Mongoose%209-47A248?logo=mongodb&logoColor=white)
![Node.js](https://img.shields.io/badge/Node.js-22.12%2B-5FA04E?logo=nodedotjs&logoColor=white)

A web app for **forest and hill-route checkpoints**. Tourist groups register online before they travel and get an **opaque pass code** (with a QR of the same code). At the checkpoint, an officer looks up the code, **approves or rejects entry**, later **records exit**, and sees **live counts** of how many groups are pending, inside, exited or rejected.

Paper registers make it hard for officers to tell which groups are still inside a protected area. Each group receives a random pass code. When an officer approves entry, rejects a group or records exit, MongoDB saves the new status and the history entry together.

![Officer dashboard](docs/screenshots/04-dashboard.png)

---

## Features

**Visitors (no login)**
- Choose a route and register a group: leader name, phone, group size (1–50), optional vehicle number
- Receive a random pass code such as `DCP-7KQ4-M9XH`, plus a QR code and a copy button
- Instant form validation, with the same rules enforced again on the server

**Checkpoint officers (JWT login)**
- Look up a pass by code (case-insensitive; spaces around a pasted code are ignored)
- **Approve** or **reject** entry for pending groups, and **record exit** for groups inside, each with an optional note
- Only the actions valid for the current status are shown
- Live status counts (pending / inside / exited / rejected) that double as list filters and refresh every 10 s
- Full audit history per visit: who did what, when, and from which status to which
- If another officer changed the visit first, the server returns **409** and the screen reloads to show the real status

**Platform**
- Atomic state machine `pending → inside → exited` and `pending → rejected`, safe under concurrent requests
- Strict request validation and one consistent JSON error format
- Login rate limiting: 5 attempts per 15 minutes per IP
- Idempotent seed script: 2 routes + 1 officer
- Automated API and browser tests, including concurrent approvals and dashboard filter changes

---

## Technologies used

| Layer | Technology |
|---|---|
| Database | **MongoDB Atlas**, **Mongoose 9** (schemas, indexes, embedded audit history) |
| Backend | **Node.js**, **Express 5**, **zod** (validation), **jsonwebtoken** (JWT), **bcryptjs** (password hashing), **express-rate-limit**, cors, dotenv |
| Frontend | **React 19**, **Vite 8**, **React Router 7**, **Tailwind CSS 4**, qrcode.react |
| Testing | **Jest 30**, **Supertest**, **mongodb-memory-server** (isolated in-memory MongoDB) |
| AI tooling | **Code0** VS Code extension (see [AI development experience](#ai-development-experience--code0)) |

---

## Screenshots

| | |
|---|---|
| **1. Group registration** ![Register](docs/screenshots/01-register.png) | **2. Pass with QR code** ![Pass](docs/screenshots/02-pass.png) |
| **3. Form validation** ![Validation](docs/screenshots/06-validation.png) | **4. Officer login** ![Login](docs/screenshots/03-officer-login.png) |
| **5. Dashboard: lookup, actions, history, live counts** ![Dashboard](docs/screenshots/04-dashboard.png) | **6. 409 conflict: another officer approved first** ![Conflict](docs/screenshots/05-conflict-409.png) |
| **7. Login rate limit (429)** ![Rate limit](docs/screenshots/07-rate-limit-429.png) | |

---

## User workflows

1. **Visitor:** Register page → pick route, fill details → **Get my pass** → pass page shows the code and QR.
2. **Officer:** Officer → sign in → type or paste the visitor's code → check details → **Approve entry** or **Reject**.
3. **Exit:** when the group leaves, the officer looks up the code again → **Record exit**.
4. **Monitoring:** the count tiles update automatically; clicking a tile filters the list.

---

## Architecture

```
React (Vite, :5173) ──/api proxy──► Express 5 API (:4000) ──Mongoose──► MongoDB Atlas
  pages → api/endpoints.js           routes → middleware (auth, validate)
        → api/client.js (JWT)               → controllers → services → models
                                            → central errorHandler
```

```
server/
  src/
    config/        env.js (validated config), db.js (connect/disconnect)
    models/        Route, User, Visit (embedded audit history)
    middleware/    auth.js (JWT), validate.js (zod), rateLimit.js, errorHandler.js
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
    auth/          AuthContext (token storage, login/logout), useAuth hook
    constants/     status labels shared by badges and count tiles
    components/    StatusBadge, PassCard, LookupBar, StatusCounts, VisitTable, VisitDetail, ...
    pages/         RegisterPage, PassViewPage, OfficerLogin, OfficerDashboard
docs/screenshots/  images used in this README
```

### Data model
- **routes**: `name`, `code` (unique), `isActive`
- **users**: `username` (unique), `passwordHash` (bcrypt), `role: 'officer'`
- **visits**: `routeId`, `leaderName`, `phone`, `vehicleNumber`, `groupSize`, `passCode` (unique index), `status`, `history[] { action, fromStatus, toStatus, actor, timestamp, note }`, timestamps; compound index `{ status, createdAt }`

### API

All errors share one format:

```json
{ "error": { "code": "VALIDATION_ERROR", "message": "Request validation failed",
             "details": [{ "path": "groupSize", "message": "groupSize must be at least 1" }] } }
```

| Method & path | Auth | Body / query | Success | Errors |
|---|---|---|---|---|
| `POST /api/auth/login` | public | `{ username, password }` | `200 { token, user }` | 400, 401, 429 |
| `GET /api/routes` | public | — | `200 { routes: [{ id, name, code }] }` | — |
| `POST /api/visits` | public | `{ routeId, leaderName, phone, vehicleNumber?, groupSize }` | `201 { pass }` (visitor-safe fields only) | 400 |
| `POST /api/visits/lookup` | officer | `{ passCode }` | `200 { visit }` | 400, 401, 403, 404 |
| `GET /api/visits?status=` | officer | `status` ∈ pending/inside/exited/rejected (optional) | `200 { visits, counts }` | 400, 401, 403 |
| `PATCH /api/visits/:id/status` | officer | `{ action: approve\|reject\|exit, note? }` | `200 { visit }` | 400, 401, 403, 404, **409** |

Officer requests send `Authorization: Bearer <token>`.

### Key design decisions

**1. Atomic state machine.** The server owns the rules (`TRANSITIONS` in `visitTransitionService.js`). The client sends only an **action**; the server puts the status the visit must currently have into the update **filter**:

```js
Visit.findOneAndUpdate(
  { _id: id, status: expectedCurrentStatus },          // the guard
  { $set: { status: nextStatus }, $push: { history: auditEntry } }
)
```
MongoDB updates a single document atomically, so the check and the write can't be separated. Of two simultaneous approvals, one matches and the other finds nothing, which becomes **409 Conflict**. The status and its audit entry are always written together.

**2. Opaque pass codes.** `DCP-XXXX-XXXX` comes from `crypto.randomInt` over a 31-character alphabet without look-alikes (no 0/O/1/I/L): about 40 bits of randomness, unrelated to the database id. A unique index protects it, with a retry on the near-impossible collision. Codes are looked up via `POST` so they don't end up in URLs or logs.

**3. Validation and errors.** zod schemas use **strict objects**, so unknown keys such as `status` are rejected, and `groupSize` must be a real integer from 1 to 50. One central error handler turns `AppError`s, bad JSON, cast errors and duplicate keys into the same JSON format; unknown errors return a generic 500 without leaking internals.

**4. Authentication.** bcrypt password hashes. Login gives the same 401 for an unknown user and a wrong password, and still runs a bcrypt compare for unknown users, so timing doesn't reveal valid usernames. JWTs expire after 8 h. The login endpoint is rate-limited.

**5. Visitor vs officer data.** Serializers decide exactly which fields leave the server: visitors never receive the phone number, the database id or the audit history.

---

## Setup and installation

Use Node.js 22.12 or newer and npm. For the running app, use MongoDB Atlas or a local MongoDB server. The automated tests start their own disposable database.

```bash
git clone https://github.com/mrlucifer006/digital-checkpoint-mern.git
cd digital-checkpoint-mern
npm run install:all                       # installs server/ and client/
cp server/.env.example server/.env        # then edit server/.env
```

Fill in `server/.env`:

| Variable | Value |
|---|---|
| `MONGODB_URI` | Atlas connection string **with a database name**, e.g. `mongodb+srv://user:pass@cluster.mongodb.net/digital_checkpoint?retryWrites=true&w=majority` |
| `JWT_SECRET` | a long random string: `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"` |
| `SEED_OFFICER_USERNAME` / `SEED_OFFICER_PASSWORD` | Choose the officer username and set a private password before seeding. A second seed preserves the existing account's password. |
| `PORT`, `CLIENT_ORIGIN`, `JWT_EXPIRES_IN` | defaults: `4000`, `http://localhost:5173`, `8h` |

**Atlas checklist:** database user created → your IP allowed under *Network Access* → connection string pasted into `MONGODB_URI`.

For a local MongoDB server, set `MONGODB_URI=mongodb://127.0.0.1:27017/digital_checkpoint`.

## Running the application

```bash
npm run seed            # creates 2 routes + 1 officer; safe to run again
npm run dev:server      # API on http://localhost:4000   (terminal 1)
npm run dev:client      # app on http://localhost:5173   (terminal 2)
```

Open http://localhost:5173 to register a group, then go to **Officer** and sign in with the seeded credentials.

Production build of the client: `npm run build:client` (output in `client/dist`).

## Testing

```bash
npm test
```

Jest and Supertest run against a fresh MongoDB instance per test file. Installation and testing share a binary cache. On a first run, `npm test` prepares the binary before Jest starts its timed hooks. Allow for a platform-specific download (about 882 MiB on Windows for MongoDB 8.3.16). An existing compatible binary can also be selected with `MONGOMS_SYSTEM_BINARY`.

To run the browser checks from the repository root:

```bash
npm exec --prefix client -- playwright install chromium
npm run test:browser
```

Playwright builds the React client and exercises registration, pass recovery after reload, officer login, lookup, entry and exit through the Express API. A second test holds an approval response while the officer changes the filter and selects another group. It checks both the visible selection and the filter sent to the API.

The [GitHub Actions workflow](.github/workflows/test.yml) runs both suites on pushes and pull requests. For a walkthrough of concurrency from the database to the UI, see the [guarded MongoDB update](server/src/services/visitTransitionService.js), the [two-officer API test](server/tests/transitions.test.js), and the [dashboard browser test](client/tests/checkpoint.spec.js).

| File | What it covers |
|---|---|
| `auth.test.js` | login success / wrong password / unknown user / missing fields; **429 on the 6th login attempt**; **401** on every officer endpoint with no token, a forged token, an **expired token** or a **wrong auth scheme**; **403** for a valid token with a non-officer role |
| `registration.test.js` | valid registration returns only safe fields; unique codes; **400** for groupSize `0`, `-2`, `2.5`, `"4"`, `51`, missing fields, an unknown `status` key, an unknown route, malformed JSON |
| `officer.test.js` | **404** for an unknown pass code; case-insensitive lookup; list counts and the `?status=` filter |
| `transitions.test.js` | happy path with audit history; **409** for exit-before-entry, approve-after-reject, reject-when-inside, double exit; 404/400 cases; **two concurrent approvals via `Promise.all` → exactly one 200 and one 409** |
| `seed.test.js` | seed is idempotent; passwords stored as bcrypt hashes; seed refuses to run without an explicit officer password |

All **47** server tests and both browser tests pass locally and in CI.

### Linting and formatting

```bash
npm run lint      # ESLint + Prettier check for server/ and client/
npm run format    # apply Prettier formatting
```

Both packages use ESLint (`@eslint/js` recommended rules; the client also uses the React Hooks and React Refresh plugins) and Prettier (shared `.prettierrc.json`). `npm run lint` fails on any error or warning, and CI runs it before the tests.

`npm test` runs Jest with `--experimental-vm-modules`, because MongoDB driver 7 loads some modules through dynamic `import()`, which Jest's sandbox blocks otherwise. Without the flag every connection fails with *"Missing required sub-document 'driver' in the client metadata document"*. Finding this was one of the debugging steps in the project.

**Manual checks done in the browser** (see screenshots): registration and validation, pass and QR, login, lookup, approve/reject/exit, a 409 when a second officer acted first, and the login rate limit on the live server.

---

## AI development experience — Code0

I used the **Code0** VS Code extension on top of a working baseline to understand, harden, debug, test and refactor the project. For each task I reviewed the change, ran the test suite, and checked the behaviour myself before committing. Code0 also leaves a task note in `.code0/tasks/` when a plan is approved.

### Where Code0's work shows in this repository

| Evidence | What it shows | Tasks |
|---|---|---|
| Commit [`7fad5db`](https://github.com/mrlucifer006/digital-checkpoint-mern/commit/7fad5db) | Made through a Code0 plan: the message records `code0 work 6b1d0566d7eb80308e11dbfa, task e9e6cb3d` and the trailer `Co-authored-by: Code-Zero`. Adds `server/src/middleware/rateLimit.js`, the 429 test and the dashboard request-id fix | 2, 3 |
| Task note [`.code0/tasks/6b1d0566d7eb80308e11dbfa.md`](.code0/tasks/6b1d0566d7eb80308e11dbfa.md) | Written by Code0 when the rate-limit plan was approved; it records the prompt, the plan id and the completed task | 3 |
| Branch [`code0/c-users-sanja-code0-plans-login-rate-limit`](https://github.com/mrlucifer006/digital-checkpoint-mern/tree/code0/c-users-sanja-code0-plans-login-rate-limit) | The branch Code0 created for that plan; its history is fully merged into `main` | 3 |
| Commit [`6cc00fd`](https://github.com/mrlucifer006/digital-checkpoint-mern/commit/6cc00fd) | "Add auth tests: expired token, wrong scheme, non-officer role (assisted by Code0)" | 4 |
| Commit [`7acb751`](https://github.com/mrlucifer006/digital-checkpoint-mern/commit/7acb751) | "Refactor: share route populate option via ROUTE_SUMMARY_POPULATE (assisted by Code0)" | 5 |

Task 1 was an explanation only and changed no code, so it has no commit; the test it relies on is in [`transitions.test.js`](server/tests/transitions.test.js).

### Task 1: Understanding the concurrency logic
- **Prompt:** "Explain how `visitTransitionService.js` prevents two officers from approving the same visit at the same time … would it still be safe with `findById` + check in JavaScript + `save()`?"
- **How Code0 helped:** it explained why the conditional `findOneAndUpdate({ _id, status: 'pending' })` is a single atomic operation, why the second request gets `null` (turned into a 409), and why the read-check-save version has a race window between the read and the write.
- **What I verified:** I traced the explanation against the code and ran the concurrency test in `transitions.test.js` (two `Promise.all` approvals → `[200, 409]`, exactly one `approve` entry in history).
- **Outcome:** no code change; I can explain the core design decision of the project and why the alternative would be unsafe.

### Task 2: Debugging a stale-response race in the dashboard
- **Prompt:** "Review `OfficerDashboard.jsx` … can a slow response for the OLD filter overwrite the list after I switch filters? If so, fix it with the smallest clean change."
- **How Code0 helped:** it confirmed the bug (polling plus filter changes meant an older request could finish last and overwrite the newer list) and added a request-id `useRef`: each request takes a new id, and only the newest one may update state.
- **What I verified:** I traced the fix through both paths (success and error each return early when a newer request exists), the client builds cleanly, and the dashboard still loads, filters and refreshes correctly in the running app (screenshots 5–6).
- **Outcome:** fixed (`client/src/pages/OfficerDashboard.jsx`). It went in with commit `7fad5db` together with Task 3, and should have been a separate commit.

### Task 3: Login rate limiting (security feature + test)
- **Prompt:** "Add rate limiting to `POST /api/auth/login` using express-rate-limit: 5 attempts per 15 minutes per IP … 429 with the existing error format … must not break existing tests … add one test proving the 6th attempt returns 429."
- **How Code0 helped:** it created `server/src/middleware/rateLimit.js` with a `createLoginLimiter()` factory that sends the 429 through the shared error handler, disabled the app's own instance under `NODE_ENV=test`, and wrote a test that puts a fresh limiter in front of the real app.
- **What I verified:** the full suite passed; on the live server, repeated wrong logins returned `429 { error: { code: 'TOO_MANY_REQUESTS' } }` (screenshot 7). I noted that successful logins count toward the limit too, which is acceptable for this use case.
- **Outcome:** commit `7fad5db`; removed "no login rate limiting" from the known limitations.

### Task 4: Filling auth test gaps
- **Prompt:** "Write tests for cases not covered yet: an expired JWT → 401, a valid JWT with a non-officer role → 403, a header like `Token abc` → 401."
- **How Code0 helped:** it added a `signToken` helper using the real test secret, so each token fails only for the reason being tested, and parameterised the cases over all three officer endpoints.
- **What I verified:** the suite grew from 37 to 46 tests and all pass (47 today, after a later seed test). Each new test checks the exact error code and message from `middleware/auth.js`, so removing the role check or the expiry check makes them fail.
- **Outcome:** commit `6cc00fd`; the 403 path in `auth.js` is now tested.

### Task 5: Refactoring duplicated populate calls
- **Prompt:** "`visitController.js` and the transition service both call `.populate('routeId', 'name code')` in several places. Suggest a clean refactor without changing any API response."
- **How Code0 helped:** it introduced `ROUTE_SUMMARY_POPULATE` in `utils/serializers.js`, next to `routeSummary()`, which reads exactly those fields, and used it in all four places.
- **What I verified:** I reviewed the diff (no behaviour change), and all 46 tests at the time (47 today) still pass, including the registration, lookup, list and transition tests that check the `route` field in responses.
- **Outcome:** commit `7acb751`; one source of truth for which route fields are loaded and serialized.

### Reflection
Code0 was most useful for **reviewing existing code for bugs I hadn't noticed** (Task 2) and for **writing the edge-case tests** (Task 4). It was least useful without verification: I treated each suggestion as a proposal, reviewed the diff, and only kept changes that passed the suite and behaved correctly in the running app.

---

## Known limitations
- **The pass page shows the status at registration time.** There is no public "check my status" endpoint, so it doesn't update after approval.
- **Live counts use 10-second polling**, not WebSockets or server-sent events.
- **The officer list shows the 50 newest visits** for the selected filter; there is no pagination or search by name.
- **The rate limiter keeps its counts in memory.** It resets when the server restarts and isn't shared across multiple server instances (that would need a Redis store). Successful logins also count toward the limit.
- **The JWT is stored in `localStorage`**, which is simple but readable by injected scripts. An httpOnly cookie would be stronger.
- **One officer role only**; there is no admin interface for managing routes or officers (they are seeded).
- **QR scanning by camera is out of scope**: the QR contains the same code the officer types in.

## What changed from the original prototype
This project rebuilds an earlier beginner version of the same idea (Express + MySQL + static HTML).

| Original | Rebuild |
|---|---|
| MySQL password hard-coded in `server.js` | Secrets only in git-ignored `.env`, validated at startup |
| Officer login checked in browser JavaScript (`officer/1234`) | bcrypt + JWT verified on the server for every officer request, rate-limited login |
| QR contained `TOURIST_ID:<sequential number>` (guessable) | Random opaque pass code with a unique index |
| Errors returned as plain text with HTTP 200 | Proper status codes and a consistent JSON error format |
| No input validation | zod validation of request bodies, queries and IDs |
| Status split across `entry_status` / `exit_status` | Single `status` field and an explicit state machine |
| No audit trail | Embedded `history`, written atomically with each change |
| No tests | API integration tests plus browser tests for the visitor and officer workflows |

## License

No license file has been added to this repository yet.
