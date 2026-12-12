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

---

## 6. Escape in a dialog also closed the panel behind it

**What the AI wrote:** dialogs built on the native `<dialog>` with an `onCancel` handler that closes them on Escape. The delete confirmation (and later the file preview) opens inside the vault panel, which is itself a dialog with the same handler.

**What was wrong:** the browser's `cancel` event doesn't bubble, but React's `onCancel` does: React passes it up through the component tree. Pressing Escape in the delete confirmation would also run the vault panel's handler and close the vault behind it.

**How it was caught:** while adding the preview (a third nested dialog), by reasoning about where the Escape key's event would go, before anyone hit it in the browser.

**Fix:** both `Drawer` and `ConfirmDialog` only handle a cancel event whose target is their own `<dialog>` (`event.target === event.currentTarget`), the same check the backdrop click already used.

**Lesson:** React's synthetic events don't always match the DOM's. Check how an event propagates before relying on it when components nest.

---

## 7. Two Suspense boundaries in the wrong place before finding the real cause

**What the AI wrote:** the new `/chat/[threadId]` page failed the production build with "client rendering was requested outside a Suspense boundary". The AI assumed the cause was its own new code (`useParams` in the chat view and the conversation sidebar) and wrapped first the page, then the chat layout, in `<Suspense>`.

**What was wrong:** neither change helped, because the hook that bailed out was further up the tree: `SessionGate` in the `(app)` layout calls `usePathname()`. With Cache Components, that hook can't be read while prerendering a route with a dynamic segment, so the boundary has to sit above `SessionGate`. `/chat` had built fine only because it has no dynamic segment.

**How it was caught:** the build kept failing with the same message. The AI stopped guessing, read the Next.js error page shipped in `node_modules/next/dist/docs` (it lists `usePathname` as one of the hooks), and searched the app for every call to those hooks.

**Fix:** one `<Suspense>` around `SessionGate` in `(app)/layout.tsx`, with the same "checking your session" spinner as its fallback. The two guessed boundaries were removed.

**Lesson:** when a fix for an error doesn't change the error, the guess about its cause was wrong. Find every possible source (here, every URL hook in the tree) before adding another fix.

---

## 8. A 20 MB upload died with "socket hang up" because of a Next.js default nobody had read

**What the AI built:** a same-origin `/api/*` rewrite in `next.config.ts` (so the session cookie stays first-party), plus `src/proxy.ts` for login redirects, with a matcher that covers only `/chat`, `/login` and `/signup`. The AI assumed that a request the proxy doesn't match passes through untouched.

**What was wrong:** once a `proxy.ts` exists, Next.js copies the body of *every* request so the proxy could read it, whether or not the matcher applies, and stops copying at 10 MB by default (`experimental.proxyClientMaxBodySize`). A larger PDF reached Express cut off, and the connection ended with "socket hang up". The rewrite also gives up after 30 s by default (`experimental.proxyTimeout`).

**How it was caught:** the end-to-end test that uploads a 20 MB PDF failed, while the same file uploaded straight to the API worked. That narrowed it to the proxy. The AI then read Next's router code in `node_modules/next/dist/server` (`resolve-routes.js` calls `getCloneableBody(req, proxyClientMaxBodySize)` for every request).

**Fix:** `next.config.ts` sets `proxyClientMaxBodySize` to the upload limit plus 1 MB for multipart overhead, and `proxyTimeout` to 5 minutes. Both come from `PROXY_LIMITS` in `lib/constants.ts`, next to the upload limit they depend on.

**Lesson:** a proxy has its own size and time limits. When you put one in front of uploads, check them against the largest request you accept.

---

## 9. The frontend Docker image failed to build: dev dependencies were never installed

**What the AI wrote:** a frontend `Dockerfile` whose build stage set `NODE_ENV=production` together with the other build settings, before `RUN npm ci`.

**What was wrong:** with `NODE_ENV=production`, `npm ci` skips devDependencies. The build needs them: Tailwind's Turbopack loader (`@tailwindcss/turbopack`) and TypeScript are dev dependencies. `next build` then failed with "Cannot find module '@tailwindcss/turbopack'". The AI had checked the standalone build on the host, where `node_modules` already held the dev dependencies, so that check couldn't catch it.

**How it was caught:** the developer ran `docker compose up --build` and pasted the build log.

**Fix:** `NODE_ENV=production` is set after `npm ci`, only for the build itself. The runtime image doesn't keep that `node_modules` anyway; the standalone server bundles what it needs.

**Lesson:** a check run outside the container doesn't prove the container build. Build the image itself before calling a Dockerfile done.
