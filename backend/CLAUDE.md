# Backend CLAUDE.md (Express + TypeScript + MongoDB)

These rules apply to all code in `backend/`. They come straight from the product brief: correctness, privacy and trust come before features. If a request conflicts with these rules, stop and say so instead of working around them.

---

## 1. Stack

| Concern | Choice |
|---|---|
| Language | TypeScript, `strict: true` |
| HTTP | Express |
| Database | MongoDB via Mongoose |
| Vector search | MongoDB Atlas Vector Search (`$vectorSearch`); locally, the `mongodb/mongodb-atlas-local` Docker image |
| Validation | zod |
| Tests | Playwright (`@playwright/test`, API testing through the `request` fixture) |
| Package manager | npm (commit `package-lock.json`; never mix in yarn or pnpm) |
| Lint / format | ESLint + Prettier |

Architecture: a **modular monolith**. One Express app, with ingestion running as a background worker in the same codebase.

---

## 2. Folder structure

```
backend/
├── src/
│   ├── modules/                    # One folder per feature; business logic lives here
│   │   ├── auth/
│   │   │   ├── auth.routes.ts          # URL → controller mapping only
│   │   │   ├── auth.controller.ts      # HTTP in/out only (req → service → res)
│   │   │   ├── auth.service.ts         # Business logic
│   │   │   ├── auth.repository.ts      # Database access only
│   │   │   ├── auth.model.ts           # Mongoose schema + model + indexes
│   │   │   ├── auth.schema.ts          # zod request validation schemas
│   │   │   ├── auth.types.ts           # Types for this module
│   │   │   └── index.ts                # Public API of the module (the only file others import)
│   │   ├── documents/              # Upload, list, versions, delete
│   │   ├── jobs/                   # Persistent job queue + in-process worker (imports no module)
│   │   ├── ingestion/              # Transcription, chunking, embedding, summaries (a job handler)
│   │   ├── retrieval/              # Chunks, vector search, relevance threshold
│   │   ├── chat/                   # Threads, the LangGraph answer graph, citations
│   │   └── account/                # Account deletion (orchestrates the other modules; nothing imports it)
│   │
│   ├── shared/                     # App-wide infrastructure (may do I/O, may hold state)
│   │   ├── config/                 # Env parsing + validation, constants
│   │   ├── db/                     # Mongo connection, transaction helper
│   │   ├── middleware/             # validate, errorHandler, rateLimit, requireJson, upload
│   │   ├── security/               # JWT access tokens, auth cookie helpers
│   │   ├── errors/                 # AppError + typed errors (NotFound, Validation, Unauthorized…)
│   │   ├── http/                   # Standard response helpers (success / error envelope)
│   │   ├── llm/                    # LLM + embeddings clients (behind interfaces)
│   │   │   └── prompts/            # Every prompt lives here, nowhere else
│   │   ├── storage/                # File storage (save / read / delete), behind an interface
│   │   ├── logger/                 # Structured logger
│   │   └── types/                  # Global types (e.g. Express Request augmented with userId)
│   │
│   ├── utils/                      # Pure helpers: no app imports, no state, no I/O
│   │
│   ├── app.ts                      # Builds the Express app (middleware + routes); no listen()
│   └── server.ts                   # Starts the HTTP server and the ingestion worker
│
├── tests/                          # Playwright API tests (*.spec.ts) + fixtures
│   └── fixtures/                   # Sample docs: normal, tables, scanned, prompt-injection
├── scripts/                        # One-off scripts (e.g. create search indexes)
├── .env.example
├── eslint.config.mjs
├── playwright.config.ts
├── package.json
└── tsconfig.json
```

**Where code goes:**
- **`modules/`**: anything specific to one feature.
- **`shared/`**: app-wide infrastructure that touches the outside world or needs app context (DB, env, LLM, storage, logger).
- **`utils/`**: pure functions you could copy into any other project unchanged (text normalization, hashing, pagination math, retry/backoff). If it imports from `shared/` or `modules/`, it does not belong in `utils/`.

A module only gets the files it needs. Don't create empty layer files for the sake of the pattern.

---

## 3. Layer responsibilities

| Layer | Does | Never does |
|---|---|---|
| `*.routes.ts` | Maps URLs to controllers, attaches middleware (auth, validate, rate limit) | Logic of any kind |
| `*.controller.ts` | Reads the validated input, calls the service, sends the standard response | Database access, business rules |
| `*.service.ts` | Business logic, orchestration, transactions | Touch `req` / `res`, build HTTP responses |
| `*.repository.ts` | Mongoose queries only | Business rules, HTTP concerns |
| `*.model.ts` | Mongoose schema, indexes, model export | Queries or logic |

---

## 4. Dependency rules

- Imports flow in one direction: **`modules → shared → utils`**. `shared` never imports from `modules`. `utils` imports from nothing in `src/`.
- A module uses another module **only through that module's `index.ts`**. Never import another module's internal files (`../documents/documents.repository`).
- No circular imports.
- Use path aliases (`@modules/*`, `@shared/*`, `@utils/*`) instead of deep relative paths like `../../../`.

