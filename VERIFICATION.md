# Verification — October 19, 2026

Verified locally with Node 24 and npm. Browser checks for this UI batch use an isolated development server at http://localhost:3001; the optimized production build is checked separately; `/demo` is explicitly fictional and stores changes only in the current browser.

| Check                                      | Result                                                                          |
| ------------------------------------------ | ------------------------------------------------------------------------------- |
| Prettier formatting                        | Passed                                                                          |
| ESLint                                     | Passed                                                                          |
| TypeScript                                 | Passed                                                                          |
| Vitest unit/API/summary tests              | 37 passed                                                                       |
| PostgreSQL migration/RLS integration tests | 22 passed                                                                       |
| Playwright local UI regression suite       | 10 passed; opt-in hosted suite not run                                          |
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
