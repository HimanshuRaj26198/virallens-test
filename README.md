# DocLens: chat with your documents

Upload PDFs, Word files, spreadsheets, presentations or text files, ask questions in plain language, and get answers that come only from your documents, with the page, sheet, slide or section each fact came from. If the answer isn't in your documents, DocLens says so instead of guessing.

Built for the ViralLens take-home. TypeScript throughout: Next.js 16 + Tailwind (frontend), Express 5 (API and background worker), MongoDB Atlas with Vector Search, Cloudflare R2 for files, OpenAI for reading pages, embeddings and answers.

**Demo video:** _link to be added_

### What you can do

- **Upload several files at once.** Pick or drop up to 20 files at a time (25 MB each). They upload one after another, and each shows its own status: waiting, uploading, done, or the reason it was refused.
- **See each document's progress:** *Processing*, then *Ready* with a short summary and suggested questions to start from, or *Failed* with the reason.
- **Ask questions in a chat.** Answers stream in word by word, and every fact carries a citation chip. Click one to see the source: PDFs open at the cited page; other files show the cited passage, with a button to download the original.
- **Ask about the vault itself** ("what documents do I have?", "which ones are still processing?"). The answer comes from your records, not from the model.
- **Upload a new version** of a document. The old version keeps answering until the new one is ready, then it is replaced everywhere at once.
- **Delete a document,** and every trace of it goes: the file, its text, its embeddings, and any answers that quoted it, which then read "source deleted".
- **Delete your account** from the trash button next to *Log out*, after confirming your password. Everything you uploaded or asked goes with it.
- **Keep several conversations.** Each is private to you, and you can delete them.

---

## How to run it

### What you need

- **Node.js 20.19+** (or 22.12+) and npm.
- **A MongoDB Atlas cluster.** The free M0 tier is enough. It provides vector search and the transactions the app depends on. A plain local `mongod` won't work; the `mongodb/mongodb-atlas-local` Docker image does.
- **An S3-compatible bucket, kept private.** Cloudflare R2 is what we used.
- **An OpenAI API key.**

### Steps

```bash
npm run setup                               # installs backend and frontend dependencies
cp backend/.env.example backend/.env        # then fill in MONGODB_URI, S3_*, JWT_SECRET, OPENAI_API_KEY
cp frontend/.env.example frontend/.env      # the default (BACKEND_URL=http://localhost:4000) is fine locally
npm run dev                                 # starts the API on :4000 and the app on :3000
```

Open http://localhost:3000, sign up, open the vault and drop in a document. It shows **Processing**, then **Ready** with a summary and suggested questions. Then ask something.

You don't need to create the vector search index yourself: the API creates it at startup if it's missing (`npm --prefix backend run search-index` does it on its own). `npm run build && npm start` runs production builds. `npm run check` runs typecheck and lint for both apps.

### With Docker

```bash
cp backend/.env.example backend/.env        # fill in MONGODB_URI, S3_*, JWT_SECRET, OPENAI_API_KEY
docker compose up --build                   # or: npm run docker:up (detached), npm run docker:logs, npm run docker:down
```

Open http://localhost:3000. Two containers run:
- **frontend** (Next.js, standalone server) on port 3000. Set `FRONTEND_PORT=8080` to use another port.
- **backend** (API and ingestion worker). It isn't published: the browser only talks to the frontend, which forwards `/api`.

Secrets are read from `backend/.env` when the containers start. They are never copied into an image, and `.dockerignore` keeps `.env` out of the build. Both images run as a non-root user and have health checks; the frontend starts once the API reports healthy.

**Fully local database:** to run without Atlas, use `docker compose --profile local-db up --build`, with `MONGODB_URI=mongodb://mongodb:27017/doclens?directConnection=true` in `backend/.env`. This starts MongoDB's Atlas local image, which supports vector search and transactions.

**HTTPS:** the frontend image is built for plain `http://localhost`. Behind HTTPS, build it with `HTTPS_ONLY=true` (a build argument in `docker-compose.yml`).

### Settings worth knowing

All are in `backend/.env.example` and `frontend/.env.example`, with comments.

