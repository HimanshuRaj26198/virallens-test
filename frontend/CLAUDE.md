# Frontend CLAUDE.md (Next.js + Tailwind CSS + TypeScript)

These rules apply to all code in `frontend/`. The UI exists to make answers **trustworthy and verifiable**, and to keep each user's data private. If a request conflicts with these rules, stop and say so instead of working around them.

---

## 1. Stack

| Concern | Choice |
|---|---|
| Framework | Next.js (App Router), TypeScript `strict: true` |
| Styling | Tailwind CSS only |
| UI components | **Our own**, in `src/components/ui/`. No component libraries (no shadcn/ui, MUI, Chakra, etc.) |
| Server data | TanStack Query |
| Forms | react-hook-form + zod |
| Backend connection | Next.js rewrite proxy: `/api/*` → Express backend (same origin) |
| Tests | Playwright end-to-end (`@playwright/test`) |
| Package manager | npm (commit `package-lock.json`) |
| Lint / format | ESLint + Prettier |

---

## 2. Folder structure

```
frontend/
├── src/
│   ├── app/                          # Routing ONLY: pages, layouts, loading/error states
│   │   ├── (auth)/                   # Public pages (no app shell)
│   │   │   ├── login/page.tsx
│   │   │   ├── signup/page.tsx
│   │   │   └── layout.tsx
│   │   ├── (app)/                    # Protected pages (full-height shell: header + page)
│   │   │   ├── chat/
│   │   │   │   ├── layout.tsx            # ChatShell: thread list + streaming session (kept across URLs)
│   │   │   │   ├── page.tsx              # Home after login: new conversation
│   │   │   │   └── [threadId]/page.tsx   # One conversation (documents live in the vault panel)
│   │   │   ├── layout.tsx
│   │   │   ├── loading.tsx
│   │   │   └── error.tsx
│   │   ├── layout.tsx                # Root layout (fonts, providers)
│   │   ├── not-found.tsx
│   │   └── globals.css               # Tailwind directives + theme only
│   │
│   ├── features/                     # One folder per feature (mirrors the backend modules)
│   │   ├── auth/
│   │   │   ├── components/               # login-form.tsx, signup-form.tsx
│   │   │   ├── hooks/                    # use-session.ts
│   │   │   ├── auth.api.ts               # API calls for this feature (uses lib/api-client)
│   │   │   ├── auth.schema.ts            # zod form schemas
│   │   │   ├── auth.types.ts
│   │   │   └── index.ts                  # Public API of the feature
│   │   ├── documents/                # upload-dropzone, document-card, status-badge, version-list…
│   │   └── chat/                     # message-list, message-bubble, citation-card, chat-input…
│   │
│   ├── components/                   # Shared, feature-agnostic UI
│   │   ├── ui/                       # Button, Input, Dialog, Badge, Spinner, EmptyState, Toast…
│   │   └── layout/                   # Sidebar, Header, PageContainer
│   │
│   ├── hooks/                        # Shared hooks used by 2+ features (use-debounce…)
│   ├── lib/                          # App infrastructure
│   │   ├── api-client.ts             # The ONLY place that calls fetch()
│   │   ├── config.ts                 # Env parsed + validated with zod
│   │   ├── constants.ts              # Limits, polling intervals, route paths
│   │   └── query-client.ts           # TanStack Query setup + query keys
│   ├── utils/                        # Pure helpers (cn, format-date, format-bytes)
│   ├── types/                        # Shared types (API envelope, pagination)
│   └── middleware.ts                 # Redirects unauthenticated users (proxy.ts on Next 16+)
│
├── tests/e2e/                        # Playwright browser tests (*.spec.ts)
├── public/
├── .env.example
├── eslint.config.mjs
├── next.config.ts
├── playwright.config.ts
├── package.json
└── tsconfig.json
```

**Where code goes:**
- **`app/`**: routing only. Pages are thin: they put feature components together and contain no business logic, fetch calls or large markup.
- **`features/`**: everything specific to one feature (its components, hooks, API calls, schemas, types).
- **`components/`**: UI used by two or more features, or generic building blocks (`ui/`).
- **`lib/`**: app infrastructure (API client, config, query client).
- **`utils/`**: pure functions with no React, no app imports and no I/O.

---

## 3. Dependency rules

