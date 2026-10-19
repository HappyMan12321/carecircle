# Database authorization coverage

Executable tests live in `src/tests/database.integration.test.ts` and run with `npm run test:integration`. They load the exact migration into PGlite PostgreSQL, create the Supabase Auth schema shim and real anonymous/authenticated roles, and switch identities for each allow/deny case. This avoids requiring a service key for routine CI.

Coverage includes anonymous denial, other-circle invisibility, member/owner permissions, invitation email binding/expiry/one-use/decline, role-escalation denial, claim/completion, cross-circle assignee foreign keys, recurring occurrence recording, appointment ride acceptance, immutable activity, private notifications, idempotent reminders, last-owner leave prevention and member removal cleanup.

The separate `e2e/live.spec.ts` validates real Supabase Auth/PostgREST when explicitly configured against a disposable project. Embedded SQL tests do not prove email delivery or deployed configuration.
