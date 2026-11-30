# Verification — October 20, 2026

Verified locally with Node 24 and npm. Browser checks for this UI batch use an isolated development server at http://localhost:3001; the optimized production build is checked separately; `/demo` is explicitly fictional and stores changes only in the current browser.

| Check                                      | Result                                                                          |
| ------------------------------------------ | ------------------------------------------------------------------------------- |
| Prettier formatting                        | Passed                                                                          |
| ESLint                                     | Passed                                                                          |
| TypeScript                                 | Passed                                                                          |
| Vitest unit/API/summary tests              | 47 passed                                                                       |
| PostgreSQL migration/RLS integration tests | 22 passed                                                                       |
| Playwright local UI regression suite       | 26 passed; opt-in hosted suite not run                                          |
| Optimized Next.js production build         | Passed                                                                          |
| Production dependency audit                | Zero known vulnerabilities                                                      |
| Development dependency audit               | Five high advisory entries in the lint glob chain; no compatible patch reported |

Eight release-script regression checks also pass. New UI checks verify hidden-by-default password visibility without submission/value loss, URL-backed dashboard filters and reload/back behavior, invitation return links, failed quick actions retaining their dialog/draft, and 390px readability/hit areas.

The browser suite verifies task claiming/completion, transportation acceptance, coordination updates, persistence, task/appointment form saves, mobile navigation and viewport fit, public pages, health, and private-route redirects. Desktop/mobile screenshots are in `docs/screenshots`.

The database suite executes the actual migration in embedded PostgreSQL with anonymous, owner, member and outsider roles. It verifies circle isolation, invitation binding/expiry/decline/one-use, blocked privilege escalation, claims, recurring completion, provider constraints, immutable history, private notifications, idempotent reminders, sole-owner protection, self-leaving, member removal and privileged test cleanup.

## Hosted verification

