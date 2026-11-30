# Security and privacy

Use fictional data for review and tests. Report vulnerabilities privately to the repository owner after a real repository is configured; do not post private data, tokens, or credentials in issues.

- Every exposed table enables RLS with four explicit operation policies. Identity comes from the validated Supabase JWT and `auth.uid()`.
- Same-circle composite foreign keys prevent cross-family assignee/provider references, even through direct database requests.
- Definer helpers have empty fixed search paths, schema-qualified objects, revoked PUBLIC execution, and explicit membership/owner checks. Application queries always use the user session/public key.
- Invitation tokens have roughly 244 random bits from two UUIDv4 values, are hashed with SHA-256 at rest, expire in seven days, are tied to the signed-in email, and lock during acceptance. Inspection returns no circle details. They are never written to console logs. Confirm email is temporarily disabled for immediate signup: addresses are self-asserted and do not prove inbox ownership. Anyone holding an invitation link could register its matching address if it is unused, so share links only with the intended person. Re-enable Supabase Confirm email to restore ownership verification for new accounts. Existing accounts created while it was off are not retroactively verified by turning it back on.
- Claims, transport acceptance, circle creation and invitation responses are transactional. Activity/completion records are generated in the database and are immutable to users.
- Mutations validate Zod schemas and origins; responses are private/no-store. Errors avoid leaking database internals or other circles' existence.
- Only read_at is writable on notifications; only display_name is writable on profiles. Auth registration errors/reset responses avoid explicit account enumeration.
- The runtime contains no service-role key. A service key is optional only in a dedicated test process for fictional account setup/cleanup. Never configure TEST service keys in production.
- The optional AI adapter receives aggregate counts only, uses `store: false`, cannot mutate records, and falls back on invalid/provider errors. Keep AI disabled for a strictly provider-free workflow. See the [official Chat API reference](https://developers.openai.com/api/reference/resources/chat) for request options.
- No production console logging of tasks, descriptions, emails, tokens or personal information is present. Do not enable SQL/query logging that captures private parameters in production.

Deployment controls still required: reviewed Auth email/redirect settings, provider rate limits/CAPTCHA as appropriate, HTTPS, backup/retention policy, monitoring, restricted operations access, and periodic dependency updates. In-app reminders are request-driven, not emergency monitoring.

At local delivery, production dependency audit passed; five high advisory entries remain in the dev-only ESLint glob dependency chain without a compatible patch. This is documented rather than suppressed. Do not run development tooling on untrusted repository inputs.

Task/appointment deletion asks for confirmation and removes associated completion records where applicable. There is no normal user UI for circle/account deletion or ownership transfer; establish a reviewed export/deletion workflow before scaling real use.
