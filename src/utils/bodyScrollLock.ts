/**
 * Reference-counted body scroll lock for modals / lightboxes.
 * Avoids sticky overflow:hidden when several overlays open/close out of order.
 */
let lockCount = 0;

export function lockBodyScroll(): void {
  if (typeof document === 'undefined') return;
  lockCount += 1;
  if (lockCount === 1) {
    document.documentElement.style.overflow = 'hidden';
    document.body.style.overflow = 'hidden';
  }
}

export function unlockBodyScroll(): void {
  if (typeof document === 'undefined') return;
  lockCount = Math.max(0, lockCount - 1);
  if (lockCount === 0) {
    document.documentElement.style.removeProperty('overflow');
    document.body.style.removeProperty('overflow');
  }
}

/** Force-clear all locks (tour end, tab change, emergency restore). */
export function resetBodyScrollLocks(): void {
  lockCount = 0;
  if (typeof document === 'undefined') return;
  document.documentElement.style.removeProperty('overflow');
  document.body.style.removeProperty('overflow');
}
