# CareerPulse — Production Readiness Audit

**Date:** 28 Nov 2026 · **Commit:** `ee473ac` (Update template style) · **Stack:** Next.js 15.5.14, NextAuth v5 (JWT), Drizzle + Postgres, Anthropic (Haiku 4.5), Paddle, Puppeteer

## Verdict: NOT ready for production

The architecture is sound. Ownership scoping is consistent, credit reservation uses row locks, the Paddle webhook verifies signatures and is idempotent, and nginx overwrites `X-Forwarded-For`. But there are **4 blockers** (any one is enough for an outsider to get admin, forge sessions, or create free credits/Pro) and a framework with known critical CVEs. I estimate **2–4 focused days** to fix the blockers and high items. After that it's fine for a soft launch.

---

## 🔴 Blockers (fix before any public traffic)

### B1. Super-admin takeover via unverified registration
`lib/auth/index.ts → registerWithCredentials` sets `role: 'super_admin'` when the email is in `SUPER_ADMIN_EMAILS`, and **there is no email verification**. If the admin email hasn't been registered with a password yet, anyone can register it and get full admin (users, credits, plans, promo codes).
Related: Google has `allowDangerousEmailAccountLinking: true`. An attacker can pre-register `victim@gmail.com` with a password. When the real user later signs in with Google, they land in the *attacker-controlled* account, and the attacker keeps password access (classic pre-account hijack).
**Fix:** require email verification before credential login works. Only grant `super_admin` when `email_verified` is set (or seed the admin by DB/CLI, not by email match). Remove `allowDangerousEmailAccountLinking`, or only link when the existing account is verified.

### B2. Promo-code exploits create unlimited credits and permanent Pro
`app/api/promo/apply/route.ts` + `lib/db/repositories/promo.ts`
- `findByCode` uses `ilike(code, userInput)`, so **user input is a LIKE pattern**. Entering `%` matches any promo code, including secret/high-value ones.
- "Already used" only compares against `profiles.promo_code_used`, a **single text column** that gets overwritten. Redeeming A → B → A → B… re-grants bonus credits forever.
- Validate → grant → `redeem()` runs with **no transaction or lock**. N parallel requests = N grants, and `max_redemptions` gets overshot.
- `grants_plan` sets Pro with `subscription_expires_at: null`, which means permanent Pro.
- No rate limit, so codes can be brute-forced.
**Fix:** exact match (`eq(lower(code), lower(input))`). Add a `promo_redemptions(user_id, promo_id)` table with a UNIQUE constraint. Do everything in one transaction with a conditional `UPDATE … WHERE redemption_count < max_redemptions RETURNING`. Give plan grants an expiry. Rate-limit the route.

### B3. Auth secrets look like placeholders, and secret hygiene is poor
- `AUTH_SECRET` / `JWT_SECRET` in both `.env.local` and `.env.prod` are 33-char values that look like a "change-me…" placeholder, and **prod and dev share them**. If that value is live, anyone who knows it can mint a NextAuth JWT for any user ID. User IDs are publicly exposed in `/api/files/cv-photos/{userId}/…` URLs and in the cover-letter share response. The same secret also signs file-download URLs.
- **A GitHub personal access token is embedded in the git remote URL** (`.git/config`, `https://ghp_…@github.com/...`). It isn't in the repo itself, but it sits in plain text on disk and in any copy of the folder.
- `dev.log` is **tracked in git** and contains a login URL with an email and password in the query string (see H1).
- Prod and dev share the same Anthropic key and Google OAuth client secret.
**Fix:** revoke the GitHub PAT now and switch the remote to SSH or a credential helper. Generate new `AUTH_SECRET` (`openssl rand -base64 48`) separately for dev and prod. Rotate the Anthropic, Google and Paddle secrets. `git rm --cached dev.log`, change that password, and purge it from history if the repo is or was public. Use a separate Anthropic key with a monthly spend cap for prod.

### B4. Next.js 15.5.14 has critical and high CVEs
`npm audit`: 1 critical, 15 high. Next itself has **unauthenticated RCE in the Image Optimization API** (AVIF/SVG), several **middleware/proxy auth bypasses** (your page protection lives in `middleware.ts`), SSRF, and cache poisoning that can cause cross-user content substitution on self-hosted setups. Also: `@xmldom/xmldom` (pulled in by mammoth, which parses user DOCX uploads: DoS/injection) and `puppeteer`/`ws`/`tar` chains.
**Fix:** upgrade `next` to ≥ 15.5.29 (non-breaking) and `npm audit fix`, then upgrade puppeteer to fix the remaining chains.

---

## 🟠 High

