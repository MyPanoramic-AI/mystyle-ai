/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useState } from 'react';
import {
  UserProfile,
  TemporaryPhotos,
  PersonalDetails,
  ClothingSizes,
  ColourPreferences,
  ShoppingPreferences,
  ShoePreferences,
  StylistPersona,
} from '../../types';
import { Step2PersonalDetails } from '../onboarding/Step2PersonalDetails';
import { Step3ClothingSizes } from '../onboarding/Step3ClothingSizes';
import { Step4PersonalStyle } from '../onboarding/Step4PersonalStyle';
import { Step5ColoursPreferences } from '../onboarding/Step5ColoursPreferences';
import { Step6ShoppingPreferences } from '../onboarding/Step6ShoppingPreferences';
import { Step7StylistPersona } from '../onboarding/Step7StylistPersona';
import { Step7Photographs } from '../onboarding/Step7Photographs';
import {
  Step9Permissions,
  persistPermissionDraft,
  type PermissionDraft,
} from '../onboarding/Step9Permissions';
import {
  PROFILE_WIZARD_STEPS,
  profileWizardStepIndex,
  type ProfileWizardStepId,
} from '../onboarding/onboardingSteps';
import type { EditableSection } from './EditSectionModal';
import type { ProfilePhotoSlot } from '../../services/accountApi';
import { ArrowLeft, X } from 'lucide-react';

interface ProfileSectionWizardProps {
  startSection: EditableSection;
  profile: UserProfile;
  photos: TemporaryPhotos;
  onSaveProfile: (updated: UserProfile) => void | Promise<void>;
  onUpdatePhotos: (photos: TemporaryPhotos) => void;
  onClose: () => void;
  usesAccount?: boolean;
  storageConsentGranted?: boolean;
  onGrantStorageConsent?: () => Promise<void>;
  onUploadPhotoSlot?: (slot: ProfilePhotoSlot, imageBase64: string) => Promise<{ mediaId: string }>;
  onDeletePhotoSlot?: (slot: ProfilePhotoSlot) => Promise<void>;
}

function sectionToWizardId(section: EditableSection): ProfileWizardStepId {
  if (section === 'shoes') return 'sizes';
  if (section === 'permissions') return 'permissions';
  return section;
}

