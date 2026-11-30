# CareCircle

A little coordination. A lot of care.

CareCircle is a private family workspace for everyday responsibilities: shared tasks, appointments, transportation, coordination updates, and a neutral view of the week. It helps families notice gaps that disappear in group chats and calendars.

**Live app:** [carecircle-plum.vercel.app](https://carecircle-plum.vercel.app) · [Fictional demo](https://carecircle-plum.vercel.app/demo) · [Private GitHub repository](https://github.com/HappyMan12321/carecircle). The production build and public/private-route smoke checks pass. Supabase is connected with all 11 application tables protected by RLS. Email/password sign-up supports immediate access with Supabase Confirm email temporarily disabled; Brevo SMTP and confirmation/recovery templates remain available. The user confirmed email verification, sign-in, password recovery, membership, shared tasks, transportation gaps, and workload updates. The hosted two-user test requires a separate disposable Supabase project.

[![CI](https://github.com/HappyMan12321/carecircle/actions/workflows/ci.yml/badge.svg)](https://github.com/HappyMan12321/carecircle/actions/workflows/ci.yml)

## Run locally

Requirements: Node.js 24, npm, a Supabase PostgreSQL 17 project for private accounts. The landing page and **explicitly fictional** `/demo` work without credentials.

```sh
npm ci
cp .env.example .env.local
npm run dev
```

Open <http://localhost:3000> or <http://localhost:3000/demo>. The demo uses browser storage under `carecircle-demo-v1`; it never sends demo records to Supabase. Private routes never fall back to fictional data.

## Care planner design

The date-led overview puts open help requests before the shared daily agenda, with direct week links and a neutral view of each member’s responsibilities. Task views have persistent Active, Mine, Unassigned and Completed tabs. Forest navigation, larger readable controls and divided rows carry through calendar, profiles, settings and account screens. The public homepage shows the actual fictional demo. Research and decisions are in `docs/ui-redesign-notes.txt`.

## Feature checklist

- [x] Responsive landing page, dashboard, tasks, appointments, family, activity, and settings
- [x] Email/password registration, verification callback, login/logout, password recovery
- [x] Server-validated sessions, cookie refresh proxy, protected pages, consistent errors
- [x] Private circles, recipient preferred name, multiple memberships, secure expiring invitation links
- [x] Owner/member controls, same-circle assignment constraints, only-owner leave prevention
- [x] Task creation, claiming, reassignment, acknowledgment, help requests, completion, reopening, filters, deletion
- [x] Private attachment previews (PDF, images, text), downloads, and owner-only confirmed removal
- [x] Daily/weekly recurrence with persisted occurrence completion records
- [x] Appointments, notes, responsible members, transportation claims and gap detection
- [x] Six deterministic gap rules, weekly workload from persisted rows, immutable activity
- [x] In-app notifications, read state, reminder preference
- [x] Server-only optional AI suggestion adapter; deterministic facts and fallback always available
- [x] Unit/API tests, executable PostgreSQL authorization tests, demo browser flows, hosted two-user test
- [x] GitHub Actions, deployment configuration, migration and security documentation
- [x] Hosted Supabase schema, RLS, public connection settings and exact production Auth URLs
- [x] Custom SMTP sender and token-hash confirmation/recovery templates
- [x] User-reported password recovery and manual family workflow verification
- [x] Private GitHub repository and authenticated Git remote
- [ ] Branch protection (account-level configuration)
- [x] Vercel project connection and production deployment
- [x] CI-gated production deployment configured, with PR previews and staged runtime checks
- [x] Corrected staged production-release workflow verified end to end

## UI/UX foundations

Task completion attachments support private previews for PDFs, images and text. PDF pages render inside the app using PDF.js, with Previous/Next controls and readable page text; PDF worker/font assets are self-hosted and prepared automatically during install/build. Only circle owners see Remove, and the API plus Storage policy enforce that restriction. Download remains available.

Circle owners can delete a task directly from its details or edit view. Confirmation names the task, explains the loss of completion history and attachment access, and warns that recurring tasks stop repeating. Members cannot delete tasks; the server and existing database policy enforce ownership.

Password fields start hidden and have an accessible Show/Hide control. Dashboard cards open URL-backed Today, Unassigned, or Rides needed filters, including after reload/back navigation. Task text and controls are larger, narrow screens use readable responsibility cards, and quick-action errors remain inside their dialog with the draft intact.

Invitations retain their return destination through registration, sign-in, and email confirmation. A strictly validated invitation navigation hint is carried in the user's Auth metadata so confirmation can open in another browser; it is cleared after acceptance or decline. The hint never authorizes membership: matching-email, expiry, one-use and circle authorization checks still apply. With Confirm email disabled, that email is self-asserted, not proof of inbox ownership; share invitation links only with the intended recipient. Recovery links always continue to password reset.

For isolated local browser checks, `PLAYWRIGHT_PORT=3001 npm run test:e2e -- e2e/demo.spec.ts` uses a separate port. Set `PLAYWRIGHT_CHANNEL=chrome` to use an already-installed official Chrome browser; CI uses Playwright's bundled Chromium.

## Stack and architecture

TypeScript, Next.js 16 App Router, React 19, Tailwind CSS 4 with custom design styles, Supabase Auth and PostgreSQL, Zod, Vitest 5, Playwright, npm. Next.js 16 no longer supplies `next lint`; the `lint` script uses the supported ESLint CLI. The production build uses webpack for reproducibility.

```text
Browser → Next.js Route Handler → Zod + authenticated service → Supabase (user JWT)
                                                                ↓
                                               PostgreSQL RLS + constraints + triggers
```

- `src/components`: focused interface components and forms.
- `src/features`: permissions, deterministic rules, circle data loading, isolated demo.
- `src/services`: authenticated application workflows and optional external summary adapter.
- `src/lib`: validation, errors, database sessions, API client.
- `supabase/migrations`: reproducible schema, RLS, transaction functions and activity triggers.
- `src/tests`: unit/API tests and actual migration tests in embedded PostgreSQL (PGlite).
- `e2e`: browser demo and optional real Supabase workflows.

See [architecture and schema](docs/architecture.md), [API reference](docs/api.md), [security notes](SECURITY.md), and [deployment guide](docs/deployment.md).

## Environment

| Variable                               | Purpose                                                  |
| -------------------------------------- | -------------------------------------------------------- |
| `NEXT_PUBLIC_SUPABASE_URL`             | Supabase project URL; safe public configuration          |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Publishable/anon key; RLS remains mandatory              |
| `NEXT_PUBLIC_APP_URL`                  | Canonical origin, e.g. `https://carecircle.example.com`  |
| `AI_SUMMARY_ENABLED`                   | `false` by default; enables optional external suggestion |
| `OPENAI_API_KEY`                       | Optional server-only provider credential                 |
| `AI_MODEL`                             | Adapter model, default `gpt-4.1-mini`                    |
| `TEST_SUPABASE_URL`                    | Dedicated disposable integration-test project            |
| `TEST_SUPABASE_ANON_KEY`               | Test project's public key, for CI mapping                |
| `TEST_SUPABASE_SERVICE_ROLE_KEY`       | Test process only; fake-account creation/cleanup         |
| `E2E_SUPABASE`                         | `true` explicitly enables live browser tests             |

The application runtime does **not** need a service-role key. Never prefix server-only secrets with `NEXT_PUBLIC_`, and never commit `.env.local`.

## Supabase setup and migrations

1. Create a new Supabase PostgreSQL 17 project. Apply all files in `supabase/migrations/` in timestamp order in the SQL editor before creating accounts, or use the Supabase CLI:

   ```sh
   npx supabase login
   npx supabase link --project-ref YOUR_PROJECT_REF
   npx supabase db push
   ```

2. Enable email/password signups. **Confirm email** is temporarily off for immediate signup; re-enable it to restore inbox ownership verification. Set minimum password length to 10. Configure SMTP for production; local Supabase mail remains test-only. Configure Auth rate limits and optional CAPTCHA in the provider dashboard.
3. Set Auth Site URL to your canonical app origin. Add exact redirect URLs for `/auth/callback`, `/auth/callback?next=/reset-password`, and `/auth/confirm`, for localhost and approved deployment origins.
4. For robust email confirmation across browsers, set the confirmation email link template to `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=email`. For recovery use `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=recovery`. The PKCE callback is also implemented for the standard provider flow.
5. Copy the URL and **publishable** key into `.env.local`. Restart the app. Register a fictional account and create a circle. If Confirm email is enabled, complete the email confirmation first.
6. Create an invitation in **Your circle**, copy its link, and share it with the intended email owner. The link expires in 7 days. No email delivery service is required for invitations.

`supabase/config.toml` provides local ports and email-confirmation settings. With Docker and Supabase CLI installed, `npx supabase start` and `npx supabase db reset` create a local database. `seed.sql` is intentionally empty. Never run a database reset on production.

Apply migrations to staging first, run the authorization tests and hosted workflow, back up production, then apply reviewed forward migrations before deploying dependent code. Do not edit applied migrations. See [migration notes](supabase/migrations/README.md).

## Tests and checks

```sh
npm run format:check
npm run lint
npm run typecheck
npm test
npm run test:integration
npx playwright install chromium
npm run test:e2e
npm run build
npm audit --omit=dev
```

Database integration tests execute the **same SQL migration** in PGlite, a PostgreSQL runtime, with Supabase Auth schema/identity shims and real database roles/RLS. They cover anonymous users, the owner, a member, and an outsider. They do not emulate Supabase Auth or PostgREST; verify those with the hosted test as well.

To run the two-user hosted browser test, set the public app configuration to a dedicated disposable Supabase test project, set the `TEST_*` server credentials, and explicitly set `E2E_SUPABASE=true`. Apply migrations first and allow `http://localhost:3000` in Auth URLs. The test creates only fake `@example.test` users, confirms them through the test admin API, creates and accepts an invitation, claims/completes a task, closes a transportation gap, verifies workload, and cleans up. Never point it at production. Confirmation through the admin API is a test-only substitute for clicking a real email; real SMTP delivery still needs a manual staging check.

## CI and contribution workflow

`.github/workflows/ci.yml` runs on PRs and pushes to `main`: clean install, formatting, lint, types, units, database RLS tests, browser smoke/workflow checks, build, and production dependency audit. Failure artifacts contain fictional test data only. The optional live job runs when the repository variable `ENABLE_LIVE_TESTS=true` and the test-environment secrets are present. Secrets are not provided to fork PRs.

Use feature branches and pull requests. Require the **CI / checks** status, reviews, resolved conversations, and an up-to-date branch before merging to protected `main`; require **CI / live-workflows** once the test project is configured. Disable force pushes and direct pushes. See [CONTRIBUTING.md](CONTRIBUTING.md).

## Deployment

Preferred: Vercel. See [the complete Vercel and EC2 guide](docs/deployment.md). Build: `npm run build`; install: `npm ci`; start on Node: `npm start`. PR previews come from the Git integration. Direct Git production deploys on main are disabled by `vercel.json`; the production workflow deploys the exact successful CI commit when explicitly enabled with deployment secrets. Database changes require a separate reviewed migration step.

The verified production URL is [carecircle-plum.vercel.app](https://carecircle-plum.vercel.app). Vercel uses Node 24, `npm ci`, `npm run build`, the public Supabase URL/publishable key, the canonical app URL and `AI_SUMMARY_ENABLED=false`. The deployment token is restricted to this project, stored in the GitHub `production` environment, and must be renewed before January 17, 2027. No service-role or AI credential is deployed.

## Privacy, safety, and limitations

> CareCircle helps families coordinate everyday responsibilities. It does not provide medical advice or emergency monitoring. Contact qualified professionals or emergency services when appropriate.

Do not enter diagnoses, medication details, or other unnecessary medical information. There is no diagnosis, dosage guidance, treatment guidance, emergency monitoring, insurance processing, location tracking, or hospital integration. Workload counts are neutral and do not measure the full emotional or physical burden of caregiving.

- Notifications are generated when assignments/help/invitations change; deadline/appointment reminders refresh when the notification menu is opened. There is no unattended scheduler, push delivery, or email notification service.
- Recurrence advances one occurrence per completion, preserving missed occurrences. Daily and weekly intervals use fixed PostgreSQL timestamptz intervals; there are no custom recurrence rules or recipient timezone settings. Weekly workload uses Monday–Sunday UTC, labeled in the UI; dates/times otherwise display in the browser timezone.
- Activity initially displays the newest 100 records and can load older updates with a stable timestamp/ID cursor. Snapshots currently rely on Supabase's configured row limit (default 1,000); add pagination/server aggregates before a circle exceeds that limit.
- Circle deletion and ownership transfer are intentionally unavailable. The sole owner cannot leave. Task deletion is destructive and asks for confirmation; full retention/export workflows are future work. Settings provides a clearly scoped download of currently loaded circle data; attachments are downloaded separately.
- Visible workspaces refresh every 30 seconds and on return/reconnection, with a visible snapshot time and stale warning. Task and appointment edit forms use expected timestamps and conditional database updates to reject stale/concurrent overwrites. Claims and invitation acceptance are transactionally locked in PostgreSQL.
- AI is disabled by default. Only aggregate deterministic facts leave the server; no task titles, descriptions, names, diagnoses, or medication information is sent. AI may suggest a coordination discussion; facts always remain deterministic. No live provider call was made during verification.
- `npm audit --omit=dev` reported zero advisories at delivery. Five high advisory entries remain in the development-only Next ESLint → fast-glob → micromatch → braces chain; npm offers no compatible patched braces release. The affected tooling processes trusted repository patterns, never user input. Recheck and update when an upstream patch is available; do not force an incompatible Next ESLint downgrade.
- Provider-level abuse protection, retention policy, backups, monitoring, and a production security review remain deployment responsibilities.

## Screenshots

Fictional data only:

![CareCircle desktop dashboard](docs/screenshots/dashboard-desktop.png)

![CareCircle mobile dashboard](docs/screenshots/dashboard-mobile.png)

### Completion details and member profiles

Completing a task opens completion history with notes, private file uploads and a Mark incomplete action. Reopening updates workload counts, retains annotations, and restores the previous due date for an unchanged latest recurring occurrence. The Your circle page offers a small member profile with To do and Done tabs; completed work is attributed to the person who completed it. Text uses a larger consistent scale (14 px supporting labels, 16–18 px reading text). Files support PDF, JPG, PNG, WebP and plain text, up to 4 MB each; the fictional demo stores small files only in browser storage.

### Responsive pages and calendar

Calendar is available in the sidebar at `/circles/:id/calendar` (or `/demo?view=calendar`). Select a day to see completed tasks, tasks due and scheduled appointments, then open any event’s existing details. Completion dates use recorded completion times; undone completions and cancelled tasks are excluded. Repeating tasks show recorded completions plus their current next due occurrence, not invented future instances. Undated active tasks remain accessible below the agenda. Dates use the device’s local time zone; the selected day survives reload/back in the URL.

Shared responsive rules adapt text, grids, forms and task cards to available content/panel width. Avatar boxes use fixed square proportions and isolated initial styles. The responsive suite covers public and shared workspace pages at 320, 390, 768, 1024, 1440 and 1920 px, checks avatar centering and sidebar offsets, and exercises resize-in-place draft retention and wide task-column alignment.

### Everyday usability

Task and appointment details open as readable summaries with explicit edit actions. Unsaved edits warn before dialog close, app links and page unload; they are not persisted as durable drafts. Notifications are checked automatically while the app is visible and link to relevant responsibility lists; reminders are in-app only. Invitation metadata persists in Your circle; tokens remain hashed, so owners replace an existing link rather than recover its raw value. Upcoming/Past appointment views, an agenda-first narrow calendar, local-week workload, viewer-zone daily summaries, linked readable activity, and `/help` support daily use. Registration opens the dashboard (or pending invitation) immediately when Supabase returns a session, and provides confirmation/resend guidance if email verification is restored. The new-password form requires an authenticated session.
