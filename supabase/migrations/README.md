# Migration inventory

`202610180001_core.sql` initializes eleven application tables, indexes, UUID/FK/check/unique constraints, all explicit RLS policies, profile bootstrap from Auth, restricted column grants, timestamp triggers, immutable activity/completion event recording, transactional circle/invitation/claim/transport functions, member-removal cleanup and reminder refresh.

Target: Supabase PostgreSQL 17. It relies on Supabase `auth.users`, `auth.uid()` and the `authenticated` role, built-in UUID and SHA-256 functions. No service-role credentials or external extensions are embedded. Apply once to a fresh project before registering users. For existing Auth users, backfill profiles and notification preferences under the database administrator before using the app.

Validate locally with `npm run test:integration`: the exact migration executes in real embedded PostgreSQL with Auth identity shims and role switching. Then run the hosted test against staging to verify Auth/PostgREST compatibility. Keep this database test in CI even when cloud test credentials are absent.

Take a backup, review the SQL and test staging before `supabase db push` to production. New changes must use new timestamped migration files. The seed is empty and safe for production; fictional demo records never seed real families.
