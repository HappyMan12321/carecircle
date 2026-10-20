# Architecture and delivery milestones

## Assumptions

- Families coordinate nonmedical responsibilities; preferred names and short coordination notes suffice.
- Invitation delivery is copy-and-share; an invitation is tied to a verified email and expires after seven days.
- Each new circle has one owner. Multiple circle memberships are supported; ownership transfer is not exposed.
- UTC Monday–Sunday defines weekly reporting. Forms collect browser-local datetime and send UTC instants.
- Daily/weekly recurrences advance by one occurrence on completion. A missed occurrence stays visible until resolved.
- No external accounts or credentials were supplied; local completion and hosted verification are distinct.

## Milestones

1. Establish TypeScript/Next/Tailwind, validation, scripts and CI.
2. Add Supabase cookie sessions, profile bootstrap, protected pages and auth recovery.
3. Add transactional circle creation and verified-email invitation acceptance with RLS.
4. Add the task vertical workflow: create → assign/claim → acknowledge → help → complete/reopen.
5. Add appointments and atomic transportation acceptance; detect responsibility gaps deterministically.
6. Build dashboard, neutral weekly workload, immutable activity, notification read state.
7. Add deterministic daily summary and an optional server-only AI suggestion adapter.
8. Verify PostgreSQL authorization, browser workflows, responsive presentation, and production build; prepare deployment.

## Entities

| Table                         | Relationships and key fields                                                                                                            |
| ----------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| profiles                      | PK = auth.users.id; display_name; no public email column                                                                                |
| care_circles                  | UUID PK; creator; name and description                                                                                                  |
| care_recipients               | One per circle; preferred_name only                                                                                                     |
| circle_members                | Unique circle_id/user_id; owner/member; FK to profile                                                                                   |
| circle_invitations            | Circle; target email; unique SHA-256 token hash; expires_at; pending/accepted/declined/revoked                                          |
| tasks                         | Circle; creator; composite membership FK for assignee; due_at; priority; status; category; recurrence; acknowledgment; help; completion |
| task_completion_records       | Task; circle; actor; occurrence_due_at; completed_at; unique task/occurrence                                                            |
| appointments                  | Circle; starts_at; location; composite member FKs for lead/provider; transportation state; notes; acknowledgment                        |
| activity_events               | Circle; actor; action; UUID resource ID; optional coordination update; immutable to normal clients                                      |
| notifications                 | Recipient; optional circle; kind; message; dedupe_key; read_at                                                                          |
| user_notification_preferences | Unique user; in_app_reminders                                                                                                           |

All tables have UUID primary keys and generated timestamps. Membership, status, assignee, due-time, appointment-time, notification-read, and invitation-expiry indexes are in the migration. Foreign keys cascade circle-owned resources. Removing a member clears responsibilities and reopens needed transportation before foreign keys are applied.

## Authorization

SSR proxy refreshes cookies and redirects unauthenticated private-page requests. Server components validate the session again. API services validate with `auth.getUser()`, validate input, check membership and role, and query Supabase using the user's JWT/public key. No production service-role client exists.

PostgreSQL enforces the same trust boundary independently: RLS on all eleven tables; explicit select/insert/update/delete policies; column grants; immutable task identity; composite same-circle assignment FKs; locked invitation/claim functions; activity and completion records generated only in triggers. Private helper functions are outside the exposed API schema and have fixed empty search paths. Definer functions validate `auth.uid()` and revoke public/anonymous execution.

Claims and invitation responses use row locks. Circle creation and acceptance are atomic RPC transactions. Names/description and recipient-name settings use separate updates; task/appointment workflows are single database writes. Client-provided role/actor/circle fields are rejected.

## Deterministic rules

Tasks: overdue incomplete; deadline without assignee; help requested; assigned but unacknowledged; recurring overdue occurrence with no completion. Appointments: next-seven-day transportation need without provider, and assigned appointment lead without acknowledgment. Dashboard attention groups by resource; API returns every rule finding. Weekly workload counts distinct appointment responsibilities once when a member is both lead and driver.

## Optional summary

Facts are computed locally from aggregate counts. The server can request a short coordination suggestion from the provider; it sends only those counts, uses a timeout and JSON validation, and falls back on any provider failure. The provider cannot call tools or mutate data. Medical-language filtering is defense in depth, not a claim that a language model is medically reliable. Keep the feature disabled if that risk is inappropriate.

## Calendar and responsive layout

The protected calendar page reuses the circle snapshot and resource dialogs. Its derived event list includes active task deadlines, non-undone completion timestamps, and appointment starts. The selected local date is validated and stored in the route query; it never grants access. There is no separate event database or new write permission. Shared content/task container queries handle narrow columns independently of window width; a bounded rem-based type scale and square avatar tokens keep text alignment consistent.

## Refresh and edit safety

Client snapshots refresh on focus, reconnect and every 30 seconds while visible. Background reads cannot replace newer mutation results, and failures retain the current snapshot with a warning. Forms retain their editing snapshot; task and appointment PATCH requests may include `expected_updated_at`, checked before and within the conditional update. Rejected concurrent edits return HTTP 409. No new database privileges or migrations are required.

Activity GET returns a page `{items,hasMore}` and accepts validated `before`/`before_id` query parameters for descending timestamp/ID pagination. Summary POST accepts an optional validated IANA `time_zone` for the daily completion count. Invitation tokens are not stored client-side: metadata can be listed and revoked; generating a replacement and revoking the old record is sequential and reports partial failures explicitly.