- Imports flow one way: **`app → features → components / hooks / lib → utils`**.
- `components/ui/` never imports from `features/`. A feature never imports another feature's internal files, only its `index.ts`.
- No circular imports.
- Use path aliases (`@/features/*`, `@/components/*`, `@/lib/*`, `@/utils/*`), never deep relative paths like `../../../`.

---

## 4. Reusability (strict)

- **Before building any component, hook or helper, search `components/ui/`, `components/`, `hooks/`, `utils/` and the existing features** for something that already does the job. Reuse it or extend it with a prop or variant. Never write a parallel version.
- A component needed by a second feature moves to `components/`. A hook needed a second time moves to `hooks/`.
- One design system: if a `ui/` component exists (Button, Input, Dialog…), use it. No hand-styled one-off buttons, inputs or modals.
- One `api-client`, one query client, one toast system, one confirmation dialog.
- Don't build speculative abstractions. Reuse justifies a generic component; expected reuse does not.
- Don't add an npm package when a few lines of our own code would do. Say why whenever you add a dependency.

---

## 5. Our own UI components (no component libraries)

- All base components live in `components/ui/` and are built with Tailwind and plain React.
- Each component defines its variants (`variant`, `size`) **once**, in the component, through a typed props map. Callers pick a variant; they don't pass long class strings.
- Components accept `className` for layout tweaks only (margins, width), merged with `cn()`.
- Interactive components must be accessible on their own:
  - `Dialog`: focus trap, `Escape` to close, focus returned on close, `role="dialog"` + `aria-modal` + a labelled title.
  - `Button`: a real `<button>` with `type` set, a disabled state and a loading state.
  - `Input`: always paired with a `<label>`, with errors linked via `aria-describedby`.
  - `Toast`: announced through an `aria-live` region.
- Use semantic HTML first (`<button>`, `<nav>`, `<main>`, `<ul>`), and add ARIA only where HTML can't express the meaning.

---

## 6. Code standards

**Size limits**
- **Hard cap: 500 lines per file**, enforced by ESLint `max-lines`. Never disable this rule.
- Components: aim for **under 200 lines**. Past that, split out subcomponents or move logic into a hook.
- One exported component per file.

**Server and Client Components**
- Use Server Components by default.
- Add `"use client"` only to the **smallest interactive part** (a form, a button, an input), never to a whole page or layout without a reason.
- Never import server-only code or secrets into a client component.

**TypeScript**
- No `any`. Use `unknown` and narrow it. No non-null `!` to silence the compiler.
- Form types are inferred from zod schemas (`z.infer`). Never hand-write a duplicate type.
- Props are typed with an explicit `type XProps = { … }`.

**Naming**
- Files: kebab-case (`citation-card.tsx`, `use-session.ts`, `documents.api.ts`).
- Components: PascalCase (`CitationCard`). Hooks: `useX`. Constants: UPPER_SNAKE_CASE.

**Styling**
- Tailwind only. No CSS modules, no inline `style` except for genuinely dynamic values.
- Colors, spacing, radii and fonts come from the Tailwind theme. No hard-coded hex colors in components, and no repeated arbitrary values (`w-[347px]`).
- Use responsive classes (mobile first) so every page works on laptop and mobile widths.

**General**
- Comments explain **why**, not what.
- No dead code, no commented-out code, no `console.log`.
- No magic numbers: file size limits, polling intervals, page sizes and route paths live in `lib/constants.ts`.

---

## 7. Configuration

- Env vars are parsed once in `lib/config.ts` with zod. `process.env` is read nowhere else.
- Only `NEXT_PUBLIC_` variables reach the browser, and never put a secret in one.
- `.env*` files are git-ignored except `.env.example`.

---

## 8. Data fetching & API

- **`lib/api-client.ts` is the only place that calls `fetch`.** It handles the `/api/v1` base path, sending cookies, parsing the `{ success, data | error }` envelope, and turning errors into a typed `ApiError`.
- Each feature's `*.api.ts` wraps the client with typed functions (`listDocuments`, `deleteDocument`…). Components never build URLs.
- Client-side server state uses **TanStack Query**. Query keys are defined in one place per feature; no inline string keys.
- After a mutation (upload, new version, delete), invalidate the affected queries so the UI never shows stale data.
- **Document status:** poll documents in `uploaded` / `processing` until they are `ready` or `failed`, then stop polling. The interval comes from constants.
- Every view that loads data has **loading, empty and error states**.

---

