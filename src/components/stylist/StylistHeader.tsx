/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { NavigationTab, StylistFilterLens, UserProfile } from '../../types';
import { ArrowLeft, Sparkles, Sliders, RotateCcw, Compass, FolderOpen } from 'lucide-react';
import { resolveStylistPersona } from '../../data/stylistPersona';

interface StylistHeaderProps {
  profile: UserProfile;
  lens: StylistFilterLens;
  onOpenLensModal: () => void;
  onResetSession: () => void;
  onNavigateHome: () => void;
  onOpenDiscover?: () => void;
  onOpenLibrary?: () => void;
  newChatBusy?: boolean;
}

export const StylistHeader: React.FC<StylistHeaderProps> = ({
  profile,
  lens,
  onOpenLensModal,
  onResetSession,
  onNavigateHome,
  onOpenDiscover,
  onOpenLibrary,
  newChatBusy = false,
}) => {
  const stylist = resolveStylistPersona(profile);
  return (
    <div className="bg-white/95 backdrop-blur-sm border-b border-[#242326]/10 px-4 sm:px-6 lg:px-8 py-2 sm:py-2.5 shrink-0 z-30">
      <div className="max-w-3xl mx-auto flex items-center justify-between gap-2">
        {/* Left: Back affordance + Stylist info */}
        <div className="flex items-center gap-2 min-w-0 flex-1">
          <button
            onClick={onNavigateHome}
            className="w-10 h-10 rounded-full bg-[#F6F2EC] hover:bg-[#E5CDBE]/30 text-[#5C585E] hover:text-[#242326] flex items-center justify-center border border-[#242326]/5 transition-colors cursor-pointer shrink-0"
            aria-label="Back to home"
            title="Back to Home"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>

          <div className="flex items-center gap-2 min-w-0">
            <div className="relative shrink-0">
              <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-gradient-to-tr from-[#9C6A61] to-[#B49361] text-white flex items-center justify-center shadow-xs">
                <Sparkles className="w-5 h-5 text-white" />
              </div>
              {/* Online indicator */}
              <span className="absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full bg-emerald-500 ring-2 ring-white" />
            </div>

            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h1 className="font-serif text-sm sm:text-base font-semibold text-[#242326] leading-none">
                  {stylist.name}
                </h1>
                <span className="hidden sm:inline text-[10px] uppercase font-bold tracking-wider px-1.5 py-0.5 rounded-sm bg-[#9C6A61]/10 text-[#9C6A61]">
                  Personal Stylist
                </span>
              </div>
              <p className="text-[11px] text-[#5C585E] mt-0.5 truncate">
                Calibrated for {profile.personal.firstName || 'You'} · {profile.styles[0] || 'Classic Elegance'}
              </p>
            </div>
          </div>
        </div>

        {/* Right: Active styling lens badge + Restart session */}
        <div className="flex items-center gap-2 shrink-0">
          {/* Active Lens trigger */}
          <button
            onClick={onOpenLensModal}
            className="inline-flex items-center justify-center gap-1.5 w-10 h-10 sm:w-auto sm:h-auto sm:px-3 sm:py-1.5 rounded-full bg-[#FAF7F2] hover:bg-[#F6F2EC] border border-[#242326]/10 text-xs font-medium text-[#242326] transition-colors cursor-pointer"
            title="Adjust styling lens"
            aria-label={`Adjust styling lens: ${lens.occasion}`}
          >
            <Sliders className="w-3.5 h-3.5 text-[#9C6A61]" />
            <span className="hidden sm:inline truncate max-w-[130px]">{lens.occasion}</span>
          </button>

          {/* Chat library */}
          {onOpenLibrary && (
            <button
              onClick={onOpenLibrary}
              className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-full bg-[#FAF7F2] hover:bg-[#F6F2EC] border border-[#242326]/10 text-xs font-medium text-[#242326] transition-colors cursor-pointer"
              title="Open chat library"
            >
              <FolderOpen className="w-3.5 h-3.5 text-[#9C6A61]" />
              <span className="hidden sm:inline">Library</span>
            </button>
          )}

          {/* Explore Inspiration button */}
          {onOpenDiscover && (
            <button
              onClick={onOpenDiscover}
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#FAF7F2] hover:bg-[#F6F2EC] border border-[#242326]/10 text-xs font-medium text-[#242326] transition-colors cursor-pointer"
              title="Explore style discovery & outfit inspirations"
            >
              <Compass className="w-3.5 h-3.5 text-[#9C6A61]" />
              <span>Explore Inspiration</span>
            </button>
          )}

          {/* New consultation button — keeps prior chats in the library */}
          <button
            type="button"
            onClick={onResetSession}
            disabled={newChatBusy}
            className="inline-flex items-center gap-1 px-2.5 sm:px-3 py-1.5 rounded-full bg-white hover:bg-[#FAF7F2] border border-[#242326]/12 text-xs font-medium text-[#5C585E] hover:text-[#242326] transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-wait"
            title="Start a new chat (previous chats stay in your library)"
            data-testid="stylist-new-chat"
          >
            <RotateCcw className={`w-3.5 h-3.5 ${newChatBusy ? 'animate-spin' : ''}`} />
            <span className="hidden sm:inline">{newChatBusy ? 'Starting…' : 'New Chat'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
