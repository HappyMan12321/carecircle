# Verification — October 18, 2026

Verified locally with Node 24 and npm. The production build is running at http://localhost:3000; `/demo` is explicitly fictional and stores changes only in the current browser.

| Check                                      | Result                                                                          |
| ------------------------------------------ | ------------------------------------------------------------------------------- |
| Prettier formatting                        | Passed                                                                          |
| ESLint                                     | Passed                                                                          |
| TypeScript                                 | Passed                                                                          |
| Vitest unit/API/summary tests              | 21 passed                                                                       |
| PostgreSQL migration/RLS integration tests | 20 passed                                                                       |
| Playwright on the production server        | 4 passed; 1 hosted-only test skipped                                            |
| Optimized Next.js production build         | Passed                                                                          |
| Production dependency audit                | Zero known vulnerabilities                                                      |
| Development dependency audit               | Five high advisory entries in the lint glob chain; no compatible patch reported |

The browser suite verifies task claiming/completion, transportation acceptance, coordination updates, persistence, task/appointment form saves, mobile navigation and viewport fit, public pages, health, and private-route redirects. Desktop/mobile screenshots are in `docs/screenshots`.

The database suite executes the actual migration in embedded PostgreSQL with anonymous, owner, member and outsider roles. It verifies circle isolation, invitation binding/expiry/decline/one-use, blocked privilege escalation, claims, recurring completion, provider constraints, immutable history, private notifications, idempotent reminders, sole-owner protection, self-leaving, member removal and privileged test cleanup.

## Hosted verification

- [Implementation PR #1](https://github.com/HappyMan12321/carecircle/pull/1) merged after successful GitHub-hosted CI. [Main CI run](https://github.com/HappyMan12321/carecircle/actions/runs/39196527985) passed.
- [Production deployment](https://vercel.com/care-circle4/carecircle/HkLc4aUxWDvtwXVqzPMmk6v1o9nq) reports Ready and serves [carecircle-plum.vercel.app](https://carecircle-plum.vercel.app) over HTTPS.
- Live `/`, `/demo`, `/login`, `/register` and `/api/health` return 200. The health response is `status: ok` without secrets. `/api/circles` returns 401, and `/dashboard` redirects unauthenticated visitors to sign-in. HTTPS HSTS and frame-denial headers are present.
- Supabase migration verification reports version `202610180001`, 11 application tables, 11 RLS-protected tables and 44 authorization policies. Anonymous PostgREST reads of circles, tasks and appointments return no rows.
- Auth email signups and email verification are enabled. The saved minimum password length is 10, and exact production redirect URLs and Site URL are configured.
- CI-gated deployment secrets are configured in the GitHub `production` environment. The first automated release completed its build and upload: [main CI](https://github.com/HappyMan12321/carecircle/actions/runs/39199972824), followed by [production deployment](https://github.com/HappyMan12321/carecircle/actions/runs/39200145053), both for commit `44edf11d88857ac351dac172439f67b6e4e80ad3`. The production environment permits only the `main` branch. A pull-request preview also completed successfully. The subsequent runtime check caught invalid public configuration: write-only Vercel values had become `[SENSITIVE]` placeholders in the prebuilt output. Production was restored to the verified previous build. Public settings were recreated as Config values; prebuild validation and staged health/authentication checks now guard promotion. This corrected release workflow must pass before being considered verified.

**Not verified:** authenticated hosted multi-user workflows, recovery email delivery, optional AI provider, or branch-protection configuration. Brevo custom SMTP is configured and persisted, with a verified sender and encrypted dedicated key. Confirmation and recovery templates now use the implemented token-hash callback. Brevo logs report the first real confirmation email delivered on October 19, 2026. The user confirmed receipt and successful dashboard login. Recovery still needs a manual check. No real messages or optional AI provider calls were sent by automated tests.

The source archive excludes dependencies, build output, environment secrets, and generated browser reports. The repository remains private. Use a disposable Supabase project and fictional accounts for the opt-in hosted two-user test.
