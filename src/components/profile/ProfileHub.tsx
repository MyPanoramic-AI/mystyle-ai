/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import {
  ArrowRight,
  BookOpen,
  Camera,
  Coins,
  Crown,
  Heart,
  Layers,
  MessageCircle,
  Palette,
  RotateCcw,
  Ruler,
  Settings,
  Shield,
  ShoppingBag,
  Sparkles,
  User,
  Users,
} from 'lucide-react';
import type { UserProfile, TemporaryPhotos } from '../../types';
import type { EditableSection } from './EditSectionModal';
import type { MembershipSubpageTab } from '../../types/membership';
import { PROFILE_WIZARD_STEPS } from '../onboarding/onboardingSteps';
import { WhatsAppConnectPanel } from './WhatsAppConnectPanel';
import { resolveStylistPersona } from '../../data/stylistPersona';

const SECTION_ICONS: Record<string, React.ComponentType<{ className?: string }>> = {
  personal: User,
  sizes: Ruler,
  styles: Sparkles,
  colours: Palette,
  shopping: ShoppingBag,
  stylist: MessageCircle,
  photos: Camera,
  permissions: Shield,
};

interface ProfileHubProps {
  profile: UserProfile;
  photos: TemporaryPhotos;
  accountEmail?: string | null;
  saveMessage?: string | null;
  completeness: number;
  membershipLabel: string;
  membershipStatus: string;
  membershipRenewsOn: string;
  membershipBillingCycle: string;
  totalCredits: number | string;
  usesAccount?: boolean;
  wardrobePieceCount: number;
  familyMemberCount: number;
  onOpenSection: (section: EditableSection) => void;
  onOpenLooks: () => void;
  onContinueSequential: () => void;
  onLogout?: () => void;
  onRestartOnboarding: () => void;
  onStartHowToTour?: () => void;
  onOpenSavedLooks?: () => void;
  onOpenFamily?: () => void;
  onOpenWardrobe?: (tab?: 'pieces' | 'studio' | 'outfits' | 'planner' | 'gaps') => void;
  onOpenBeautyStudio?: () => void;
  onOpenMembership?: (tab?: MembershipSubpageTab, privacyFocusPurpose?: string | null) => void;
  onUnauthenticated?: () => void;
}

