/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useRef } from 'react';
import { NavigationTab } from '../../types';
import { Home, Sparkles, Camera, ShoppingBag, User, Shirt, Layers } from 'lucide-react';

interface BottomNavProps {
  currentTab: NavigationTab;
  onNavigate: (tab: NavigationTab) => void;
}

const NAV_ITEMS: Array<{
  id: NavigationTab;
  label: string;
  shortLabel: string;
  icon: typeof Home;
}> = [
  { id: 'home', label: 'Home', shortLabel: 'Home', icon: Home },
  { id: 'stylist', label: 'My Stylist', shortLabel: 'Stylist', icon: Sparkles },
  { id: 'try-on', label: 'Fitting Room', shortLabel: 'Fit', icon: Camera },
  { id: 'shop', label: 'Shop', shortLabel: 'Shop', icon: ShoppingBag },
  { id: 'wardrobe', label: 'Wardrobe', shortLabel: 'Closet', icon: Shirt },
  { id: 'capsule', label: 'Capsule', shortLabel: 'Cap', icon: Layers },
  { id: 'profile', label: 'Profile', shortLabel: 'You', icon: User },
];

export const BottomNav: React.FC<BottomNavProps> = ({ currentTab, onNavigate }) => {
  const scrollerRef = useRef<HTMLDivElement>(null);
  const activeRef = useRef<HTMLButtonElement>(null);

  // Keep the active tab visible when it changes (including from content swipe).
  useEffect(() => {
    const scroller = scrollerRef.current;
    const active = activeRef.current;
    if (!scroller || !active) return;

    const scrollerRect = scroller.getBoundingClientRect();
    const activeRect = active.getBoundingClientRect();
    const pad = 16;
    if (activeRect.left < scrollerRect.left + pad) {
      scroller.scrollBy({ left: activeRect.left - scrollerRect.left - pad, behavior: 'smooth' });
      return;
    }
    if (activeRect.right > scrollerRect.right - pad) {
      scroller.scrollBy({ left: activeRect.right - scrollerRect.right + pad, behavior: 'smooth' });
    }
  }, [currentTab]);

  return (
    <nav
      className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/98 backdrop-blur-md border-t border-[#242326]/15 pb-safe shadow-[0_-6px_28px_rgba(36,35,38,0.1)]"
      aria-label="Mobile Navigation"
      data-nav-swipe-ignore="true"
    >
      <div
        ref={scrollerRef}
        className="flex items-stretch h-[4.5rem] max-w-lg mx-auto overflow-x-auto overscroll-x-contain touch-pan-x no-scrollbar scroll-smooth snap-x snap-mandatory px-1"
        style={{ WebkitOverflowScrolling: 'touch' }}
      >
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = currentTab === item.id;

          return (
            <button
              key={item.id}
              ref={isActive ? activeRef : undefined}
              type="button"
              data-howto-target={item.id}
              onClick={() => onNavigate(item.id)}
              className="flex flex-col items-center justify-center shrink-0 snap-center min-h-[52px] w-[4.65rem] sm:w-[5.1rem] px-1 py-1.5 transition-all group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#9C6A61]/40 rounded-lg"
              aria-label={item.label}
              aria-current={isActive ? 'page' : undefined}
              title={item.label}
            >
              <div
                className={`w-10 h-8 rounded-xl flex items-center justify-center transition-all ${
                  isActive
                    ? 'text-[#91635a] bg-[#9C6A61]/15'
                    : 'text-[#4A464C] group-hover:text-[#242326]'
                }`}
              >
                <Icon
                  className={`w-5 h-5 sm:w-[22px] sm:h-[22px] transition-transform ${
                    isActive ? 'stroke-[2.5px]' : 'stroke-[2px]'
                  }`}
                />
              </div>
              <span
                className={`text-[10px] sm:text-[11px] tracking-tight leading-tight mt-0.5 max-w-full truncate px-0.5 transition-colors ${
                  isActive
                    ? 'font-semibold text-[#91635a]'
                    : 'font-medium text-[#4A464C] group-hover:text-[#242326]'
                }`}
              >
                <span className="sm:hidden">{item.shortLabel}</span>
                <span className="hidden sm:inline">{item.label}</span>
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
};
