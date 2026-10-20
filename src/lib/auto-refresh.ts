type Events = Pick<EventTarget, 'addEventListener' | 'removeEventListener'>;
export function autoRefresh(
  refresh: () => void,
  host: Events = window,
  page: Events & { visibilityState: string } = document,
) {
  const check = () => {
    if (page.visibilityState === 'visible') refresh();
  };
  const timer = setInterval(check, 30000);
  for (const event of ['focus', 'online', 'storage']) host.addEventListener(event, check);
  page.addEventListener('visibilitychange', check);
  return () => {
    clearInterval(timer);
    for (const event of ['focus', 'online', 'storage']) host.removeEventListener(event, check);
    page.removeEventListener('visibilitychange', check);
  };
}
