import { resetBodyScrollLocks } from './bodyScrollLock';

/**
 * Clear leftover scroll/touch locks after overlays (How-to tour, modals).
 * Mobile WebKit can keep the page unresponsive if overflow/touch-action stay stuck.
 */
export function restorePageInteractivity(): void {
  if (typeof document === 'undefined') return;

  resetBodyScrollLocks();

  const html = document.documentElement;
  const body = document.body;
  const root = document.getElementById('root');

  for (const el of [html, body, root]) {
    if (!el) continue;
    el.style.removeProperty('overflow');
    el.style.removeProperty('overflow-x');
    el.style.removeProperty('overflow-y');
    el.style.removeProperty('touch-action');
    el.style.removeProperty('position');
    el.style.removeProperty('height');
    el.style.removeProperty('pointer-events');
    el.style.removeProperty('overscroll-behavior');
    el.style.removeProperty('overscroll-behavior-y');
  }

  const active = document.activeElement;
  if (active instanceof HTMLElement && active !== body) active.blur();

  // Nudge WebKit hit-testing without briefly locking the page (that lock can stick).
  void body.offsetHeight;
  window.requestAnimationFrame(() => {
    window.scrollTo(window.scrollX, window.scrollY);
  });
}