| Setting | Where | What it does |
|---|---|---|
| `MONGODB_URI`, `S3_*`, `JWT_SECRET`, `OPENAI_API_KEY` | backend | Required. The app refuses to start if one is missing or malformed. |
| `RAG_MIN_SCORE` | backend | The relevance threshold. Below it, the answer is "Not found in your documents" and no model is called. |
| `INGESTION_WORKER_ENABLED` | backend | Turns the background processing worker off (the API tests do this). |
| `COOKIE_SECURE` | backend | Marks the session cookie `Secure`. Defaults to on in production. Browsers accept `Secure` cookies on `http://localhost`, so the Docker setup works without changing it; set it to `false` only when serving plain HTTP from another host. |
| `MONGODB_URI_TEST` | backend | A separate, disposable database for the API tests. |
| `BACKEND_URL` | frontend | Where the Next.js server forwards `/api`. Built into the app at build time. |
| `HTTPS_ONLY` | frontend | Adds `upgrade-insecure-requests` to the security policy. Turn it on only when the site is served over HTTPS. |

### Tests

Testing the parts that need real model calls (answers, versions, injection, the evaluation questions) was left until the end of the build. See [What isn't built](#what-isnt-built).

- **API tests:** `npm --prefix backend test`. These need `MONGODB_URI_TEST`, a separate, disposable database; the config refuses to run without it, or if it is the same database as `MONGODB_URI`. They start their own API on port 4100 with the ingestion worker off, so they never call a model. They do use the real bucket, and every test deletes what it uploads.
- **Browser tests:** `npm --prefix frontend run test:e2e` (Playwright).

---

## How it works

```
Browser ──/api/*──▶ Next.js (same origin) ──rewrite──▶ Express API ──▶ MongoDB Atlas (records, chunks + vectors)
                                                          │      └────▶ R2 (the files, one folder per user)
                                                          └─ in-process worker ──▶ OpenAI (read pages, embed, summarize)
```

### Upload

Accepted: **PDF, Word (.docx, .doc), Excel (.xlsx, .xls), OpenDocument spreadsheets (.ods), CSV, TSV, PowerPoint (.pptx), text (.txt) and Markdown (.md)**. When a file is uploaded, the API only stores it and creates the records. It does not process it during the request:

1. It checks the file against a 25 MB limit, and checks that its bytes match its extension: a PDF header, a Word/Excel/PowerPoint archive with the right inner parts, an old Office file, or plain text. A renamed file is refused. An Office archive that would expand past 300 MB (a "zip bomb") is refused before anything opens it.
2. It stores the file in R2 at `users/<userCode>/documents/<id>/<uuid>.<ext>`. The path is built from generated ids only, never the user's file name.
3. In one transaction it writes the document, version 1, and a processing job.

### Ingestion: long PDFs full of tables

A worker in the same process picks up one job at a time, retries failures with back-off, and resumes interrupted work after a restart. For each version it:

1. **Reads the document into Markdown.**
   - **PDFs** are split into batches of 4 pages, and an OpenAI vision model transcribes each batch to Markdown, page by page.
   - **Word** (.docx) is converted with its headings, lists and tables intact, and cut into sections at its headings. Old .doc files give plain text only, so their table cells are kept apart with separators.
   - **Spreadsheets** (Excel, OpenDocument, CSV, TSV) become Markdown tables, one sheet at a time, in blocks of 25 rows. Each block repeats the header row, so values never lose their column names. Values are read as Excel displays them, without evaluating formulas.
   - **PowerPoint** becomes one unit per slide, in presentation order, with its title, text and tables.
   - **Text and Markdown** are cut into sections at their headings, or into similar-sized parts when they have none.
   - Every format except PDF is read directly, with no model call, so it is fast, cheap and exact. Citations name the place: "p. 4", "Sheet “Payments”, rows 27–51", "Slide 6" or "Section “Termination”".
   - Tables come out as Markdown tables, so every value stays next to its column header.
   - Scanned pages are read the same way as digital ones.
   - A file that is encrypted, unreadable, too large (a PDF over 300 pages, or more than about 1.5 million characters of text), or has no readable text fails with a reason the user can see.
2. **Chunks the text** along headings. A table is never split mid-row. A table too large for one chunk is split by rows, with its header repeated in each part. Every chunk keeps its page range and its heading.
3. **Embeds each chunk** (`text-embedding-3-small`) together with the document name and heading, so a row like "Total: 4,210" still carries its context. Chunks are stored **inactive**.
4. **Summarizes the document** and suggests questions about it. If the summary fails, the document is still usable without one.
5. **Activates the version** in one transaction. The new chunks become searchable, the previous version's chunks are deleted, and the document points at the new version.

### Answering a question

Answering runs as a small LangGraph graph:

1. **Understand.** One short model call works out what kind of message this is:
   - A question about the documents (it also rewrites follow-ups such as "and the second one?" into a standalone search).
   - A question about the vault itself, such as "what documents do I have?". The reply is built from the vault's own records, not written by the model.
   - Small talk. The reply is never allowed to state anything from the documents.
2. **Retrieve.** `$vectorSearch` over chunks, with `userId` and `active: true` as filters **inside** the index query. Nothing is fetched first and filtered afterwards.
3. **Refuse early.** If no chunk scores above `RAG_MIN_SCORE`, the answer is "Not found in your documents" and **the model is never called**.
4. **Generate.** The model gets only the retrieved passages. They are numbered and fenced as untrusted data. The model must cite `[n]` for every claim, or reply exactly `NOT_FOUND`. The answer streams to the browser over Server-Sent Events.
5. **Verify.** The answer is checked once it is complete, before it is saved:
   - No citations, or a citation number that wasn't among the sources, marks the answer **failed**.
   - Otherwise each citation is attached with the document name, version, pages and a snippet of the actual chunk text.
   - The saved message is this checked result, not the streamed text.

### Versions

"Upload new version" creates version N+1, while version N stays active and answerable. When N+1 is ready, the activation transaction swaps them, so search can never see both versions, or neither. If N+1 fails, version N stays active, and the user sees why N+1 failed. Citations show which version they came from.

### Deletion

**A document:**
1. Its stored files are deleted first. If that fails, nothing else changes and the delete can be retried.
2. One transaction then removes the document, all its versions, chunks and embeddings, and pending jobs.
3. In the same transaction, chat answers that cited it are redacted: they show "source deleted" with no content.

**An account** (password required):
1. Every session is revoked.
2. The user's whole storage folder is deleted.
3. One transaction removes every document, version, chunk, job, conversation and the user.

### Privacy: who can see what

- Every query in every repository takes `userId` and filters by it; an id belonging to another user returns 404. The `userId` comes only from the signed session token.
- The session is an httpOnly, SameSite cookie. The browser reaches the API through the same-origin proxy, so CORS stays closed. Mutations must be JSON or multipart, which blocks CSRF.
- Nothing is shared between users. There is no answer cache, and chunks or embeddings are never reused, even when two users upload the same file.
- Isolation is enforced by the data layer, never by the model. The model only ever receives the asking user's passages, so there is nothing of anyone else's for it to leak.

---

## Decisions and trade-offs

| Decision | Why | What it costs |
|---|---|---|
| **A vision model reads every page**, instead of a text extractor | Text extractors scramble tables (values lose their headers) and return nothing for scans. Reading pages as images keeps tables intact and handles scans with no separate OCR path. | Slower and more expensive to process: about one model call per 4 pages. A transcription mistake becomes a source. |
| **Refuse below a relevance threshold, then verify citations** | "A wrong answer is worse than no answer." Two gates: weak retrieval never reaches the model, and an answer without valid citations is never shown as valid. | Some answerable questions get "Not found", especially when the wording is far from the document's. `RAG_MIN_SCORE` is tunable. |
| **Version swap in one transaction** | "I can't have answers coming from the old one": search sees exactly one version, always. | Needs a replica set (Atlas provides it). |
| **Atlas Vector Search with `userId` as a filter in the index** | Vectors live with the data, and isolation happens inside the search, not after it. | Ties us to Atlas or the Atlas local image. |
| **Worker in the API process, with a persistent job queue in MongoDB** | One command to run, no Redis, and jobs survive restarts and retry. | One job at a time. A burst of large uploads queues up, and processing competes with the API for CPU. |
| **No app-level file encryption** | "Nobody else" means other users. Files sit in a private bucket that only the server can read; encryption at rest is the provider's. Encrypting in the app would protect nothing from the server, which has to read the files anyway. | The server and the model provider read document text (see risks). |
| **Vault questions answered from records, not by the model** | "What documents do I have?" has an exact answer, so a model could only make it worse. | Fixed wording. |
| **An extra "understand" step on every message** | Handles small talk and follow-ups ("what about the second one?") without polluting the search. | About one extra second before the first word appears. |
| **PDFs read by a vision model; every other format read directly** | Office and text files already hold their text and table structure, so reading them directly is exact and needs no model call. Only PDFs (which may be scans) need the vision model. | Non-PDF files have no pages: citations name a sheet and rows, a slide or a section instead, and the preview shows the cited passage with a download rather than a page view. Old .doc files lose their table structure. Images inside Word or PowerPoint files are not read. |

---

## What isn't built

- **Cross-document questions** such as "any action items coming up for me?". One search for an abstract question doesn't match concrete lines like "Payment due 15 Jan", so these often come back "Not found". The planned fix: search several ways per question, and tell the model today's date.
- **Running the full test suite.**
  - The cross-user, account-deletion and document API tests are written but haven't been run since the latest changes.
  - The evaluation set isn't built yet: answerable, unanswerable, table, version and planted-instruction questions over documents we haven't seen.
  - The browser tests haven't been updated for versions and chat.
- **Deployment.** It runs with one command (`npm run dev`, or `docker compose up --build`) and the images are ready to deploy, but there is no hosted URL.
- **Some file types:** images, old PowerPoint (.ppt), RTF, OpenDocument text (.odt), HTML and email files. Images inside Word and PowerPoint files, and speaker notes, are not read either.
- **Exact-quote checking.** Citations are checked against the sources the model was given, and the snippet shown is the source's own text. Whether the specific sentence the model wrote is supported by that passage is not checked mechanically.
- **Sharing, teams and data export.**
- **Scaling processing:** a separate worker process, or more than one job at a time.

---

## Biggest risks

1. **The server and the model provider read document text.** OpenAI sees every page we transcribe and every passage we answer from.
   - Requests set `store: false`.
   - Under OpenAI's API terms, API data is not used for training by default. It may be kept for a limited time for abuse monitoring unless the organisation has zero data retention.
   - A user who needs "nobody outside my company reads this" would need a self-hosted model.
2. **A confident wrong answer that passes verification.** The model can cite the right passage and still misread it, for example the wrong row of a table. Citations make this checkable, but nothing checks it automatically.
3. **A transcription error becomes the source of truth.** If the vision model misreads a number, answers repeat it, with a citation to the right page. The page preview helps the user spot it.
4. **Prompt injection from documents written by others.** Instructions inside a document are fenced as data, and the model has no tools and sees only this user's passages, so the damage is limited to that user's own answer. A document could still try to steer that answer.
5. **Over-refusing.** The relevance threshold is a single number. Set too high, useful answers become "Not found"; too low, weak passages reach the model. It needs tuning on real documents.
6. **Cost and throughput.** Reading pages with a vision model costs real money per page, and the worker handles one document at a time.

---

## How the AI was set up, and where it was wrong

The project was built with Claude Code. [`backend/CLAUDE.md`](backend/CLAUDE.md) and [`frontend/CLAUDE.md`](frontend/CLAUDE.md) set out the rules it worked under:
- folder structure and layer boundaries, with a 500-line file limit;
- reuse before writing anything new;
- tenant isolation as a rule of every repository function;
- the grounded-answer and citation rules;
- prompt-injection handling and "delete means gone";
- the test suites every change must keep passing.

[`AI_NOTES.md`](AI_NOTES.md) logs every time the AI got something wrong: what it did, how it was caught, and the fix. The one we'd point to first is **#4: the test run went to the real database**:
- The AI started a test API while the developer's own dev server was using the same port. The test config's `reuseExistingServer: true` sent the whole run to the dev server and the real Atlas database.
- It was caught because a test got a 401 right after a successful signup. The rate-limit headers showed the dev server's limit, not the test server's.
- The fix makes it impossible by construction: tests always start their own API on their own port, refuse to reuse a running server, and refuse to run unless the test database is set and differs from the real one.
