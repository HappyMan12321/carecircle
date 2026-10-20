export async function api<T = unknown>(path: string, method = 'GET', body?: unknown): Promise<T> {
  const response = await fetch(`/api/${path}`, {
    method,
    headers: { 'Content-Type': 'application/json' },
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
    cache: 'no-store',
    ...(method === 'GET' ? { signal: AbortSignal.timeout(15000) } : {}),
  });
  const payload = await response
    .json()
    .catch(() => ({ error: { message: 'The server returned an unexpected response.' } }));
  if (!response.ok || payload.error)
    throw new Error(payload.error?.message || 'The request failed. Please try again.');
  return payload.data as T;
}
