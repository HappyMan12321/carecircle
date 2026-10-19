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

**Not verified:** hosted Supabase Auth/PostgREST, real email delivery/recovery, live optional AI provider, GitHub-hosted CI, branch-protection configuration, or Vercel deployment. GitHub authentication and the private remote are now connected; Supabase and Vercel project configuration remains pending. No real messages or provider calls were sent by tests. These external checks require the account configuration in `docs/deployment.md`.

Source is on `feature/carecircle-mvp` with local commit history. `main` contains the repository initialization so the feature can be reviewed as a pull request in the connected private repository. The source archive excludes dependencies, build output, environment secrets, and generated browser reports.

## GitHub publishing follow-up

The private repository is [HappyMan12321/carecircle](https://github.com/HappyMan12321/carecircle). GitHub-hosted CI results are published in [Actions](https://github.com/HappyMan12321/carecircle/actions). The local results above remain separate from hosted Supabase or Vercel verification.