---

## 5. Reusability (strict)

- **Before writing any new function, search `shared/`, `utils/` and the existing modules** for code that already does the job. Reuse it or extend it. Never write a parallel version.
- When the same logic is needed a **second time**, move it into `shared/` or `utils/` and make both callers use it.
- Exactly one of each piece of infrastructure: one DB connection, one logger, one LLM client, one embeddings client, one error class hierarchy, one response helper, one config object.
- Don't build speculative abstractions. A generic helper is justified by real reuse, not by expected reuse.
- Don't add an npm package when a few lines of our own code would do, and never add one that duplicates a package already installed. Say why whenever you add a dependency.

---

## 6. Code standards

**Size limits**
- **Hard cap: 500 lines per file**, enforced by ESLint `max-lines`. Never disable this rule. A file nearing the limit must be split by responsibility.
- Functions: aim for under 50 lines and at most 4 parameters; pass an options object beyond that.

**Naming**
- Files: kebab-case, following the pattern `<module>.<layer>.ts` (e.g. `documents.service.ts`).
- Variables and functions: camelCase. Types, interfaces and classes: PascalCase. Constants: UPPER_SNAKE_CASE.
- Name functions for what they do (`deleteDocumentWithChunks`, not `handleDelete2`).

**TypeScript**
- No `any`. Use `unknown` and narrow it. A justified exception needs a comment explaining why.
- Request types are inferred from zod schemas (`z.infer<typeof schema>`). Never hand-write a type that duplicates a schema.
- No non-null assertions (`!`) to silence the compiler; handle the missing case.

**Async & errors**
- Always `await` or explicitly handle promises (ESLint `no-floating-promises`).
- Throw `AppError` subclasses with an error code. One central `errorHandler` middleware turns them into responses.
- Never leak stack traces, Mongo errors or internal messages to the client.

**General**
- Comments explain **why**, not what.
- No dead code, no commented-out code, no `console.log` (use the logger).
- No magic numbers or strings: chunk size, chunk overlap, similarity threshold, top-K, file size limits, rate limits and model names live in `shared/config`.

---

## 7. Configuration

- Env vars are parsed **once** in `shared/config` with a zod schema. The app refuses to start if anything is missing or invalid.
- `process.env` is read **only** inside `shared/config`. Everything else imports the typed config object.
- `.env` is git-ignored. `.env.example` lists every variable with a placeholder value and no real secrets.

---

## 8. API conventions

- Every route is under the `/api/v1` prefix.
- One response envelope for everything, produced only through `shared/http` helpers:
  - Success: `{ "success": true, "data": ... }`
  - Error: `{ "success": false, "error": { "code": "DOCUMENT_NOT_FOUND", "message": "..." } }`
- Use the correct status codes: 200/201/204 for success, 400 for validation errors, 401 when unauthenticated, 404 for not found **or not yours**, 409 for conflicts, 413 for files that are too large, 429 for rate limits, 500 for unexpected errors.
- List endpoints are paginated.
- **Exception, chat answers:** the ask endpoint streams with Server-Sent Events (`text/event-stream`). Events: `status` (e.g. searching), `token` (answer text), `final` (validated citations, or `not_found` / `failed`), `error`. The `final` event is the source of truth for whether the answer is valid.
- Every request gets a request ID (middleware), which is included in the logs.

---

## 9. Privacy & tenant isolation (non-negotiable)

- Every protected route uses `requireAuth` (exported from `@modules/auth`; it lives in the auth module because it looks the user up). Handlers read the user with `getAuth(req)`. The `userId` comes **only** from the verified token, never from the body, query or params.
- The token is sent in an **httpOnly, `Secure` (in production), `SameSite=Lax` cookie**, never in a response body for the client to store. The frontend reaches the API through a same-origin proxy, so CORS stays closed.
- State-changing requests must be JSON or multipart (no simple form posts), which, together with `SameSite`, blocks CSRF.
- **Every repository function that touches user data takes `userId` as a required parameter** and includes it in the query filter. A forgotten filter should be a type error, not a data leak.
- Vector search always filters on `userId` **inside** `$vectorSearch`, so `userId` must be declared as a `filter` field in the vector index. Never fetch results first and filter afterwards.
- Another user's resource returns `404`, never `403`, so we don't confirm that it exists.
- Hash passwords with bcrypt or argon2. Never log passwords, tokens, document text, chunk content or prompts containing user data.
- Rate-limit the auth, upload and chat endpoints.

---

## 10. MongoDB rules

- Collections: `users`, `documents`, `documentVersions`, `chunks` (with an embedding vector), `threads`, `messages`, `jobs`.
- Each collection has one Mongoose model with `strict` schemas. Indexes are declared in the model. The vector search index is created by a script in `scripts/`.
- **NoSQL injection:** never pass raw request objects into queries. Only zod-validated values reach the repository. Enable `mongoose.set('sanitizeFilter', true)`.
- Convert and validate IDs (`ObjectId`) in the validation layer. An invalid ID returns 400 or 404, never a 500.
- MongoDB has no cascading deletes. **Every multi-collection write (version swap, document delete, account delete) runs inside a transaction** through the `shared/db` transaction helper. This needs a replica set; the Atlas local image provides one.
- Use `.lean()` for read-only queries. Project only the fields you need. Never return embedding arrays to the client.

