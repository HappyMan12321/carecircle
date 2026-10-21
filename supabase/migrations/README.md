# Migration inventory

`202610180001_core.sql` initializes eleven application tables, indexes, UUID/FK/check/unique constraints, all explicit RLS policies, profile bootstrap from Auth, restricted column grants, timestamp triggers, immutable activity/completion event recording, transactional circle/invitation/claim/transport functions, member-removal cleanup and reminder refresh.

Target: Supabase PostgreSQL 17. It relies on Supabase `auth.users`, `auth.uid()` and the `authenticated` role, built-in UUID and SHA-256 functions. No service-role credentials or external extensions are embedded. Apply once to a fresh project before registering users. For existing Auth users, backfill profiles and notification preferences under the database administrator before using the app.

Validate locally with `npm run test:integration`: the exact migration executes in real embedded PostgreSQL with Auth identity shims and role switching. Then run the hosted test against staging to verify Auth/PostgREST compatibility. Keep this database test in CI even when cloud test credentials are absent.

Take a backup, review the SQL and test staging before `supabase db push` to production. New changes must use new timestamped migration files. The seed is empty and safe for production; fictional demo records never seed real families.

`202610190001_completion_notes.sql` adds completion notes and a retained undo marker. Notes can be edited by task assignees/owners; undo restores the latest unchanged recurring occurrence and corrects completion counts. Reopening a one-time task also marks its old completions undone. Original completion records and notes remain available in history.

`202610190002_task_files.sql` creates the private `task-files` Storage bucket (4 MB per file; PDF/JPEG/PNG/WebP/plain text) and membership-scoped object policies. Object paths bind circle, task and completion IDs; assignees/owners may upload, current circle members may download. No public files or signed download links are exposed. Downloads go through the authenticated server with attachment/no-store/nosniff headers. The embedded tests use a minimal Storage schema to execute the exact policies; hosted Storage transfer still needs a real-project check.

Apply both new migrations in order, in a transaction, before deploying this feature. The core migration must not be reapplied. Rollback should revert application code and the previous `private.task_guard` definition from the core migration while retaining notes, files and completion history; do not drop data.

`202610200001_completion_activity.sql` corrects recurring activity attribution: only advancing exactly from a completed occurrence with an active matching record counts as completion. Restoring an earlier due date during undo no longer emits another completion. Apply after the notes migration. The regression test checks the activity count after recurring undo.

`202610200002_owner_attachment_removal.sql` adds only an owner-scoped DELETE policy for private task files. The helper joins each stored circle/task/completion path to real records and checks current ownership; ordinary members (including uploaders), outsiders and anonymous users cannot delete. Existing membership read and owner/assignee upload policies remain. Apply before deploying owner removal. The application uses the authenticated Storage API to remove both object bytes and metadata, never a SQL metadata DELETE. No existing objects or family records are changed by this migration. Rollback can drop `task_files_owner_delete` and then `private.can_remove_task_file(text)` to disable removal without losing data.
