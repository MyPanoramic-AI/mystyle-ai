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
    <div className="bg-[#F6F2EC]/95 backdrop-blur-sm border-b border-[#242326]/8 px-3 sm:px-4 py-1.5 shrink-0 z-30 pt-safe">
      <div className="max-w-3xl mx-auto flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0 flex-1">
          <button
            onClick={onNavigateHome}
            className="w-8 h-8 rounded-lg text-[#5C585E] hover:bg-[#242326]/6 hover:text-[#242326] flex items-center justify-center transition-colors cursor-pointer shrink-0"
            aria-label="Back to home"
            title="Back to Home"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>

          <div className="flex items-center gap-2 min-w-0">
            <div className="relative shrink-0">
              <div className="w-7 h-7 rounded-full bg-gradient-to-tr from-[#9C6A61] to-[#B49361] text-white flex items-center justify-center">
                <Sparkles className="w-3.5 h-3.5 text-white" />
              </div>
              <span className="absolute -bottom-0.5 -right-0.5 w-2 h-2 rounded-full bg-emerald-500 ring-2 ring-[#F6F2EC]" />
            </div>
            <div className="min-w-0">
              <h1 className="font-serif text-sm font-semibold text-[#242326] leading-none truncate">
                {stylist.name}
              </h1>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-0.5 sm:gap-1 shrink-0">
          <button
            onClick={onOpenLensModal}
            className="inline-flex items-center justify-center gap-1 w-8 h-8 sm:w-auto sm:h-8 sm:px-2.5 rounded-lg text-[#5C585E] hover:bg-[#242326]/6 hover:text-[#242326] transition-colors cursor-pointer"
            title="Adjust styling lens"
            aria-label={`Adjust styling lens: ${lens.occasion}`}
          >
            <Sliders className="w-3.5 h-3.5" />
            <span className="hidden md:inline text-[11px] font-medium truncate max-w-[110px]">{lens.occasion}</span>
          </button>

          {onOpenLibrary && (
            <button
              onClick={onOpenLibrary}
              className="inline-flex items-center justify-center w-8 h-8 rounded-lg text-[#5C585E] hover:bg-[#242326]/6 hover:text-[#242326] transition-colors cursor-pointer"
              title="Open chat library"
              aria-label="Open chat library"
            >
              <FolderOpen className="w-3.5 h-3.5" />
            </button>
          )}

          {onOpenDiscover && (
            <button
              onClick={onOpenDiscover}
              className="hidden sm:inline-flex items-center justify-center w-8 h-8 rounded-lg text-[#5C585E] hover:bg-[#242326]/6 hover:text-[#242326] transition-colors cursor-pointer"
              title="Explore style discovery"
              aria-label="Explore Inspiration"
            >
              <Compass className="w-3.5 h-3.5" />
            </button>
          )}

          <button
            type="button"
            onClick={onResetSession}
            disabled={newChatBusy}
            className="inline-flex items-center gap-1 h-8 px-2 sm:px-2.5 rounded-lg text-[11px] font-medium text-[#5C585E] hover:bg-[#242326]/6 hover:text-[#242326] transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-wait"
            title="Start a new chat (previous chats stay in your library)"
            data-testid="stylist-new-chat"
          >
            <RotateCcw className={`w-3.5 h-3.5 ${newChatBusy ? 'animate-spin' : ''}`} />
            <span className="hidden sm:inline">{newChatBusy ? 'Starting…' : 'New'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
