import { useEffect, useRef, type RefObject } from 'react';
import type { NavigationTab } from '../types';

const NAV_ORDER: NavigationTab[] = [
  'home',
  'stylist',
  'try-on',
  'shop',
  'wardrobe',
  'capsule',
  'profile',
];

const MIN_DISTANCE_PX = 56;
const MAX_VERTICAL_RATIO = 0.65;
const MAX_DURATION_MS = 650;

function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return true;
  if (target.isContentEditable) return true;
  return Boolean(target.closest('input, textarea, select, [contenteditable="true"]'));
}

function isInsideHorizontalScroller(target: EventTarget | null): boolean {
  if (!(target instanceof Element)) return false;
  let node: HTMLElement | null = target instanceof HTMLElement ? target : target.parentElement;
  while (node && node !== document.body) {
    if (node.dataset.navSwipeIgnore === 'true') return true;
    const style = window.getComputedStyle(node);
    const overflowX = style.overflowX;
    if (
      (overflowX === 'auto' || overflowX === 'scroll' || overflowX === 'overlay')
      && node.scrollWidth > node.clientWidth + 4
    ) {
      return true;
    }
    node = node.parentElement;
  }
  return false;
}

/**
 * Mobile horizontal swipe on the main shell changes the bottom-nav tab.
 * Ignores inputs, the bottom nav strip itself, and nested horizontal carousels.
 */
export function useNavTabSwipe(
  enabled: boolean,
  currentTab: NavigationTab,
  onNavigate: (tab: NavigationTab) => void,
  targetRef: RefObject<HTMLElement | null>,
): void {
  const currentTabRef = useRef(currentTab);
  const onNavigateRef = useRef(onNavigate);

  useEffect(() => {
    currentTabRef.current = currentTab;
  }, [currentTab]);

  useEffect(() => {
    onNavigateRef.current = onNavigate;
  }, [onNavigate]);

  useEffect(() => {
    if (!enabled) return;
    const root = targetRef.current;
    if (!root) return;

    let startX = 0;
    let startY = 0;
    let startAt = 0;
    let tracking = false;
    let ignore = false;

    const onTouchStart = (event: TouchEvent) => {
      if (event.touches.length !== 1) {
        tracking = false;
        return;
      }
      const touch = event.touches[0];
      if (!touch) return;
      if (isEditableTarget(event.target) || isInsideHorizontalScroller(event.target)) {
        ignore = true;
        tracking = false;
        return;
      }
      ignore = false;
      tracking = true;
      startX = touch.clientX;
      startY = touch.clientY;
      startAt = Date.now();
    };

    const onTouchEnd = (event: TouchEvent) => {
      if (!tracking || ignore) {
        tracking = false;
        ignore = false;
        return;
      }
      tracking = false;
      const touch = event.changedTouches[0];
      if (!touch) return;

      const dx = touch.clientX - startX;
      const dy = touch.clientY - startY;
      const elapsed = Date.now() - startAt;
      if (elapsed > MAX_DURATION_MS) return;
      if (Math.abs(dx) < MIN_DISTANCE_PX) return;
      if (Math.abs(dy) > Math.abs(dx) * MAX_VERTICAL_RATIO) return;

      const index = NAV_ORDER.indexOf(currentTabRef.current);
      if (index < 0) return;

      // Swipe left → next tab; swipe right → previous tab.
      const nextIndex = dx < 0 ? index + 1 : index - 1;
      if (nextIndex < 0 || nextIndex >= NAV_ORDER.length) return;
      onNavigateRef.current(NAV_ORDER[nextIndex]!);
    };

    const onTouchCancel = () => {
      tracking = false;
      ignore = false;
    };

    root.addEventListener('touchstart', onTouchStart, { passive: true });
    root.addEventListener('touchend', onTouchEnd, { passive: true });
    root.addEventListener('touchcancel', onTouchCancel, { passive: true });

    return () => {
      root.removeEventListener('touchstart', onTouchStart);
      root.removeEventListener('touchend', onTouchEnd);
      root.removeEventListener('touchcancel', onTouchCancel);
    };
  }, [enabled, targetRef]);
}

export const MOBILE_NAV_TAB_ORDER = NAV_ORDER;
