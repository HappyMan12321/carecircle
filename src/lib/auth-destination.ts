// Navigation hints never grant circle access; the server still verifies membership/email.
export function invitationDestination(value: unknown): string | null {
  return typeof value === 'string' && /^\/invitations\/[a-f0-9]{64}$/.test(value) ? value : null;
}

export function authDestination(value: unknown): string {
  if (typeof value !== 'string') return '/dashboard';
  if (invitationDestination(value)) return value;
  if (/^\/circles\/[a-f0-9-]{36}\/calendar(\?date=\d{4}-\d{2}-\d{2})?$/.test(value)) return value;
  if (/^\/(dashboard|settings|circles\/new)$/.test(value)) return value;
  if (
    /^\/circles\/[a-f0-9-]{36}(\/(tasks|appointments|members|activity))?(\?filter=[a-z_\-]+)?$/.test(
      value,
    )
  )
    return value;
  return '/dashboard';
}

export function authLink(page: 'login' | 'register', destination: unknown) {
  const next = authDestination(destination);
  return `/${page}${next === '/dashboard' ? '' : `?next=${encodeURIComponent(next)}`}`;
}
