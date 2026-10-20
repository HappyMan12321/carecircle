# Deployment runbook

The app is deployed at [carecircle-plum.vercel.app](https://carecircle-plum.vercel.app), connected to the private [GitHub repository](https://github.com/HappyMan12321/carecircle) and Supabase project `ffwxbywndwwvknjhzzbo`. Vercel uses the free Hobby plan and Node 24.

## Current hosted configuration

- Applied migration `202610180001_core.sql` to the initially empty Supabase project in one transaction, recorded version `202610180001`, and verified 11 protected application tables and 44 policies. No production seed data or test accounts were inserted.
- Configured the Supabase public URL and publishable key in Vercel. Runtime service-role access is unnecessary. AI remains disabled.
- Set Auth Site URL to `https://carecircle-plum.vercel.app` and exactly three redirects: `/auth/callback`, `/auth/callback?next=/reset-password`, and `/auth/confirm`, all on that origin. Email verification stays enabled; the minimum password length is 10.
- Brevo custom SMTP is enabled on port 587 through `smtp-relay.brevo.com`, with the verified CareCircle sender and a dedicated standard SMTP key stored only in Supabase. The key expires October 19, 2027, or after 90 days of inactivity. Confirmation and recovery templates use `/auth/confirm?token_hash={{ .TokenHash }}&type=email` and `type=recovery`, respectively. The first real user received the confirmation email and successfully signed in to the dashboard. The user also confirmed successful password recovery and the manual shared-task/transportation workflow. The free plan allows 300 sends per day; Supabase initially limits custom-SMTP auth emails to 30 per hour. Brevo may replace the sender domain when using a freemail address; authenticate an owned domain before a broader launch. No paid plan or domain purchase was initiated.
- The GitHub `production` environment stores the three Vercel secrets; `ENABLE_VERCEL_DEPLOY=true` enables the existing successful-CI-only workflow. The token is restricted to the CareCircle project and expires January 17, 2027 (renew by January 16). The initial automated build/upload [completed](https://github.com/HappyMan12321/carecircle/actions/runs/39200145053) after [successful main CI](https://github.com/HappyMan12321/carecircle/actions/runs/39199972824). The production environment permits only the `main` branch. Its post-deployment smoke check caught `[SENSITIVE]` public-setting placeholders, so the previous working deployment was restored. Store the public URL, publishable key, app URL and AI flag as **Config**, not write-only Secret entries. The corrected workflow validates those settings, stages output without assigning production domains, verifies health and unauthenticated API denial, then promotes the same deployment.
- The corrected staged release completed end to end in [run 39321743316](https://github.com/HappyMan12321/carecircle/actions/runs/39321743316), for commit `74ada3c`. Still pending: a disposable hosted test project, the opt-in automated two-user suite, and branch-protection configuration.

## GitHub

The local `origin` points to `https://github.com/HappyMan12321/carecircle.git`. The initial implementation was reviewed in [PR #1](https://github.com/HappyMan12321/carecircle/pull/1) and merged into `main` after green CI. Future changes use a feature branch and pull request.

```sh
git push -u origin feature/carecircle-mvp
```

Review the pull request and its GitHub Actions checks before merging. For future changes, create a new feature branch from the latest main. Require reviews and CI checks on main, block force-push/direct push, and configure protected GitHub environments for test and production. Branch-protection configuration remains an account-level step; availability depends on your GitHub plan for private repositories.

## Supabase

Use separate test/staging and production projects. Apply the migration to test first. Configure the email templates, verification, redirect allowlist, password rules, and SMTP described in the README. Run the hosted two-user test only against the disposable project. Review backups, point-in-time recovery, Auth abuse limits and database resource limits before real use.

Apply production migrations from a reviewed change with the CLI (`supabase db push`) or the SQL editor. Take a backup and review destructive changes. Never use `supabase db reset` in production. The first migration assumes a new project with no existing profiles; if users already exist, backfill profiles/preferences as the database administrator before app access.

## Vercel (preferred)

1. Import the actual GitHub repository. Choose Next.js, Node 24, project root at this package, install `npm ci`, build `npm run build`, default `.next` output.
2. Add production and preview environment variables through Vercel's encrypted settings. Public URL/key and app origin must be available at **build** time. Set `AI_SUMMARY_ENABLED=false` initially. No production service-role key is needed. Add the optional `OPENAI_API_KEY` only to server environments when intentionally enabling AI.
3. Set exact Supabase Auth URLs for production and trusted previews. Prefer stable preview domains or a separate preview Supabase project; never broaden redirects to arbitrary domains.
4. `vercel.json` disables automatic Git production builds for main while retaining PR/feature previews. To prevent a failed CI run deploying production, use `.github/workflows/deploy.yml`, triggered only by successful main push CI.
5. Add GitHub `production` environment secrets `VERCEL_TOKEN`, `VERCEL_ORG_ID`, `VERCEL_PROJECT_ID`, and set `ENABLE_VERCEL_DEPLOY=true`. The deployment workflow checks out the **exact tested SHA**, pulls production settings, builds and stages prebuilt output with `--skip-domain`, verifies runtime health and authentication with `vercel curl`, then promotes only that healthy deployment. `vercel curl` uses a project-scoped automation bypass for the protected deployment; it does not disable deployment protection. Optionally require approval on the production environment. Verify the first run before relying on automation.
6. Set `ENABLE_LIVE_TESTS=true` and test-environment secrets `TEST_SUPABASE_URL`, `TEST_SUPABASE_ANON_KEY`, `TEST_SUPABASE_SERVICE_ROLE_KEY`. Never expose the service key to fork PR jobs or production clients.
7. Confirm `/api/health` returns status ok, test registration/email confirmation/recovery, two-user invite/task/ride workflow, and outsider denial. Inspect response headers and ensure no secrets appear in the browser bundle. Add the verified live URL to README.

The deployment workflow pins the verified Vercel CLI version `64.5.0` from the official npm registry. Vercel access and billing must be configured in your account; no purchase or plan was initiated.

## AWS EC2 alternative

Use this only if Vercel is unavailable. Keep Supabase as managed PostgreSQL/Auth.

1. Provision a supported Linux EC2 host and DNS. Permit 80/443 publicly and restrict SSH to administrators. Install Node 24 LTS, npm, Nginx, Certbot, and PM2 from official sources.
2. Clone the reviewed GitHub release into `/srv/carecircle`, copy safe configuration to an owner-readable `.env.local`, and set server-only secrets through your host secret-management mechanism. Do not commit environment files.
3. Run `npm ci`, all checks, and `npm run build`. Start only a verified release: `pm2 start npm --name carecircle -- start -- --hostname 127.0.0.1 --port 3000`; save the process list and configure PM2 startup.
4. Configure Nginx for your hostname with `proxy_pass http://127.0.0.1:3000`, forwarded host/protocol headers, and a 16 KiB JSON request body limit. Use `certbot --nginx -d YOUR_DOMAIN` for HTTPS and renewal. Keep port 3000 private.
5. Set `NEXT_PUBLIC_APP_URL=https://YOUR_DOMAIN` and exact Supabase Auth redirects. Test auth cookies, account recovery, private resources and `/api/health` over HTTPS.
6. Deploy from successful CI artifacts or a successful exact commit. Back up first, apply reviewed database migrations, build in a new release directory and switch/restart atomically. Keep the previous release for rollback; prefer forward database fixes to destructive rollback.

Example Nginx server location:

```nginx
location / {
    proxy_pass http://127.0.0.1:3000;
    proxy_http_version 1.1;
    proxy_set_header Host $host;
    proxy_set_header X-Forwarded-Host $host;
    proxy_set_header X-Forwarded-Proto $scheme;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    client_max_body_size 16k;
}
```

## Release verification

A successful local build is not evidence of a successful cloud deployment. Require actual green GitHub checks, a successful Vercel deployment, migration status, working email confirmation/recovery, and the hosted multi-user workflow before admitting real family information. Add operational alerts, retention/deletion policy, and support contacts for launch.

## Task completion and member profiles (October 19, 2026)

Applied `202610190001_completion_notes.sql` and `202610190002_task_files.sql` in one SQL-editor transaction, recorded both versions and verified the private task-files bucket and 4 MB cap before releasing dependent code. The additive fields retain existing completion records; no real-family test data was inserted or edited. Files remain restricted to current circle members; owner/assignee writes use the existing authorization model. Reverting code should retain notes/files/history and restore the old task guard only if necessary, rather than dropping data.