export const ProfileSectionWizard: React.FC<ProfileSectionWizardProps> = ({
  startSection,
  profile: initialProfile,
  photos: initialPhotos,
  onSaveProfile,
  onUpdatePhotos,
  onClose,
  usesAccount = false,
  storageConsentGranted = false,
  onGrantStorageConsent,
  onUploadPhotoSlot,
  onDeletePhotoSlot,
}) => {
  const startIndex = Math.max(0, profileWizardStepIndex(sectionToWizardId(startSection)));
  const [stepIndex, setStepIndex] = useState(startIndex);
  const [profile, setProfile] = useState<UserProfile>(initialProfile);
  const [photos, setPhotos] = useState<TemporaryPhotos>(initialPhotos);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [stepIndex]);

  const total = PROFILE_WIZARD_STEPS.length;
  const current = PROFILE_WIZARD_STEPS[stepIndex];
  const isLast = stepIndex >= total - 1;

  const goNext = () => {
    if (stepIndex < total - 1) {
      setStepIndex((prev) => prev + 1);
    }
  };

  const goBack = () => {
    if (stepIndex > 0) {
      setStepIndex((prev) => prev - 1);
    } else {
      onClose();
    }
  };

  const persistProfile = async (next: UserProfile) => {
    const finished: UserProfile = {
      ...next,
      lastUpdated: new Date().toISOString(),
    };
    setProfile(finished);
    await onSaveProfile(finished);
  };

  const handlePersonal = async (data: PersonalDetails) => {
    const next = { ...profile, personal: data };
    await persistProfile(next);
    goNext();
  };

  const handleSizes = async (data: ClothingSizes, shoePreferences: ShoePreferences) => {
    const next = { ...profile, sizes: data, shoePreferences };
    await persistProfile(next);
    goNext();
  };

  const handleStyles = async (styles: string[]) => {
    const next = { ...profile, styles };
    await persistProfile(next);
    goNext();
  };

  const handleColours = async (data: ColourPreferences) => {
    const next = { ...profile, colours: data };
    await persistProfile(next);
    goNext();
  };

  const handleShopping = async (data: ShoppingPreferences) => {
    const next = { ...profile, shopping: data };
    await persistProfile(next);
    goNext();
  };

  const handleStylist = async (stylistPersona: StylistPersona) => {
    const next = { ...profile, stylistPersona };
    await persistProfile(next);
    goNext();
  };

  const handlePhotographs = async () => {
    onUpdatePhotos(photos);
    goNext();
  };

  const handlePermissions = async (draft: PermissionDraft) => {
    if (saving) return;
    setSaving(true);
    setSaveError(null);
    try {
      await persistPermissionDraft(draft, usesAccount);
      if (draft.private_photo_storage && onGrantStorageConsent && !storageConsentGranted) {
        await onGrantStorageConsent();
      }
      onUpdatePhotos(photos);
      await persistProfile(profile);
      onClose();
    } catch (error) {
      setSaveError(error instanceof Error ? error.message : 'Could not save this page.');
      throw error;
    } finally {
      setSaving(false);
    }
  };

  const handleSkip = async () => {
    if (isLast) {
      onUpdatePhotos(photos);
      await persistProfile(profile);
      onClose();
      return;
    }
    goNext();
  };

  return (
    <div className="min-h-[70vh] flex flex-col animate-fadeIn">
      <header className="sticky top-[calc(3.5rem+env(safe-area-inset-top,0px))] sm:top-[calc(4rem+env(safe-area-inset-top,0px))] z-30 -mx-3 sm:-mx-6 lg:-mx-8 px-3 sm:px-6 lg:px-8 py-3 bg-[#F6F2EC]/95 backdrop-blur-md border-b border-[#242326]/8">
        <div className="max-w-2xl mx-auto flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={goBack}
            className="inline-flex items-center gap-1.5 min-h-11 text-xs font-medium text-[#5C585E] hover:text-[#242326] cursor-pointer"
            aria-label={stepIndex === 0 ? 'Back to profile pages' : 'Previous page'}
          >
            <ArrowLeft className="w-4 h-4" />
            <span className="hidden sm:inline">{stepIndex === 0 ? 'All pages' : 'Back'}</span>
          </button>

          <div className="flex-1 max-w-xs text-center px-2">
            <div className="flex items-center justify-between text-[11px] font-medium text-[#5C585E] mb-1.5">
              <span className="truncate">{current.title}</span>
              <span className="font-mono shrink-0">{stepIndex + 1} of {total}</span>
            </div>
            <div className="w-full h-1.5 bg-[#E5CDBE]/40 rounded-full overflow-hidden">
              <div
                className="h-full bg-[#9C6A61] transition-all duration-300 rounded-full"
                style={{ width: `${((stepIndex + 1) / total) * 100}%` }}
              />
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="min-h-11 min-w-11 inline-flex items-center justify-center rounded-full text-[#5C585E] hover:text-[#242326] hover:bg-white/70 cursor-pointer"
            aria-label="Close profile editor"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </header>

      <div className="flex-1 max-w-2xl mx-auto w-full py-4 sm:py-6">
        {current.id === 'personal' && (
          <Step2PersonalDetails
            initialData={profile.personal}
            onContinue={(data) => { void handlePersonal(data); }}
            onBack={goBack}
            onSkip={() => { void handleSkip(); }}
            stepLabel={`Page ${stepIndex + 1} of ${total} · ${current.title}`}
          />
        )}

        {current.id === 'sizes' && (
          <Step3ClothingSizes
            initialData={profile.sizes}
            initialShoePreferences={profile.shoePreferences}
            onContinue={(data, shoes) => { void handleSizes(data, shoes); }}
            onBack={goBack}
            onSkip={() => { void handleSkip(); }}
            stepLabel={`Page ${stepIndex + 1} of ${total} · ${current.title}`}
          />
        )}

        {current.id === 'styles' && (
          <Step4PersonalStyle
            initialStyles={profile.styles}
            onContinue={(styles) => { void handleStyles(styles); }}
            onBack={goBack}
            onSkip={() => { void handleSkip(); }}
            stepLabel={`Page ${stepIndex + 1} of ${total} · ${current.title}`}
          />
        )}

        {current.id === 'colours' && (
          <Step5ColoursPreferences
            initialData={profile.colours}
            onContinue={(data) => { void handleColours(data); }}
            onBack={goBack}
            onSkip={() => { void handleSkip(); }}
            stepLabel={`Page ${stepIndex + 1} of ${total} · ${current.title}`}
          />
        )}

        {current.id === 'shopping' && (
          <Step6ShoppingPreferences
            initialData={profile.shopping}
            onContinue={(data) => { void handleShopping(data); }}
            onBack={goBack}
            onSkip={() => { void handleSkip(); }}
            stepLabel={`Page ${stepIndex + 1} of ${total} · ${current.title}`}
          />
        )}

        {current.id === 'stylist' && (
          <Step7StylistPersona
            initialPersona={profile.stylistPersona}
            onContinue={(persona) => { void handleStylist(persona); }}
            onBack={goBack}
            onSkip={() => { void handleSkip(); }}
            stepLabel={`Page ${stepIndex + 1} of ${total} · ${current.title}`}
          />
        )}

        {current.id === 'photos' && (
          <Step7Photographs
            photos={photos}
            onUpdatePhotos={(next) => {
              setPhotos(next);
              onUpdatePhotos(next);
            }}
            onContinue={() => { void handlePhotographs(); }}
            onBack={goBack}
            onSkip={() => { void handleSkip(); }}
            usesAccount={usesAccount}
            storageConsentGranted={storageConsentGranted}
            onGrantStorageConsent={onGrantStorageConsent}
            onUploadSlot={onUploadPhotoSlot}
            onDeleteSlot={onDeletePhotoSlot}
            stepLabel={`Page ${stepIndex + 1} of ${total} · ${current.title}`}
          />
        )}

        {current.id === 'permissions' && (
          <Step9Permissions
            usesAccount={usesAccount}
            onContinue={handlePermissions}
            onBack={goBack}
            onSkip={() => { void handleSkip(); }}
            finishLabel="Save & finish"
            stepLabel={`Page ${stepIndex + 1} of ${total} · ${current.title}`}
          />
        )}

        {saving ? <p className="mt-4 text-sm text-[#5C585E]">Saving…</p> : null}
        {saveError ? <p className="mt-4 text-sm text-[#9C6A61]" role="alert">{saveError}</p> : null}
      </div>
    </div>
  );
};