| # | Issue | Where | Fix |
|---|---|---|---|
| H1 | Login form has no `method="post"`. If submitted before JS hydrates, the browser sends a **GET with email and password in the URL**, which then lands in nginx logs, browser history and Referer. That's already happened (dev.log). | `app/(auth)/login/login-form.tsx` | Add `method="post"` plus a no-JS-safe action, or disable submit until hydrated |
| H2 | **Free-credit farming.** 50 credits on every unverified signup, a register limit of 10/min/IP (in-memory), and no CAPTCHA. A script can mint thousands of accounts and drain your Anthropic budget. | `grantInitialCredits`, `/api/auth/register` | Grant credits only after email verification. Add Turnstile/hCaptcha. Set a daily global cap on free-tier AI spend |
| H3 | **Public `/api/health` calls Anthropic on every hit** and reveals model, backend and config state. Any uptime bot or attacker hitting it burns API calls. | `app/api/health/route.ts` | Make the deep check admin-only or token-protected, cache it for 60s, and keep only `/api/health/live` public |
| H4 | `/api/ai` `cv_rewrite`: AI is called with `skipBilling` **before checking the balance**, and can retry a 2nd time. A user with 0 credits still gets 1–2 free calls per request (rate limit 10/min = up to ~1,200 free calls/hr per account). No input length cap. | `app/api/ai/route.ts` ~L241-310 | Use `withCreditBilling` (reserve first) like everything else, and cap payload lengths |
| H5 | **No input size caps** on JD / cover letter / CV text in `generate`, `jobs/analyze`, `cover-letter/enhance`, `cover-letter/score-ats`, and the interview routes. `enhance` and `score-ats` also have **no rate limit**. Cost is credit-billed, but very large prompts drive latency, 60s timeouts and tail cost. | those routes | Validate every body (zod) with max lengths (e.g. JD ≤ 20k chars) and add `rateLimitHit` to every AI route |
| H6 | **Blind SSRF from Puppeteer.** Server-side Chromium runs with `--no-sandbox`, `setContent()` of user-controlled HTML (photo URL, links) and no request interception. It will fetch internal hosts / cloud metadata. | `src/services/pdfRenderer.ts` | `page.setRequestInterception(true)`: allow only `data:`, your own origin and fonts.googleapis/gstatic, block the rest |
| H7 | Interview audio upload: **no size/type check, no rate limit, no Pro check**, and `session_id` goes unvalidated into the storage path (`../` can step into another user's folder). That opens the door to disk-fill DoS. | `app/api/interview/audio/route.ts` | Validate the UUID, cap size (e.g. 5MB), check MIME/magic bytes, rate-limit, add per-user storage quotas |

## 🟡 Medium / Low

- **No CSP and no HSTS** (HSTS is commented out in the nginx example). Add a CSP, at least `frame-ancestors`, `object-src 'none'` and script-src for Paddle/Google.
- **User enumeration:** register returns "Email already registered". The login rate limit is per-email only (no per-IP limit), so credential stuffing across many emails goes unthrottled.
- **In-memory rate limiter and JD monthly limit:** these reset on every restart/deploy and don't work across multiple instances. `lib/jd-monthly-limit.ts` and the whole `lib/quotas/*` module are **dead code** (never called), so quotas you think exist are not enforced.
- **Cover-letter share** (`/api/cover-letters/share/[token]`) returns the full DB row (user_id, applicant phone/email, token counts). The server never generates share tokens; users can set any `share_token` via PATCH (mass assignment). Return a whitelisted projection and generate tokens server-side.
- `PATCH /api/cover-letters/[id]` accepts any column except id/user_id/created_at (e.g. `ats_score`, `generation_model`, `share_token`). Whitelist the fields.
- Anthropic retry waits **30s × up to 3** on 429s while `maxDuration = 60`. Requests get killed mid-retry and hold reservations. Use 1–3s exponential backoff.
- If `ANTHROPIC_MODEL` is ever unset, the code falls back to **Sonnet**, but the credit formula is calibrated to Haiku (Sonnet costs 3×). Make the fallback Haiku, or make the credit rule model-aware.
- Orphaned credit reservations (process crash between reserve and settle) are never swept. Add a cron to release reservations older than ~10 minutes.
- Signed-URL HMAC compared with `!==` (not timing-safe). Minor; use `crypto.timingSafeEqual`.

---

## 🗄️ Database schema & relationships

**Good:** every user table cascades from `profiles`. Ownership is enforced in every repo query (`AND user_id = ?`), with no IDOR found across the ~25 `[id]` routes checked. Credit balance updates use row locks in transactions. Interview tables are well indexed.

**Issues:**
1. **`job_ids uuid[]` on `cvs` and `cover_letters` has no referential integrity.** Deleting a job leaves dangling IDs, and nothing stops linking another user's job ID. Replace with join tables `cv_jobs(cv_id, job_id)` / `cover_letter_jobs` with FKs + `ON DELETE CASCADE`, or at minimum validate ownership on write and clean up on job delete.
2. **Two schema sources of truth.** `lib/db/schema.ts` (Drizzle) doesn't declare the indexes that `db/schema.sql` creates (`idx_cvs_user_id_created_at`, GIN on `job_ids`, `idx_jobs_user_id`, …). Running `drizzle-kit push/generate` would drop them. Pick one source (Drizzle migrations recommended) and declare all indexes there.
3. **Two migration runners.** `migrate-runtime.mjs` tracks `schema_migrations`, while `npm run db:migrate` (`scripts/migrate.ts`) re-runs every file each time. Migration 044 does `UPDATE system_settings SET initial_free_credits = 50`, so every manual run **silently resets** whatever the admin configured. Delete `migrate.ts`/`migrate-interview.ts` and use the tracked runner only.
4. **`users` vs `profiles` duplicate `email`**, both UNIQUE. They can drift (e.g. an email change updates one table). Keep email in `users` only.
5. **Promo redemptions have no table** (see B2), so per-user uniqueness can't be enforced.
6. Missing indexes: `interview_quiz_attempts(user_id)`, `credit_transactions(reference_id)`, and `promo_codes(lower(code))` once you switch to exact match.
7. Missing DB-level guards: `CHECK (balance >= 0)` on `credit_balances` (the code checks, but the DB should too), and no CHECK on `credit_transactions.type` / `jobs.priority`.
8. `credit_transactions.ai_usage_id` and `ai_usage_events.related_id` have no FK (acceptable for logs, but document it).

## 🔁 Database overuse / uncontrolled querying

No runaway client-side search was found: React Query uses `staleTime` of 5 minutes and no window-focus refetch, admin search is debounced, and autosave is debounced. The problem is server-side: **"load everything, filter in JS."**

1. **`listByUser()` is called in 26 places and always does `SELECT *` with no LIMIT.** For `cvs` that pulls ~15 JSONB columns (experience, projects, …) for every CV the user has, *including archived*, just to find one row or a name.
   - `lib/jobs-linked.ts → fetchLinkedDocumentsForJobs` loads **all CVs + all cover letters (full content)** on every `/api/jobs` list and every `/api/jobs/[id]` GET, ignoring the GIN index on `job_ids` that already exists. Use `WHERE job_ids && $ids` and select only `id, name, created_at, job_ids`.
   - `/api/cv` does `pickLatest(listByUser(...))` 3×, although `getLatestGeneral()` (`ORDER BY … LIMIT 1`) already exists.
   - `/api/jobs/[id]` DELETE, `/api/generate`, `/api/export`, `cover-letter/preview-html`, `extract` and `interview/orchestrator` all load every CV to pick one.
   - **Fix:** add `listSummariesByUser()` (narrow columns), `getLinkedToJobs()` (GIN), and pagination (`limit/offset` or a cursor) on `/api/cvs`, `/api/jobs`, `/api/cover-letters` and `/api/payments`.
2. **N+1:** `interviewRepo.listAnswersForSession` runs 2 queries per question (latest answer + evaluation), so a 10-question report = 21 queries. Replace with one query (`DISTINCT ON (question_id)` + LEFT JOIN evaluations).
3. **Per-request auth overhead:** every API call runs `auth()` (JWT decode) and then `users.findById` (one DB hit). Interview routes add `profiles.getById` + feature-access lookups, which comes to 3–4 queries before any work. Fine at small scale. Later, cache `is_active`/role in the JWT with a short re-validation window.
4. **Interview polling:** `useInterviewProfile` polls every 3s while status is `analyzing`, with up to 8 retries on 5xx. Each poll runs the full `getProfileDashboard`. Add a lightweight `/status` endpoint, or back off to 5–10s.
5. Deletes in loops (`/api/cv` L98-104: `remove()` per row). Use a single `DELETE … WHERE id = ANY($1)`.

---

## 🤖 AI overuse summary

| Control | Status |
|---|---|
| Pre-call credit reservation (row-locked) | ✅ in gateway (`withCreditBilling`) |
| Bypass path | ❌ `/api/ai` cv_rewrite (`skipBilling` → post-charge) |
| Per-user rate limit | ⚠️ 10/min on ~half the AI routes, in-memory only. Missing on enhance, score-ats |
| Input size caps | ❌ only CV extract (60k chars) and interview prep answers |
| Monthly quotas | ❌ module exists but is never called |
| Signup abuse protection | ❌ no email verification, no CAPTCHA, free credits on signup |
| Global spend kill-switch | ❌ none. Set an Anthropic console spend limit + a daily `SUM(usd_cost)` circuit breaker |
| Health check burning tokens | ❌ public `/api/health` |
| Model / credit calibration | ✅ Haiku in env, ⚠️ Sonnet fallback in code |

---

## Recommended fix order

1. **Today:** revoke the GitHub PAT; rotate AUTH_SECRET/JWT_SECRET (separate for dev and prod), Anthropic, Google and Paddle secrets; untrack `dev.log`.
2. **Blockers:** B1 (email verification + admin seeding), B2 (promo rewrite), B4 (`next@15.5.29+`, `npm audit fix`).
3. **High:** H1–H7.
4. **DB:** narrow/paginated queries + GIN-based job linking, fix the N+1, single migration runner, Drizzle index parity.
5. **Before scaling to more than one instance:** Redis-backed rate limits and quotas, CSP/HSTS, reservation sweeper cron.

### Not verified in this pass
- The unit tests couldn't run in the audit environment: `node_modules` was installed on macOS, so the native rollup binary is missing. Run `npm test` locally.
- No live penetration test; findings come from static code review. Paddle price→grant mapping was only spot-checked.
- Whether the GitHub repo is public. If it is, treat everything ever committed (`dev.log`, `.env.production`) as leaked.