## 9. Auth & privacy

- All API calls go through the **same-origin Next.js rewrite** (`/api/*` → backend), so the backend's httpOnly cookie works without cross-domain cookies or CORS.
- The auth token is **never** readable by JavaScript and never stored in `localStorage` or `sessionStorage`.
- `src/proxy.ts` (Next 16's name for middleware) redirects logged-out users away from `(app)` routes. This is for UX only: **the backend is the security boundary**, and the frontend never decides what data a user may see.
- Protected content renders only inside `SessionGate`, after the backend confirms the session. Because of that, every `(app)` layout and page sets `export const instant = false` (Cache Components can't prerender content that waits for a session).
- On logout or a `401`: clear the TanStack Query cache and all client state, then redirect to login.
- Never put document content, tokens or personal data in URLs, logs or analytics.

---

## 10. Trust & citations (the core of the UI)

- Every assistant answer shows its **sources**: document name, version, page number(s) and the quoted snippet, all rendered through one shared `CitationCard`.
- **"Not found in your documents"** responses have their own distinct style: not an error, and not a confident answer.
- Never present an answer as valid without sources. If an answer comes back with none, show the "not found" state.
- Citations to deleted documents are shown as **"source deleted"**, with no content.

---

## 11. Chat experience

- Stream answers as they arrive. Show a clear "searching your documents…" state before the first token.
- Citations are shown when the stream's final event arrives. If the backend marks the answer as failed, replace the streamed text with the failure or "not found" state.
- The input is disabled while an answer is streaming. Errors mid-stream show a retry option.
- Chat only uses `ready` documents. If documents are still processing, say so in the chat view.

---

## 12. Documents experience

- The chat is the home screen. Documents live in the **vault**: a slide-over panel (`VaultProvider` + `Drawer`) opened from the header's vault button or the chat composer, never a separate page. Open it anywhere with `useVault()`.
- Upload by drag-and-drop **and** a keyboard-accessible file picker. Show the allowed types and size limit up front, and validate both on the client before uploading (the backend validates again).
- Every document shows a live status badge: `processing`, `ready` or `failed` (with the reason, e.g. "no readable text in this file"). Status is shown with text, not color alone.
- "Upload new version" is an explicit action on an existing document, and the UI shows which version is active.
- Delete always goes through the shared confirmation dialog, which states clearly that the file and everything derived from it will be permanently removed.
- Show each document's summary and suggested questions, so users know what's in files written by other people.

---

## 13. Rendering safety

- Render LLM and document text as plain text, or as markdown through a **sanitizing** renderer that doesn't allow raw HTML.
- Never use `dangerouslySetInnerHTML`.
- Links in rendered content open with `rel="noopener noreferrer"`.
- Set security headers in `next.config.ts`: a Content-Security-Policy, `X-Frame-Options: DENY`, `Referrer-Policy` and `X-Content-Type-Options: nosniff`.

---

## 14. Errors & resilience

- Each route group has an `error.tsx` boundary, so one failure doesn't blank the whole app.
- Show user-facing error messages from the API's error `message`. Never show raw stack traces or response bodies.
- Network failures offer a retry. Failed mutations never leave the UI looking like they succeeded.

---

## 15. Testing (Playwright)

- End-to-end tests live in `tests/e2e/` as `*.spec.ts` and run against the real frontend and backend with a test database.
- Use role- and label-based locators (`getByRole`, `getByLabel`), not CSS classes. This also checks accessibility. Use `data-testid` only when there's no accessible alternative.
- Each test creates its own user and data, and doesn't depend on other tests.
- **Required flows:**
  - Sign up → upload → wait for `ready` → ask a question → see an answer with a citation.
  - Ask something unrelated → see the "not found" state.
  - Upload a new version → answers cite only the new version.
  - Delete a document → it disappears, and old citations show "source deleted".
  - User B cannot see user A's documents or conversations, including by direct URL.
  - Logout clears the session; protected pages redirect to login.
- Every bug fix gets a test that would have caught it.

---

## 16. Git & process

- Small, focused commits with clear messages, one logical change per commit.
- Never commit `.env*` (except `.env.example`), `.next/`, build output, test results or `node_modules`.
- Before finishing a task: `npm run lint`, `npm run typecheck` and the relevant tests must pass.
- When the AI produces something wrong, log it in the root `AI_NOTES.md`: what it was, how it was caught, and the fix.