export const ProfileHub: React.FC<ProfileHubProps> = ({
  profile,
  photos,
  accountEmail,
  saveMessage,
  completeness,
  membershipLabel,
  membershipStatus,
  membershipRenewsOn,
  membershipBillingCycle,
  totalCredits,
  usesAccount = false,
  wardrobePieceCount,
  familyMemberCount,
  onOpenSection,
  onOpenLooks,
  onContinueSequential,
  onLogout,
  onRestartOnboarding,
  onStartHowToTour,
  onOpenSavedLooks,
  onOpenFamily,
  onOpenWardrobe,
  onOpenBeautyStudio,
  onOpenMembership,
  onUnauthenticated,
}) => {
  const stylistPersona = resolveStylistPersona(profile);
  const hasStyleAvatar = Boolean(photos.styleAvatarMediaId && photos.styleAvatarUrl);

  const profilePages = PROFILE_WIZARD_STEPS.map((step) => {
    const Icon = SECTION_ICONS[step.id] ?? User;
    return { id: step.id as EditableSection | 'permissions', title: step.title, Icon };
  });

  return (
    <div className="max-w-2xl mx-auto space-y-5 animate-fadeIn pb-6">
      <div className="rounded-3xl bg-white border border-[#242326]/10 p-5 sm:p-6 shadow-sm">
        <div className="flex flex-col sm:flex-row items-center sm:items-start gap-4">
          <div className="relative w-20 h-20 rounded-3xl overflow-hidden bg-[#E5CDBE] border-2 border-[#B49361]/30 flex items-center justify-center font-serif text-3xl font-bold text-[#242326] shrink-0">
            {photos.profilePhotoUrl ? (
              <img src={photos.profilePhotoUrl} alt={profile.personal.firstName} className="w-full h-full object-cover" />
            ) : (
              profile.personal.firstName.charAt(0)
            )}
          </div>

          <div className="flex-1 text-center sm:text-left min-w-0">
            <h1 className="font-serif text-2xl sm:text-3xl font-semibold text-[#242326]">
              {profile.personal.firstName}
            </h1>
            <p className="text-xs text-[#5C585E] mt-1">
              {profile.personal.country}
              {accountEmail ? ` · ${accountEmail}` : ''}
            </p>
            <p className="text-[11px] text-[#5C585E] mt-2">
              Style profile {completeness}% complete · each topic opens on its own page
            </p>
            {saveMessage ? <p className="mt-2 text-sm text-[#9C6A61]" role="status">{saveMessage}</p> : null}
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-center sm:justify-start gap-2">
          <button
            type="button"
            onClick={onContinueSequential}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-[#9C6A61] hover:bg-[#8A5B53] rounded-xl transition-all cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5" />
            Continue profile pages
          </button>
          {onStartHowToTour ? (
            <button
              type="button"
              onClick={onStartHowToTour}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#5C585E] hover:text-[#242326] bg-[#F6F2EC] border border-[#242326]/8 rounded-xl cursor-pointer"
            >
              <BookOpen className="w-3.5 h-3.5 text-[#9C6A61]" />
              How to use
            </button>
          ) : null}
          <button
            type="button"
            onClick={onRestartOnboarding}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#5C585E] hover:text-[#242326] bg-[#F6F2EC] border border-[#242326]/8 rounded-xl cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5 text-[#9C6A61]" />
            Retake Style Quiz
          </button>
          {onLogout ? (
            <button
              type="button"
              onClick={onLogout}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#5C585E] hover:text-[#242326] bg-[#F6F2EC] border border-[#242326]/8 rounded-xl cursor-pointer"
            >
              Sign out
            </button>
          ) : null}
        </div>
      </div>

      <div className="rounded-3xl bg-gradient-to-r from-[#242326] via-[#2e2c31] to-[#1e1c1f] text-white p-5 border border-[#B49361]/25">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <p className="font-serif text-lg font-semibold capitalize">{membershipLabel} Member</p>
            <p className="text-xs text-[#E5CDBE]/80 mt-0.5">
              {membershipStatus} · Renews {membershipRenewsOn} · {membershipBillingCycle}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => onOpenMembership?.('credits')}
              className="px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-white text-xs font-semibold border border-white/15 cursor-pointer inline-flex items-center gap-1.5"
            >
              <Coins className="w-3.5 h-3.5 text-[#B49361]" />
              {totalCredits} Credits
            </button>
            <button
              type="button"
              onClick={() => onOpenMembership?.('membership')}
              className="px-3.5 py-2 rounded-xl bg-[#B49361] hover:bg-[#a08152] text-white text-xs font-semibold cursor-pointer inline-flex items-center gap-1.5"
            >
              <Crown className="w-3.5 h-3.5" />
              Manage plan
            </button>
          </div>
        </div>
      </div>

      <section className="rounded-3xl bg-white border border-[#242326]/10 p-4 sm:p-5 shadow-sm">
        <div className="mb-3">
          <h2 className="font-serif text-lg font-semibold text-[#242326]">Profile pages</h2>
          <p className="text-xs text-[#5C585E] mt-0.5">Open one topic at a time. Use Next to move through them in order.</p>
        </div>
        <div className="space-y-2">
          {profilePages.map((page, index) => (
            <button
              key={page.id}
              type="button"
              onClick={() => onOpenSection(page.id)}
              className="w-full flex items-center gap-3 p-3.5 rounded-2xl bg-[#F6F2EC] hover:bg-[#E5CDBE]/35 border border-[#242326]/8 text-left transition-colors cursor-pointer"
            >
              <span className="w-8 h-8 rounded-xl bg-white border border-[#242326]/8 flex items-center justify-center text-[11px] font-mono text-[#9C6A61] shrink-0">
                {index + 1}
              </span>
              <span className="w-9 h-9 rounded-xl bg-[#9C6A61]/12 text-[#9C6A61] flex items-center justify-center shrink-0">
                <page.Icon className="w-4 h-4" />
              </span>
              <span className="flex-1 min-w-0">
                <span className="block text-sm font-semibold text-[#242326]">{page.title}</span>
                <span className="block text-[11px] text-[#5C585E]">Opens as its own page</span>
              </span>
              <ArrowRight className="w-4 h-4 text-[#9C6A61] shrink-0" />
            </button>
          ))}

          <button
            type="button"
            onClick={onOpenLooks}
            className="w-full flex items-center gap-3 p-3.5 rounded-2xl bg-[#F6F2EC] hover:bg-[#E5CDBE]/35 border border-[#242326]/8 text-left transition-colors cursor-pointer"
          >
            <span className="w-8 h-8 rounded-xl bg-white border border-[#242326]/8 flex items-center justify-center text-[11px] font-mono text-[#9C6A61] shrink-0">
              {profilePages.length + 1}
            </span>
            <span className="w-9 h-9 rounded-xl bg-[#9C6A61]/12 text-[#9C6A61] flex items-center justify-center shrink-0">
              <Sparkles className="w-4 h-4" />
            </span>
            <span className="flex-1 min-w-0">
              <span className="block text-sm font-semibold text-[#242326]">Virtual likeness</span>
              <span className="block text-[11px] text-[#5C585E]">
                {hasStyleAvatar ? 'Ready for looks & Fitting Room' : 'Create hairstyles, makeup, and silhouette'}
              </span>
            </span>
            <ArrowRight className="w-4 h-4 text-[#9C6A61] shrink-0" />
          </button>
        </div>
      </section>

      <section className="rounded-3xl bg-white border border-[#242326]/10 p-4 sm:p-5 shadow-sm space-y-2">
        <h2 className="font-serif text-lg font-semibold text-[#242326] mb-1">More</h2>

        {onOpenFamily ? (
          <button
            type="button"
            onClick={onOpenFamily}
            className="w-full flex items-center gap-3 p-3.5 rounded-2xl bg-[#FAF7F2] hover:bg-[#F6F2EC] border border-[#242326]/8 text-left cursor-pointer"
          >
            <Users className="w-4 h-4 text-[#9C6A61]" />
            <span className="flex-1 text-sm font-semibold text-[#242326]">Family styling</span>
            <span className="text-[11px] text-[#5C585E]">{familyMemberCount}</span>
            <ArrowRight className="w-4 h-4 text-[#9C6A61]" />
          </button>
        ) : null}

        {onOpenWardrobe ? (
          <button
            type="button"
            onClick={() => onOpenWardrobe('pieces')}
            className="w-full flex items-center gap-3 p-3.5 rounded-2xl bg-[#FAF7F2] hover:bg-[#F6F2EC] border border-[#242326]/8 text-left cursor-pointer"
          >
            <Layers className="w-4 h-4 text-[#9C6A61]" />
            <span className="flex-1 text-sm font-semibold text-[#242326]">Digital wardrobe</span>
            <span className="text-[11px] text-[#5C585E]">{wardrobePieceCount} pieces</span>
            <ArrowRight className="w-4 h-4 text-[#9C6A61]" />
          </button>
        ) : null}

        {onOpenSavedLooks ? (
          <button
            type="button"
            onClick={onOpenSavedLooks}
            className="w-full flex items-center gap-3 p-3.5 rounded-2xl bg-[#FAF7F2] hover:bg-[#F6F2EC] border border-[#242326]/8 text-left cursor-pointer"
          >
            <Heart className="w-4 h-4 text-[#9C6A61]" />
            <span className="flex-1 text-sm font-semibold text-[#242326]">Saved looks</span>
            <ArrowRight className="w-4 h-4 text-[#9C6A61]" />
          </button>
        ) : null}

        {onOpenBeautyStudio ? (
          <button
            type="button"
            onClick={onOpenBeautyStudio}
            className="w-full flex items-center gap-3 p-3.5 rounded-2xl bg-[#FAF7F2] hover:bg-[#F6F2EC] border border-[#242326]/8 text-left cursor-pointer"
          >
            <Sparkles className="w-4 h-4 text-[#B49361]" />
            <span className="flex-1 text-sm font-semibold text-[#242326]">Beauty studio</span>
            <ArrowRight className="w-4 h-4 text-[#9C6A61]" />
          </button>
        ) : null}

        <button
          type="button"
          onClick={() => onOpenMembership?.('settings')}
          className="w-full flex items-center gap-3 p-3.5 rounded-2xl bg-[#FAF7F2] hover:bg-[#F6F2EC] border border-[#242326]/8 text-left cursor-pointer"
        >
          <Settings className="w-4 h-4 text-[#9C6A61]" />
          <span className="flex-1 text-sm font-semibold text-[#242326]">Account settings</span>
          <ArrowRight className="w-4 h-4 text-[#9C6A61]" />
        </button>

        <button
          type="button"
          onClick={() => onOpenMembership?.('privacy')}
          className="w-full flex items-center gap-3 p-3.5 rounded-2xl bg-[#FAF7F2] hover:bg-[#F6F2EC] border border-[#242326]/8 text-left cursor-pointer"
        >
          <Shield className="w-4 h-4 text-[#B49361]" />
          <span className="flex-1 text-sm font-semibold text-[#242326]">Privacy & data</span>
          <ArrowRight className="w-4 h-4 text-[#9C6A61]" />
        </button>
      </section>

      <section className="rounded-3xl bg-white border border-[#242326]/10 p-4 sm:p-5 shadow-sm">
        <h2 className="font-serif text-base font-semibold text-[#242326] mb-2">
          WhatsApp with {stylistPersona.name}
        </h2>
        <WhatsAppConnectPanel
          enabled={usesAccount}
          stylistName={stylistPersona.name}
          onUnauthenticated={onUnauthenticated}
        />
      </section>
    </div>
  );
};