- [Implementation PR #1](https://github.com/HappyMan12321/carecircle/pull/1) merged after successful GitHub-hosted CI. [Main CI run](https://github.com/HappyMan12321/carecircle/actions/runs/39196527985) passed.
- [Production deployment](https://vercel.com/care-circle4/carecircle/HkLc4aUxWDvtwXVqzPMmk6v1o9nq) reports Ready and serves [carecircle-plum.vercel.app](https://carecircle-plum.vercel.app) over HTTPS.
- Live `/`, `/demo`, `/login`, `/register` and `/api/health` return 200. The health response is `status: ok` without secrets. `/api/circles` returns 401, and `/dashboard` redirects unauthenticated visitors to sign-in. HTTPS HSTS and frame-denial headers are present.
- Supabase migration verification reports version `202610180001`, 11 application tables, 11 RLS-protected tables and 44 authorization policies. Anonymous PostgREST reads of circles, tasks and appointments return no rows.
- Auth email signups and email verification are enabled. The saved minimum password length is 10, and exact production redirect URLs and Site URL are configured.
- CI-gated deployment secrets are configured in the GitHub `production` environment. The first automated release completed its build and upload: [main CI](https://github.com/HappyMan12321/carecircle/actions/runs/39199972824), followed by [production deployment](https://github.com/HappyMan12321/carecircle/actions/runs/39200145053), both for commit `44edf11d88857ac351dac172439f67b6e4e80ad3`. The production environment permits only the `main` branch. A pull-request preview also completed successfully. The subsequent runtime check caught invalid public configuration: write-only Vercel values had become `[SENSITIVE]` placeholders in the prebuilt output. Production was restored to the verified previous build. Public settings were recreated as Config values; prebuild validation and staged health/authentication checks now guard promotion. The corrected workflow passed end to end in [release run 39321743316](https://github.com/HappyMan12321/carecircle/actions/runs/39321743316) for commit `74ada3c`, after [main CI](https://github.com/HappyMan12321/carecircle/actions/runs/39321427059). Subsequent live checks confirmed health HTTP 200 and unsigned private API HTTP 401. The current UI batch must pass the same gate before promotion.

**Manual user verification:** the user reported successful confirmation-email receipt and dashboard login, circle creation/membership, task claiming/completion with workload updates, transportation-gap resolution, and password recovery. Brevo SMTP and token-hash templates are saved. These manual reports are separate from automated tests.

**Not verified:** the opt-in automated hosted two-user suite, optional AI provider, or branch-protection configuration. A separate disposable test project is still required for the hosted suite. Cross-browser invitation continuation is covered by mocked Auth callback/service tests; no new real signup emails were sent by automated tests. The full UI/UX backlog remains open beyond this first batch.

The source archive excludes dependencies, build output, environment secrets, and generated browser reports. The repository remains private. Use a disposable Supabase project and fictional accounts for the opt-in hosted two-user test.

## Completion and profile update

Local checks pass for completion notes, browser-only demo file upload/persistence, reopening, member To do/Done profiles and larger text. The database suite executes both new migrations (Storage policies against a minimal Storage schema), verifies owner/assignee notes, outsider denial, completion undo and recurring-date restoration/conflict protection. API tests verify sign-in and origin enforcement for files. Unit tests verify safe filenames/types/sizes and undo-aware workload counts. Production build passes.

The two forward migrations (`202610190001`, `202610190002`) were applied together in a transaction through the CareCircle Supabase SQL editor and recorded in migration history. The resulting task-files bucket is private with a 4,194,304-byte limit. Existing family records were not edited. End-to-end authenticated hosted file transfer has not yet been exercised with a real user file; automated local transfer uses fictional browser-only data.

## Responsive layout and calendar — October 20, 2026

The public landing/auth/recovery/invitation/404 pages and every shared workspace section (overview, tasks, appointments, calendar, members, activity and settings) were exercised at six widths: 320, 390, 768, 1024, 1440 and 1920 px. All 84 page/width combinations fit horizontally; visible avatars remain square with centered initials. Additional browser checks verify consistent wide task columns, sidebar offsets, usable actions/draft retention during resizing, date reload/back behavior, completion filters, event details, and calendar updates after task completion. The new-circle and authentication callback/failure variants were reviewed from their implementations; private family records were not used for this review. No new accounts/emails/real task changes were made.

Local results: 41 unit/API checks, 22 PostgreSQL/RLS checks, 20 browser checks, eight release-script checks, lint/types/format and production build. Calendar requires no schema migration or broader permissions; it derives events from the existing authorized circle snapshot. It shows actual recorded completions and the next recurring due occurrence, and uses the device’s time zone. Hosted authenticated file transfer remains the previously documented manual check.

## Everyday usability update — October 20, 2026

- Workspace and notification refresh on focus/reconnect and every 30 seconds while visible; stale refresh responses are discarded. Visible snapshot time, manual refresh and failure feedback.
- Readable task/appointment summaries with explicit edit actions; task and appointment edits send their expected timestamp and use a conditional database update to reject stale/concurrent overwrites.
- Unsaved form changes warn before dialog close/cancel, app navigation links and page unload; changes are retained when discard is declined. This is a warning system, not draft synchronization or durable draft storage. Browser behavior on session termination/history traversal still warrants manual coverage.
- Persistent invitation metadata list. Tokens are never recoverable from stored hashes: replacement creates a new link then removes the older invitation, and partial failure is reported. Demo invitations are fictional, tab-local and grant no access.
- Agenda first on narrower content panels, direct date selection, upcoming/past appointments, natural-language linked activity with cursor pagination, local week boundaries and viewer-zone daily summaries.
- Registration confirmation/resend guidance, session-gated new-password form, privacy/help page and clearly scoped current-circle export (not binary files or full history).
- Six new browser workflows exercise draft warnings, cross-tab refresh/stale edits, invitation replacement/revocation, phone agenda order, past visits and registration/recovery. No real email is sent. Refresh scheduling and server conflict checks have separate unit/API coverage.
- Not enabled: email/SMS/push reminders, account deletion, projected future recurring occurrences. Full accessibility, long-running multi-family testing and large-history snapshot pagination remain follow-up work.

## Attachment previews and owner-only removal — October 20, 2026

Task completion attachments have in-place previews for PDF, JPG/PNG/WebP and text, plus a separate Download action. Private previews use authenticated, uncached requests with explicit MIME types and nosniff; text is escaped, truncated at 128 KB, and never rendered as HTML. Blob URLs are revoked on close/unmount. PDF pages render inside the app using a lazily loaded, self-hosted PDF.js worker, with Previous/Next controls and readable page text. Download remains available. Canvas dimensions are bounded, document scripting is not enabled, and document/render tasks are cancelled on close. Previewing does not discard unsaved completion notes.

Removal is confirmed in the interface and enforced by both the route handler and the new Storage DELETE policy. The policy checks actual circle/task/completion records and current circle ownership. The uploader and task assignee do not gain removal permission. The API rejects cross-origin requests, invalid filenames, unavailable completions and empty Storage removals. No service-role key is used.

Verification uses fictional files and isolated PostgreSQL roles: 57 unit/API tests, 22 database/RLS tests, 27 browser checks, and eight release checks pass, along with types, lint, formatting, the optimized production build and a zero-vulnerability production dependency audit. Browser tests cover text escaping, image loading, PDF page rendering/text/navigation, notes retention, cancellation, successful removal/persistence, member controls and phone layout. Hosted authenticated file transfer still requires a disposable staging project; no real family attachment is removed during verification.

## Discoverable task deletion — October 21, 2026

The existing owner-only Delete task action is now visible directly in task details, alongside Edit task, and remains available while editing. Confirmation includes the task title, permanent loss of completion notes/history and attachment access, and stopping future repeats for recurring tasks. Cancellation keeps the dialog and task intact; failures stay inside the dialog. The API confirms an actual deleted row and returns 404 if the item disappeared, instead of reporting false success.

Existing owner-only database permissions are unchanged, so no migration or permission expansion is required. The demo also removes completion history and browser-only attachments when deleting a fictional task. Hosted task deletion cascades database completion records; existing stored file bytes are not purged by this change, and become inaccessible once their task/completion records are deleted. Storage cleanup is a separate follow-up. No real family record or attachment was deleted during testing.

Local verification: 50 unit/API tests, 23 PostgreSQL/RLS tests, and all eight usability browser workflows pass, including owner success, member and outsider denial, deletion races, recurring-history cascade, confirmation cancellation, reload persistence, failed deletion feedback and 390 px layout.

## Care planner redesign — November 8, 2026

Production build, lint, formatting, 60 unit/API checks, 23 PostgreSQL/RLS checks and 33 browser workflows pass. Fifteen routes are exercised at six widths (90 combinations), with avatar geometry and horizontal fit checks. Added regressions verify week-to-calendar navigation, persistent task tabs, phone help ordering, compact date layout, usable header creation, undo-aware completion recap and sign-in contrast. The homepage uses a real screenshot of fictional demo records. One opt-in hosted two-user test remains skipped. No schema, account permissions or real family records changed. Hosted CI and staged production verification are recorded in the release status.

## Immediate email/password signup — November 29, 2026

Registration now recognizes a Supabase signup session and opens the dashboard or validated invitation destination directly; no access/refresh tokens are returned in the application JSON response. If Confirm email is restored and signup returns no session, confirmation/resend guidance remains available. Provider failures retain the form. Email-format validation, the 10-character password minimum, password hashing, recovery and circle authorization remain in place. Local configuration sets enable_confirmations=false; hosted Supabase needs the same explicit configuration change. Tests cover immediate sessions, invitation continuation without auto-acceptance, confirmation fallback and provider failure. Hosted activation/release results are recorded in the external launch status.

The same update patches Next.js and eslint-config-next from 16.4.2 to 16.4.5 following the vendor security advisory GHSA-f3mh-rxg3-f5g2 and related findings from npm audit. Production dependency audit reports zero vulnerabilities after the patch.

Local results after the patch: 64 unit/API checks, 23 PostgreSQL/RLS checks, all 34 browser workflows, format/lint/type checks and optimized production build pass. The first browser attempt stopped because the framework emitted its security upgrade notice and exited; the patched production-build regression run completed successfully. No production accounts or emails were created by these tests.
