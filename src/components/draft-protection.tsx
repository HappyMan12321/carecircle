'use client';
import { createContext, useCallback, useContext, useEffect, useId, useRef } from 'react';
const DraftContext = createContext<{
  set: (id: string, dirty: boolean) => void;
  discard: () => boolean;
}>({
  set: () => {},
  discard: () => true,
});
export function DraftProtection({ children }: { children: React.ReactNode }) {
  const dirty = useRef(new Set<string>());
  const set = useCallback((id: string, changed: boolean) => {
    if (changed) dirty.current.add(id);
    else dirty.current.delete(id);
  }, []);
  const discard = useCallback(() => {
    if (dirty.current.size && !window.confirm('Discard your unsaved changes?')) return false;
    dirty.current.clear();
    return true;
  }, []);
  useEffect(() => {
    const unload = (event: BeforeUnloadEvent) => {
      if (!dirty.current.size) return;
      event.preventDefault();
      event.returnValue = '';
    };
    const link = (event: MouseEvent) => {
      const anchor = (event.target as Element).closest?.('a[href]');
      if (
        !anchor ||
        event.defaultPrevented ||
        !dirty.current.size ||
        anchor.hasAttribute('download') ||
        anchor.getAttribute('target') === '_blank'
      )
        return;
      if (!discard()) {
        event.preventDefault();
        event.stopPropagation();
      }
    };
    window.addEventListener('beforeunload', unload);
    document.addEventListener('click', link, true);
    return () => {
      window.removeEventListener('beforeunload', unload);
      document.removeEventListener('click', link, true);
    };
  }, [discard]);
  return <DraftContext.Provider value={{ set, discard }}>{children}</DraftContext.Provider>;
}
export function useDraft() {
  const id = useId();
  const { set, discard } = useContext(DraftContext);
  useEffect(() => () => set(id, false), [id, set]);
  return { changed: () => set(id, true), saved: () => set(id, false), discard };
}
