import { afterEach, expect, it, vi } from 'vitest';
import { autoRefresh } from '@/lib/auto-refresh';
afterEach(() => vi.useRealTimers());
it('checks periodically while visible, on return and reconnect, and removes every listener', () => {
  vi.useFakeTimers();
  const host = new EventTarget(),
    page = Object.assign(new EventTarget(), { visibilityState: 'visible' });
  const refresh = vi.fn(),
    stop = autoRefresh(refresh, host, page);
  vi.advanceTimersByTime(30000);
  expect(refresh).toHaveBeenCalledTimes(1);
  page.visibilityState = 'hidden';
  vi.advanceTimersByTime(60000);
  host.dispatchEvent(new Event('focus'));
  expect(refresh).toHaveBeenCalledTimes(1);
  page.visibilityState = 'visible';
  page.dispatchEvent(new Event('visibilitychange'));
  host.dispatchEvent(new Event('online'));
  host.dispatchEvent(new Event('storage'));
  expect(refresh).toHaveBeenCalledTimes(4);
  stop();
  vi.advanceTimersByTime(60000);
  host.dispatchEvent(new Event('focus'));
  host.dispatchEvent(new Event('online'));
  page.dispatchEvent(new Event('visibilitychange'));
  expect(refresh).toHaveBeenCalledTimes(4);
});
