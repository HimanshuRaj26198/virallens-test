# AI Notes

A running log of places where the AI (Claude Code) produced something wrong, how it was caught, and how it was fixed.

---

## 1. Empty POST requests were rejected as "not JSON" (logout broke)

**What the AI wrote:** a CSRF guard middleware (`backend/src/shared/middleware/require-json.ts`) that rejects state-changing requests unless their body is JSON or multipart. To let body-less requests like `POST /auth/logout` through, it relied on Express's `req.is()` returning `null` when there is no body.

**What was wrong:** `req.is()` (via `type-is`) treats any request carrying a `Content-Length` header as having a body, including `Content-Length: 0`. Browsers and HTTP clients send exactly that for an empty POST. So every logout request got `415 Unsupported Media Type`, and users could never log out.

**How it was caught:** the Playwright API tests. `logout succeeds even without a session` and `logout revokes the session` both failed with `Expected: 204, Received: 415`.

**Fix:** the middleware now checks the real body size (`Content-Length > 0` or a `Transfer-Encoding` header) before checking the content type. Form-encoded posts with a body are still rejected, which the `rejects form-encoded posts` test confirms.

**Lesson:** don't trust an assumption about library edge-case behaviour; a test against the real HTTP stack caught what reading the code did not.

---

## 2. `instanceof ApiError` silently failed, hiding the real error message

**What the AI wrote:** the frontend recognised API errors with `error instanceof ApiError` (form error handling, session gate, query retry policy).

**What was wrong:** when a module is reloaded (Next.js Fast Refresh), a new `ApiError` class is created while errors can still come from the old one, and `instanceof` returns `false` across the two. The signup form then showed the generic "Something went wrong" instead of "An account with this email already exists." The same thing could have broken the 401 → login redirect.

**How it was caught:** the Playwright e2e test "signing up twice with the same email is refused" failed intermittently. The trace showed the server correctly returned `409 EMAIL_TAKEN`, and the browser console showed `[Fast Refresh] rebuilding` during the request, so the problem was on the client.

**Fix:** an `isApiError()` type guard in `lib/api-client.ts` that checks the error's shape (`name`, `status`, `code`) instead of its class identity, used everywhere instead of `instanceof`.

**Lesson:** for errors that cross module boundaries, check the shape, not the class identity.

---

## 3. A query operator was silently blocked by our own NoSQL-injection guard

**What the AI wrote:** a startup backfill that finds users without a `userCode` using `{ userCode: { $exists: false } }`.

**What was wrong:** the app enables Mongoose's `sanitizeFilter`, which treats any `$operator` in a filter as untrusted input. The query was turned into a literal comparison and failed with `Cast to string failed for value "{ '$exists': false }"`, so the API refused to start.

**How it was caught:** the API crashed on startup in the test run, with the cast error in the log.

**Fix:** operators the server writes itself are wrapped in `mongoose.trusted()`. Request data still can't inject operators, which the `ignores query operators… (NoSQL injection)` test confirms.

**Lesson:** a safety switch applies to your own code too. When adding a query, check it against the protections already in place.

---

## 4. The test run went to the developer's real dev server and database

**What the AI did:** started a test API on port 4000 while the developer's own `npm run dev` (connected to the real Atlas database) was already using that port. The test server failed to bind, and Playwright's `reuseExistingServer: true` sent the whole test run to the dev server instead.

**What was wrong:** about 20 test users were created in the real database, and the tests failed with confusing `401`s once the real auth rate limit (20 per 15 minutes) kicked in.

**How it was caught:** a failing test returned `401` right after a successful signup. Calling the API with `curl` showed `429`, and the rate-limit headers showed `20-in-15min` instead of the `1000` the test server was started with. Checking the process on port 4000 showed it was the developer's `tsx watch`.

**Fix:** `playwright.config.ts` now always starts its own API on port 4100 with `reuseExistingServer: false` (it fails instead of reusing whatever is running), and only against `MONGODB_URI_TEST`. It refuses to run if that variable is missing or equals `MONGODB_URI`.

**Lesson:** tests must be unable to reach real data by construction, not by convention.

---

## 5. The user-code backfill reported success but never saved a code

**What the AI wrote:** a startup backfill that gives every existing user a `userCode`, using `updateOne({ _id, userCode: { $exists: false } }, { $set: { userCode } })`. The schema marks `userCode` as `immutable`.

**What was wrong:** Mongoose silently removes immutable fields from updates. The rest of the update still ran (it bumped `updatedAt`), so `modifiedCount` was `1` and the backfill looked successful, but no code was ever stored. Every account created before user codes existed was left without one.

**How it was caught:** the developer noticed that `/me` returned no `userCode` for their own (older) account. The server had restarted with the new code, so the field was missing from the data, not the code. A one-off script against a throwaway database showed `modified: true` but `stored: undefined`. The tests had missed it because every test user was created after the feature existed, so none of them went through the backfill.

**Fix:** the update passes `{ overwriteImmutable: true }`. It's safe because the filter only matches users who have no code yet, so an existing code still can't change (checked: a second call returns `false` and the first code stays).

**Knock-on bug:** an upload from that code-less account was stored at `users//documents/…`, outside any user's folder, because the storage key builder trusted its input. It now fails closed: a missing or malformed user code (or key segment) is a server error, and nothing is written.

**Lesson:** "the write succeeded" is not "the data is there". Check the stored value, and test migrations against data shaped like the old records.
