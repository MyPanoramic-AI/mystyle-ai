/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { NavigationTab } from '../../types';
import { Sparkles, User, Zap } from 'lucide-react';
import { MembershipSubpageTab } from '../../types/membership';
import { getCreditBalance } from '../../services/membershipService';
import { accountApi } from '../../services/accountApi';

interface TopHeaderProps {
  currentTab: NavigationTab;
  onNavigate: (tab: NavigationTab) => void;
  userAvatarName?: string;
  userAvatarPhoto?: string;
  onOpenMembership?: (tab?: MembershipSubpageTab) => void;
  usesAccount?: boolean;
}

export const TopHeader: React.FC<TopHeaderProps> = ({
  currentTab,
  onNavigate,
  userAvatarName = 'Nandi',
  userAvatarPhoto,
  onOpenMembership,
  usesAccount = false,
}) => {
  const [credits, setCredits] = React.useState(getCreditBalance());
  const [testCredits, setTestCredits] = React.useState<number | null>(null);

  React.useEffect(() => {
    if (usesAccount) return undefined;
    const handleUpdate = () => setCredits(getCreditBalance());
    window.addEventListener('mystyle_credits_updated', handleUpdate);
    return () => window.removeEventListener('mystyle_credits_updated', handleUpdate);
  }, [usesAccount]);

  React.useEffect(() => {
    if (!usesAccount) {
      setTestCredits(null);
      return undefined;
    }
    let cancelled = false;
    void accountApi.membershipCredits().then((state) => {
      if (!cancelled) setTestCredits(state.balance);
    }).catch(() => {
      if (!cancelled) setTestCredits(null);
    });
    return () => {
      cancelled = true;
    };
  }, [usesAccount, currentTab]);
  return (
    <header className="sticky top-0 z-40 bg-[#F6F2EC]/95 backdrop-blur-md border-b border-[#242326]/8 transition-all pt-safe">
        <div className="max-w-6xl mx-auto px-3 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-2 sm:gap-4">
        {/* Zone 1: Brand Wordmark (Single text element in editorial display face) */}
        <button
          onClick={() => onNavigate('home')}
          className="flex items-center gap-2 text-left group focus-visible:outline-none shrink-0 min-h-11"
        >
          <span className="font-serif text-xl sm:text-2xl font-bold tracking-tight text-[#242326] group-hover:text-[#91635a] transition-colors whitespace-nowrap">
            IStyleU
          </span>
        </button>

        {/* Zone 2: Nav Links for Desktop/Tablet (Single-line whitespace-nowrap) */}
          <nav className="hidden lg:flex items-center gap-3 xl:gap-5 text-sm font-medium text-[#5C585E]">
          <button
            data-howto-target="home"
            onClick={() => onNavigate('home')}
            className={`whitespace-nowrap transition-colors py-1 cursor-pointer ${
              currentTab === 'home'
                ? 'text-[#242326] font-semibold border-b-2 border-[#9C6A61]'
                : 'hover:text-[#242326]'
            }`}
          >
            Home
          </button>
          <button
            data-howto-target="stylist"
            onClick={() => onNavigate('stylist')}
            className={`whitespace-nowrap transition-colors py-1 cursor-pointer ${
              currentTab === 'stylist'
                ? 'text-[#242326] font-semibold border-b-2 border-[#9C6A61]'
                : 'hover:text-[#242326]'
            }`}
          >
            My Stylist
          </button>
          <button
            data-howto-target="try-on"
            onClick={() => onNavigate('try-on')}
            className={`whitespace-nowrap transition-colors py-1 cursor-pointer ${
              currentTab === 'try-on'
                ? 'text-[#242326] font-semibold border-b-2 border-[#9C6A61]'
                : 'hover:text-[#242326]'
            }`}
          >
            Fitting Room
          </button>
          <button
            data-howto-target="shop"
            onClick={() => onNavigate('shop')}
            className={`whitespace-nowrap transition-colors py-1 cursor-pointer ${
              currentTab === 'shop'
                ? 'text-[#242326] font-semibold border-b-2 border-[#9C6A61]'
                : 'hover:text-[#242326]'
            }`}
          >
            Shop
          </button>
          <button
            data-howto-target="wardrobe"
            onClick={() => onNavigate('wardrobe')}
            className={`whitespace-nowrap transition-colors py-1 cursor-pointer ${
              currentTab === 'wardrobe'
                ? 'text-[#242326] font-semibold border-b-2 border-[#9C6A61]'
                : 'hover:text-[#242326]'
            }`}
          >
            Wardrobe
          </button>
          <button
            data-howto-target="capsule"
            onClick={() => onNavigate('capsule')}
            className={`whitespace-nowrap transition-colors py-1 cursor-pointer ${
              currentTab === 'capsule'
                ? 'text-[#242326] font-semibold border-b-2 border-[#9C6A61]'
                : 'hover:text-[#242326]'
            }`}
          >
            Capsule
          </button>
          <button
            data-howto-target="profile"
            onClick={() => onNavigate('profile')}
            className={`whitespace-nowrap transition-colors py-1 cursor-pointer ${
              currentTab === 'profile'
                ? 'text-[#242326] font-semibold border-b-2 border-[#9C6A61]'
                : 'hover:text-[#242326]'
            }`}
          >
            My Profile
          </button>
        </nav>

        {/* Zone 3: Primary Action / User virtual likeness affordance */}
        <div className="flex items-center gap-1.5 sm:gap-3 shrink-0 min-w-0">
          <button
            onClick={() => onNavigate('stylist')}
            className="hidden md:inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium text-white bg-[#9C6A61] rounded-lg hover:bg-[#8A5B53] transition-all cursor-pointer shadow-sm active:scale-95"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>Consult Stylist</span>
          </button>

          {/* AI Credit balance pill */}
          <button
            data-howto-target="credits"
            onClick={() => onOpenMembership ? onOpenMembership('credits') : onNavigate('profile')}
            title="View AI Credits & Membership"
            className="inline-flex items-center gap-1 max-w-[7.5rem] sm:max-w-none px-2 sm:px-2.5 py-1.5 min-h-9 rounded-full bg-white/80 hover:bg-white text-[10px] sm:text-[11px] font-semibold text-[#242326] border border-[#B49361]/30 hover:border-[#B49361] transition-all shadow-xs cursor-pointer active:scale-95"
          >
            <Sparkles className="w-3 h-3 text-[#866a40] shrink-0" />
            <span className="truncate">
              {usesAccount
                ? (testCredits === null ? 'Credits' : `${testCredits} credits`)
                : `${credits.remainingCredits} Credits`}
            </span>
          </button>

          {/* User profile virtual likeness trigger */}
          <button
            onClick={() => onNavigate('profile')}
            className="flex items-center gap-2 p-1 min-h-11 min-w-11 rounded-full hover:bg-[#E5CDBE]/30 active:scale-95 transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#9C6A61]"
          >
            <div className="w-9 h-9 rounded-full overflow-hidden bg-[#E5CDBE] text-[#242326] border border-[#B49361]/30 flex items-center justify-center font-serif text-sm font-semibold shadow-xs">
              {userAvatarPhoto ? (
                <img src={userAvatarPhoto} alt="" className="w-full h-full object-cover" />
              ) : (
                userAvatarName.charAt(0)
              )}
            </div>
            <span className="hidden xl:inline text-xs font-medium text-[#242326]">
              {userAvatarName}
            </span>
            <span className="sr-only">Open profile</span>
          </button>
        </div>
      </div>
    </header>
  );
};
