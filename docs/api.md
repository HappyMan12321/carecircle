# API reference

All application endpoints require a server-validated Supabase session cookie, including invitation inspection. Exceptions: `/api/health` and the explicitly public auth entry points. Mutation requests are JSON, same-origin, and limited to 16 KiB. Zod rejects unknown mutation fields. UUIDs are validated. Circle membership is looked up from the authenticated identity, never a body role/user ID.

Success: `{ "data": ..., "error": null }`. Error: `{ "data": null, "error": { "code": "...", "message": "..." } }`. Responses are private/no-store. Statuses: 200, 201 (top-level creations), 400 invalid JSON/auth request, 401 unauthenticated, 403 denied operation/origin, 404 unavailable resource, 409 invalid state/constraint, 413 oversized request, 422 validation, 503 setup/provider unavailable. Cross-circle resource lookups return neutral 404s.

| Method             | Endpoint                                                    | Body / result                                                                        |
| ------------------ | ----------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| GET                | /api/health                                                 | Public application availability, no secrets or DB diagnostics                        |
| POST               | /api/auth/register                                          | email, password (10+ characters), display_name; verification email                   |
| POST               | /api/auth/login                                             | email, password                                                                      |
| POST               | /api/auth/logout                                            | Empty body; clears session                                                           |
| POST               | /api/auth/reset                                             | email; generic account-safe response                                                 |
| POST               | /api/auth/password                                          | New password; authenticated recovery session required                                |
| GET, PATCH         | /api/profile                                                | Current profile; PATCH display_name                                                  |
| GET, PATCH         | /api/preferences                                            | in_app_reminders boolean                                                             |
| GET                | /api/circles                                                | Membership-visible circles                                                           |
| POST               | /api/circles                                                | name, description, preferred_name; returns id                                        |
| GET                | /api/circles/:id                                            | Snapshot: circle, role, members, tasks, appointments, newest activity, completions   |
| PATCH              | /api/circles/:id                                            | Owner: name, description, preferred_name                                             |
| GET                | /api/circles/:id/members                                    | Circle members and display names                                                     |
| DELETE             | /api/circles/:id/members/:userId                            | Owner removes member or self-leave; last owner protected                             |
| GET, POST          | /api/circles/:id/invitations                                | Owner list/create; POST email; returns one-time raw URL                              |
| DELETE             | /api/circles/:id/invitations/:invitationId                  | Owner revokes link by deletion                                                       |
| GET                | /api/invitations/:token                                     | Signed-in target email only; valid boolean and generic explanation; no circle data   |
| POST               | /api/invitations/:token                                     | accept boolean; verified email required; returns accepted and circle_id              |
| GET, POST          | /api/circles/:id/tasks                                      | Visible tasks / create task                                                          |
| GET, PATCH, DELETE | /api/circles/:id/tasks/:taskId                              | Member edits own; owner manages all; owner deletes                                   |
| POST               | /api/circles/:id/tasks/:taskId/claim                        | Empty object; atomically claim an active unassigned task                             |
| GET, POST          | /api/circles/:id/appointments                               | All members read; owner creates                                                      |
| GET, PATCH, DELETE | /api/circles/:id/appointments/:appointmentId                | All read; owner manages                                                              |
| POST               | /api/circles/:id/appointments/:appointmentId/transportation | Empty object; any member accepts an available ride                                   |
| POST               | /api/circles/:id/appointments/:appointmentId/acknowledge    | Empty object; assigned lead acknowledges                                             |
| GET, POST          | /api/circles/:id/activity                                   | Newest 100; POST message (coordination update, 1–1,000 chars)                        |
| GET                | /api/notifications                                          | Own notifications; idempotently refresh due/appointment reminders                    |
| PATCH              | /api/notifications/:id                                      | read: true                                                                           |
| GET                | /api/circles/:id/workload                                   | Weekly per-member assigned, completed, overdue, appointment counts; unassigned count |
| GET                | /api/circles/:id/gaps                                       | All deterministic gap findings                                                       |
| POST               | /api/circles/:id/summary                                    | Empty object; facts, suggestions, source; no mutations                               |

Task create: title; optional description, assigned_to (member UUID or null), due_at (ISO datetime with offset or null), priority (`low`, `normal`, `high`), category (`Everyday care`, `Errands`, `Home`, `Companionship`, `Other`), recurrence (`none`, `daily`, `weekly`). Defaults are in `src/lib/validation/schemas.ts`. Members can create unassigned or self-assigned tasks; owners can assign any circle member.

Task PATCH adds status (`unassigned`, `open`, `in_progress`, `needs_help`, `completed`, `cancelled`), help_requested boolean, acknowledged boolean. Owner may reassign; regular members use `/claim` for unassigned work and may update only their assigned tasks. Completion actor/time and activity are database-generated. A recurring completion records the due occurrence and advances its deadline.

Appointment create: title, starts_at (ISO offset datetime); optional description, location, responsible_member, transportation_status (`not_needed`, `needed_unassigned`, `arranged`, `completed`), transportation_provider, preparation_notes, follow_up_notes. Arranged/completed transportation requires a same-circle provider. A partial PATCH is validated against the merged stored state.

Example browser mutation (session cookie sent automatically):

```ts
await fetch(`/api/circles/${circleId}/tasks`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ title: 'Pick up groceries', category: 'Errands' }),
});
```

No activity editing/deletion, arbitrary notification creation, member role escalation, circle deletion, or direct raw invitation-token storage endpoint exists.

## Completion details

- `PATCH /api/circles/:circle/completions/:completion` with `{notes}` (up to 4,000 characters), owner/assignee only.
- `POST /api/circles/:circle/completions/:completion/undo` with `{}`; owner/assignee only, latest unchanged recurring completion or completed one-time task.
- `GET /api/circles/:circle/tasks/:task/completions/:completion/files` lists private attachments; `?name=` downloads one with authenticated access.
- `POST` to the files endpoint accepts multipart `file` (4 MB; PDF/JPEG/PNG/WebP/plain text); owner/assignee only. Current circle members may view; former members and outsiders cannot.
- Circle snapshots retain `undone_at` completion records for history. Counters and member Done tabs exclude them. Files are immutable; editing/replacing and deletion are not supported in this version.

### Task completion attachments

`GET /api/circles/:circleId/tasks/:taskId/completions/:completionId/files` lists current-circle attachments. Add `?name=<stored-name>` to download, or `&preview=1` for an authenticated inline PDF/image/text response. All files stay private; download and preview responses are no-store/nosniff. `POST` accepts one validated multipart file from the owner or task assignee. `DELETE ?name=<stored-name>` permanently removes a single attachment through Storage, only for a current circle owner. Invalid paths, unauthorized requests and Storage failures return errors; the route never reports an empty removal as success.
