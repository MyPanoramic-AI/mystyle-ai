/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useRef, useState } from 'react';
import { NavigationTab } from '../../types';
import { TopHeader } from './TopHeader';
import { BottomNav } from './BottomNav';
import { useNavTabSwipe } from '../../hooks/useNavTabSwipe';

import { MembershipSubpageTab } from '../../types/membership';

interface AppShellProps {
  currentTab: NavigationTab;
  onNavigate: (tab: NavigationTab) => void;
  userAvatarName?: string;
  userAvatarPhoto?: string;
  onOpenMembership?: (tab?: MembershipSubpageTab) => void;
  usesAccount?: boolean;
  /** When true (e.g. Membership/Discover hubs), do not lock the shell even if stylist is the active tab. */
  allowPageScroll?: boolean;
  children: React.ReactNode;
}

function useIsMobileNavViewport(): boolean {
  const [isMobile, setIsMobile] = useState(() => {
    if (typeof window === 'undefined') return false;
    return window.matchMedia('(max-width: 1023px)').matches;
  });

  useEffect(() => {
    const media = window.matchMedia('(max-width: 1023px)');
    const onChange = () => setIsMobile(media.matches);
    onChange();
    media.addEventListener('change', onChange);
    return () => media.removeEventListener('change', onChange);
  }, []);

  return isMobile;
}

export const AppShell: React.FC<AppShellProps> = ({
  currentTab,
  onNavigate,
  userAvatarName,
  userAvatarPhoto,
  onOpenMembership,
  usesAccount = false,
  allowPageScroll = false,
  children,
}) => {
  // Chat screens need a fixed viewport height so the message list scrolls in-place.
  // Subpages opened from stylist (privacy, membership, etc.) must be able to scroll.
  const lockViewport = currentTab === 'stylist' && !allowPageScroll;
  const shellRef = useRef<HTMLDivElement>(null);
  const isMobileNav = useIsMobileNavViewport();

  useNavTabSwipe(isMobileNav, currentTab, onNavigate, shellRef);

  return (
    <div
      ref={shellRef}
      className={`${
        lockViewport ? 'h-dvh max-h-dvh overflow-hidden' : 'min-h-dvh'
      } flex flex-col bg-[#F6F2EC] text-[#242326] overflow-x-clip w-full min-w-0`}
    >
      {/* Hide global top bar on stylist so chat can use a ChatGPT-like full viewport. */}
      {!lockViewport && (
        <TopHeader
          currentTab={currentTab}
          onNavigate={onNavigate}
          userAvatarName={userAvatarName}
          userAvatarPhoto={userAvatarPhoto}
          onOpenMembership={onOpenMembership}
          usesAccount={usesAccount}
        />
      )}

      {/* Main Content Area - room for bottom nav + home-indicator safe area on phones */}
      <main
        className={`flex-1 w-full min-w-0 mx-auto ${
          lockViewport
            ? 'max-w-none px-0 min-h-0 overflow-hidden flex flex-col pt-0 pb-[calc(4.5rem+env(safe-area-inset-bottom,0px))] lg:pb-0'
            : 'max-w-6xl px-3 sm:px-6 lg:px-8 pt-3 sm:pt-6 pb-nav lg:pb-16'
        }`}
      >
        {children}
      </main>

      {/* Mobile Fixed Bottom Navigation (hidden on desktop lg:) */}
      <BottomNav currentTab={currentTab} onNavigate={onNavigate} />
    </div>
  );
};
