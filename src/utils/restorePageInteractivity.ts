/**
 * Clear leftover scroll/touch locks after overlays (How-to tour, modals).
 * Mobile WebKit can keep the page unresponsive if overflow/touch-action stay stuck.
 */
export function restorePageInteractivity(): void {
  if (typeof document === 'undefined') return;

  const html = document.documentElement;
  const body = document.body;

  html.style.removeProperty('overflow');
  html.style.removeProperty('touch-action');
  html.style.removeProperty('position');
  html.style.removeProperty('height');
  html.style.removeProperty('pointer-events');

  body.style.removeProperty('overflow');
  body.style.removeProperty('touch-action');
  body.style.removeProperty('position');
  body.style.removeProperty('height');
  body.style.removeProperty('pointer-events');

  const active = document.activeElement;
  if (active instanceof HTMLElement) active.blur();

  // Nudge WebKit hit-testing without briefly locking the page (that lock can stick).
  void body.offsetHeight;
  window.requestAnimationFrame(() => {
    window.scrollTo(window.scrollX, window.scrollY);
  });
}