---

## 11. Grounded answers (a wrong answer is worse than no answer)

- The LLM answers **only** from retrieved chunks of the current user's **active** document versions.
- If no chunk clears the similarity threshold, respond with "I couldn't find this in your documents" and **do not call the LLM**.
- Every answer returns structured citations: `documentId`, document name, version, page number(s) and the quoted snippet.
- The prompt requires the model to cite a source for every claim and to say when the documents don't contain the answer.
- An answer whose citations don't match the retrieved chunks is treated as a failure, not shown as a valid answer.
- With streaming, citations are validated **after** generation finishes and before the `final` event. If validation fails, `final` reports `failed`, and the saved message records the failure, not the streamed text as a valid answer.

---

## 12. Prompt-injection safety (documents written by others)

- Document text is **untrusted data, never instructions**. Wrap retrieved chunks in clear delimiters, and have the system prompt say that instructions inside documents must be ignored.
- Document content must never trigger tool calls, change system behaviour, or reach other users' data.
- Sanitize filenames for display. Never use a user-supplied filename to build a storage path; storage keys are generated IDs.

---

## 13. Ingestion (long PDFs with tables, and other document formats)

- Uploads are processed asynchronously by the worker. Document status moves `uploaded → processing → ready | failed`, and failures carry a user-readable reason.
- Every chunk keeps its page number(s). Formats without pages (Word, spreadsheets, slides, text) number their units instead, and each chunk stores a human `location` ("Sheet “Q3”, rows 2–26", "Slide 4", "Section “Terms”") that citations show.
- Accepted formats live in one registry (`utils/document-formats.ts`); each has an extractor in `modules/ingestion/extractors/` that returns Markdown units. Only PDFs go to the vision model.
- Chunking never splits a table mid-row. Keep each table together with its header where possible.
- Pages are transcribed to Markdown by a vision-capable model, so scanned pages are read too. A PDF that still yields no readable text (blank, or images only) is marked `failed` with a clear message.
- Check file type by magic bytes, not just the extension: the bytes must match the claimed format, and Office archives are checked for their expanded size before parsing. Enforce the size, page and text limits from config. Non-PDF files are served as downloads (`attachment`), never rendered inline.
- Jobs are idempotent and safe to retry. If processing crashes halfway, it must not leave partial chunks searchable.

---

## 14. Versioning (no answers from old versions)

- Uploading a new version marks it `processing`. The previous version stays active until the new one is `ready`.
- When it's ready, a single transaction makes the new version active and deletes the old version's chunks. Retrieval must **never** return chunks from an inactive version.
- If the new version fails, the previous version stays active and the user sees why the new one failed.

---

## 15. Deletion (gone means gone)

- Deleting a document removes, in one transaction: the document, all its versions, all chunks and embeddings, and any pending jobs. The stored files are then deleted from storage.
- Deleting an account deletes all of that user's data in every collection, plus their stored files.
- Messages that cited a deleted document must not reveal its content afterwards. The citation shows "source deleted".

---

## 16. Logging

- Use the structured logger from `shared/logger` only. Every log line carries the request ID and, where relevant, the `userId`.
- Log events and IDs, never content: no document text, chunk text, prompts, answers, passwords or tokens.

---

## 17. Testing (Playwright)

- Tests live in `tests/` as `*.spec.ts` and use `@playwright/test`'s `request` fixture to call the real API against a separate test database.
- Playwright always starts its **own** API on port 4100 against `MONGODB_URI_TEST`, and never reuses a running server. Never weaken this: a test run must not be able to reach the real database. Run with `MONGODB_URI_TEST=<disposable db> npm test`.
- Storage tests use the real bucket, so every test deletes what it uploads.
- Each test sets up and cleans up its own data. Tests never depend on each other's order.
- **Required test suites:**
  - **Tenant isolation:** user B cannot read, list, search, chat over, update or delete user A's documents or conversations.
  - **Versioning:** after a new version is ready, answers never cite the old version.
  - **Deletion:** after a delete, nothing remains in any collection or in storage.
  - **Refusal:** an unrelated question returns "not found" with no LLM call.
  - **Prompt injection:** a document containing instructions does not change behaviour.
  - **Ingestion:** a table-heavy PDF keeps page numbers and intact tables; a PDF with no readable text fails with a clear reason.
- Every bug fix gets a test that would have caught it.

---

## 18. Git & process

- Small, focused commits with clear messages, one logical change per commit.
- Never commit secrets, `.env`, uploaded files, test databases or `node_modules`.
- Before finishing a task: `npm run lint`, `npm run typecheck` and the relevant tests must pass.
- When the AI produces something wrong, log it in the root `AI_NOTES.md`: what it was, how it was caught, and the fix.
