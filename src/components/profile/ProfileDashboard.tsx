/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { UserProfile, TemporaryPhotos } from '../../types';
import { profileService } from '../../services/profileService';
import { EditableSection } from './EditSectionModal';
import { ProfileSectionWizard } from './ProfileSectionWizard';
import { ProfileHub } from './ProfileHub';
import { Button } from '../common/Button';
import {
  User,
  Ruler,
  Sparkles,
  Palette,
  ShoppingBag,
  Camera,
  RotateCcw,
  Pencil,
  CheckCircle2,
  ShieldAlert,
  ArrowRight,
  MapPin,
  Clock,
  Heart,
  Users,
  Layers,
  Footprints,
  MessageCircle,
  BookOpen,
  Maximize2,
  ChevronDown,
} from 'lucide-react';
import { savedLooksService } from '../../services/savedLooksService';
import { familyService } from '../../services/familyService';
import { getWardrobeItems, getWardrobeOutfits } from '../../services/wardrobeService';
import { getSavedBeautyLooks } from '../../services/beautyService';
import { getMembership, getCreditBalance } from '../../services/membershipService';
import { MembershipSubpageTab } from '../../types/membership';
import { Crown, Coins, Shield, Bell, Settings } from 'lucide-react';
import { AccountApiError, accountApi, type ProfilePhotoSlot } from '../../services/accountApi';
import { photosFromSlots } from '../../services/profilePhotosClient';
import { fromApiProfile } from '../../services/profileContract';
import { serverCodeToCataloguePlan } from '../../services/membershipPlanMap';
import type { UserMembership } from '../../types/membership';
import { dressPreferenceLabel } from '../../data/dressPreferences';
import { clothingGenderLabel } from '../../data/clothingGender';
import { formatHeight, formatWeight } from '../../utils/measurements';
import { estimateSilhouetteFromCm, SILHOUETTE_OPTIONS } from '../../utils/silhouette';
import { estimateSilhouetteFromPhotoUrls } from '../../utils/silhouetteFromPhoto';
import type { StylingSilhouetteId } from '../../types';
import {
  preferredShoeStyleLabel,
  shoeHeelComfortLabel,
  shoeHeelOccasionLabel,
} from '../../data/shoePreferences';
import {
  resolveStylistPersona,
  stylistAgeVibeLabel,
  stylistGenderLabel,
  stylistVoiceLabel,
  stylistAnswerLengthLabel,
  stylistAudioVoiceLabel,
} from '../../data/stylistPersona';
import { FamilyLinkInvitePanel } from '../family/FamilyLinkInvitePanel';
import { WhatsAppConnectPanel } from './WhatsAppConnectPanel';
import { ZoomableImageViewer } from '../common/ZoomableImageViewer';
import { lockBodyScroll, unlockBodyScroll } from '../../utils/bodyScrollLock';
import {
  AVATAR_HAIRSTYLE_PICK_COUNT,
} from '../../data/avatarHairstyles';
import {
  AVATAR_MAKEUP_PICK_COUNT,
} from '../../data/avatarMakeups';
import { mediaDisplayUrl } from '../../services/profilePhotosClient';
import type { HairstylePreviewCache, MakeupPreviewCache } from '../../services/accountApi';

interface ProfileDashboardProps {
  profile: UserProfile;
  photos: TemporaryPhotos;
  onUpdateProfile: (updated: UserProfile) => void | Promise<void>;
  accountEmail?: string | null;
  saveMessage?: string | null;
  onLogout?: () => void;
  onUpdatePhotos: (photos: TemporaryPhotos) => void;
  onRestartOnboarding: () => void;
  onStartHowToTour?: () => void;
  onOpenSavedLooks?: () => void;
  onOpenFamily?: () => void;
  onOpenWardrobe?: (tab?: 'pieces' | 'studio' | 'outfits' | 'planner' | 'gaps') => void;
  onOpenBeautyStudio?: () => void;
  onOpenMembership?: (tab?: MembershipSubpageTab, privacyFocusPurpose?: string | null) => void;
  wardrobeCounts?: { pieces: number; outfits: number } | null;
  usesAccount?: boolean;
  onUnauthenticated?: () => void;
  storageConsentGranted?: boolean;
  onGrantStorageConsent?: () => Promise<void>;
  onUploadPhotoSlot?: (slot: ProfilePhotoSlot, imageBase64: string) => Promise<{ mediaId: string }>;
  onDeletePhotoSlot?: (slot: ProfilePhotoSlot) => Promise<void>;
}

export const ProfileDashboard: React.FC<ProfileDashboardProps> = ({
  profile,
  photos,
  onUpdateProfile,
  onUpdatePhotos,
  accountEmail,
  saveMessage,
  onLogout,
  onRestartOnboarding,
  onStartHowToTour,
  onOpenSavedLooks,
  onOpenFamily,
  onOpenWardrobe,
  onOpenBeautyStudio,
  onOpenMembership,
  wardrobeCounts = null,
  usesAccount = false,
  onUnauthenticated,
  storageConsentGranted = false,
  onGrantStorageConsent,
  onUploadPhotoSlot,
  onDeletePhotoSlot,
}) => {
  const [activeEditSection, setActiveEditSection] = useState<EditableSection | null>(null);
  const [hubPage, setHubPage] = useState<'home' | 'looks'>('home');
  const openProfileWizard = (section: EditableSection = 'personal') => {
    setHubPage('home');
    setActiveEditSection(section);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };
  const openLooksPage = () => {
    setActiveEditSection(null);
    setHubPage('looks');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };
  const closeProfileWizard = () => {
    setActiveEditSection(null);
    setHubPage('home');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };
  const shoePrefs = {
    heelComfort: profile.shoePreferences?.heelComfort ?? 'no-preference' as const,
    heelOccasion: profile.shoePreferences?.heelOccasion ?? 'no-preference' as const,
    preferredStyles: profile.shoePreferences?.preferredStyles ?? [],
  };
  const shoePrefsConfigured = (
    shoePrefs.heelComfort !== 'no-preference'
    || shoePrefs.heelOccasion !== 'no-preference'
    || shoePrefs.preferredStyles.length > 0
  );
  const stylistPersona = resolveStylistPersona(profile);
  const [silhouetteBusy, setSilhouetteBusy] = useState(false);
  const [silhouetteMessage, setSilhouetteMessage] = useState<string | null>(null);
  const [avatarBusy, setAvatarBusy] = useState(false);
  const [avatarMessage, setAvatarMessage] = useState<string | null>(null);
  const [avatarExpanded, setAvatarExpanded] = useState(false);
  const [selectedAvatarHairstyles, setSelectedAvatarHairstyles] = useState<string[]>(
    () => (photos.styleAvatarHairstyles ?? []).slice(0, AVATAR_HAIRSTYLE_PICK_COUNT),
  );
  const [selectedAvatarMakeups, setSelectedAvatarMakeups] = useState<string[]>(
    () => (photos.styleAvatarMakeups ?? []).slice(0, AVATAR_MAKEUP_PICK_COUNT),
  );
  const [hairstylePreviewCache, setHairstylePreviewCache] = useState<HairstylePreviewCache | null>(null);
  const [hairstylePreviewBusy, setHairstylePreviewBusy] = useState(false);
  const [makeupPreviewCache, setMakeupPreviewCache] = useState<MakeupPreviewCache | null>(null);
  const [makeupPreviewBusy, setMakeupPreviewBusy] = useState(false);
  const [lookPrefsBusy, setLookPrefsBusy] = useState<'hair' | 'makeup' | null>(null);
  /** Temporary expand while editing an already-complete hair/makeup set. */
  const [hairReveal, setHairReveal] = useState(false);
  const [makeupReveal, setMakeupReveal] = useState(false);
  const [accountCreditBalance, setAccountCreditBalance] = useState<number | null>(null);
  const [accountMembership, setAccountMembership] = useState<UserMembership | null>(null);

  useEffect(() => {
    const saved = photos.styleAvatarHairstyles ?? [];
    if (!saved.length) return;
    setSelectedAvatarHairstyles((previous) => (previous.length === AVATAR_HAIRSTYLE_PICK_COUNT ? previous : saved.slice(0, AVATAR_HAIRSTYLE_PICK_COUNT)));
  }, [photos.styleAvatarHairstyles]);

  useEffect(() => {
    const saved = photos.styleAvatarMakeups ?? [];
    if (!saved.length) return;
    setSelectedAvatarMakeups((previous) => (previous.length === AVATAR_MAKEUP_PICK_COUNT ? previous : saved.slice(0, AVATAR_MAKEUP_PICK_COUNT)));
  }, [photos.styleAvatarMakeups]);

  const hairComplete = selectedAvatarHairstyles.length === AVATAR_HAIRSTYLE_PICK_COUNT;
  const makeupComplete = selectedAvatarMakeups.length === AVATAR_MAKEUP_PICK_COUNT;
  // Previews stay collapsed once four are selected; open only when none/incomplete, or after Change.
  const hairSectionOpen = !hairComplete || hairReveal;
  const makeupSectionOpen = !makeupComplete || makeupReveal;

  useEffect(() => {
    if (hairComplete) setHairReveal(false);
  }, [hairComplete]);

  useEffect(() => {
    if (makeupComplete) setMakeupReveal(false);
  }, [makeupComplete]);

  useEffect(() => {
    if (!usesAccount) {
      setHairstylePreviewCache(null);
      setMakeupPreviewCache(null);
      return undefined;
    }
    let cancelled = false;
    void Promise.all([
      accountApi.getHairstylePreviews(),
      accountApi.getMakeupPreviews(),
    ]).then(([hairResponse, makeupResponse]) => {
      if (cancelled) return;
      setHairstylePreviewCache(hairResponse.previews);
      setMakeupPreviewCache(makeupResponse.previews);
    }).catch(() => {
      if (cancelled) return;
      setHairstylePreviewCache(null);
      setMakeupPreviewCache(null);
    });
    return () => {
      cancelled = true;
    };
  }, [usesAccount, photos.portraitMediaId, photos.fullBodyFrontMediaId]);

  useEffect(() => {
    if (!avatarExpanded) return undefined;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setAvatarExpanded(false);
    };
    lockBodyScroll();
    window.addEventListener('keydown', onKey);
    return () => {
      unlockBodyScroll();
      window.removeEventListener('keydown', onKey);
    };
  }, [avatarExpanded]);

  useEffect(() => {
    if (!usesAccount) {
      setAccountCreditBalance(null);
      setAccountMembership(null);
      return undefined;
    }
    let cancelled = false;
    void Promise.all([
      accountApi.membershipCredits(),
      accountApi.membershipEntitlement(),
    ]).then(([creditState, entitlement]) => {
      if (cancelled) return;
      setAccountCreditBalance(creditState.balance);
      const planCode = entitlement.current?.planCode ?? 'FREE';
      const since = entitlement.current?.effectiveFrom ?? null;
      setAccountMembership({
        planId: serverCodeToCataloguePlan(planCode),
        billingCycle: 'monthly',
        status: entitlement.current?.status === 'active' ? 'active' : 'cancelled',
        renewsOn: entitlement.paymentsEnabled === true ? 'See billing provider' : 'No paid renewal — payments not connected',
        startedOn: since ? since.slice(0, 10) : '—',
        cancelAtPeriodEnd: false,
        cardLast4: '',
        paymentMethod: 'Payments not connected',
      });
    }).catch(() => {
      if (cancelled) return;
      setAccountCreditBalance(null);
      setAccountMembership(null);
    });
    return () => {
      cancelled = true;
    };
  }, [usesAccount]);

  const completeness = profileService.calculateCompleteness(profile);
  const hasFullBodyPhoto = Boolean(photos.fullBodyFrontUrl || photos.fullBodyBackUrl || photos.fullBodyAdditionalUrl);
  const canBakeAvatar = Boolean(photos.profilePhotoUrl && photos.fullBodyFrontUrl);
  const hasStyleAvatar = Boolean(photos.styleAvatarMediaId && photos.styleAvatarUrl);
  const hasBodyMeasures = Boolean(
    Number(profile.sizes.bustCm) > 0
    && Number(profile.sizes.waistCm) > 0
    && Number(profile.sizes.hipCm) > 0,
  );

  const toggleAvatarHairstyle = (label: string) => {
    setSelectedAvatarHairstyles((previous) => {
      if (previous.includes(label)) return previous.filter((item) => item !== label);
      if (previous.length >= AVATAR_HAIRSTYLE_PICK_COUNT) return previous;
      return [...previous, label];
    });
    setAvatarMessage(null);
  };

  const toggleAvatarMakeup = (label: string) => {
    setSelectedAvatarMakeups((previous) => {
      if (previous.includes(label)) return previous.filter((item) => item !== label);
      if (previous.length >= AVATAR_MAKEUP_PICK_COUNT) return previous;
      return [...previous, label];
    });
    setAvatarMessage(null);
  };

  const handleGenerateHairstylePreviews = async (force = false) => {
    if (!usesAccount) {
      setAvatarMessage('Sign in to preview hairstyles on your face.');
      return;
    }
    if (!canBakeAvatar) {
      setAvatarMessage('Upload a portrait and a full-body front photograph first.');
      openProfileWizard('photos');
      return;
    }
    setHairstylePreviewBusy(true);
    setAvatarMessage(null);
    try {
      const response = await accountApi.generateHairstylePreviews(force);
      setHairstylePreviewCache(response.previews);
      setAvatarMessage(
        response.previews
          ? `Previews ready using your ${response.previews.hair.colour}, ${response.previews.hair.lengthLabel} hair. Choose ${AVATAR_HAIRSTYLE_PICK_COUNT} looks — the first styles your virtual likeness.`
          : 'No hairstyle previews yet.',
      );
    } catch (error) {
      if (error instanceof AccountApiError && error.status === 401) {
        onUnauthenticated?.();
        return;
      }
      if (error instanceof AccountApiError && error.code === 'external_photo_ai_consent_required') {
        setAvatarMessage('Grant External AI photograph consent in Privacy, then generate hairstyle previews.');
        onOpenMembership?.('privacy', 'external_photo_ai');
        return;
      }
      setAvatarMessage(error instanceof AccountApiError ? error.message : 'Could not create hairstyle previews.');
    } finally {
      setHairstylePreviewBusy(false);
    }
  };

  const handleGenerateMakeupPreviews = async (force = false) => {
    if (!usesAccount) {
      setAvatarMessage('Sign in to preview makeup on your face.');
      return;
    }
    if (!canBakeAvatar) {
      setAvatarMessage('Upload a portrait and a full-body front photograph first.');
      openProfileWizard('photos');
      return;
    }
    setMakeupPreviewBusy(true);
    setAvatarMessage(null);
    try {
      const response = await accountApi.generateMakeupPreviews(force);
      setMakeupPreviewCache(response.previews);
      setAvatarMessage(
        response.previews
          ? `Makeup previews ready on your face. Choose ${AVATAR_MAKEUP_PICK_COUNT} looks — the first styles your virtual likeness.`
          : 'No makeup previews yet.',
      );
    } catch (error) {
      if (error instanceof AccountApiError && error.status === 401) {
        onUnauthenticated?.();
        return;
      }
      if (error instanceof AccountApiError && error.code === 'external_photo_ai_consent_required') {
        setAvatarMessage('Grant External AI photograph consent in Privacy, then generate makeup previews.');
        onOpenMembership?.('privacy', 'external_photo_ai');
        return;
      }
      setAvatarMessage(error instanceof AccountApiError ? error.message : 'Could not create makeup previews.');
    } finally {
      setMakeupPreviewBusy(false);
    }
  };

  const sameLookList = (a: string[], b: string[]) => (
    a.length === b.length && a.every((label, index) => label === b[index])
  );

  const hairPrefsDirty = selectedAvatarHairstyles.length === AVATAR_HAIRSTYLE_PICK_COUNT
    && !sameLookList(selectedAvatarHairstyles, photos.styleAvatarHairstyles ?? []);
  const makeupPrefsDirty = selectedAvatarMakeups.length === AVATAR_MAKEUP_PICK_COUNT
    && !sameLookList(selectedAvatarMakeups, photos.styleAvatarMakeups ?? []);

  const handleSaveLookPreferences = async (kind: 'hair' | 'makeup') => {
    if (!usesAccount) {
      setAvatarMessage('Sign in to save your look preferences.');
      return;
    }
    if (kind === 'hair' && selectedAvatarHairstyles.length !== AVATAR_HAIRSTYLE_PICK_COUNT) {
      setAvatarMessage(`Choose exactly ${AVATAR_HAIRSTYLE_PICK_COUNT} hairstyles before saving.`);
      return;
    }
    if (kind === 'makeup' && selectedAvatarMakeups.length !== AVATAR_MAKEUP_PICK_COUNT) {
      setAvatarMessage(`Choose exactly ${AVATAR_MAKEUP_PICK_COUNT} makeup looks before saving.`);
      return;
    }
    setLookPrefsBusy(kind);
    setAvatarMessage(null);
    try {
      const result = await accountApi.saveAvatarLookPreferences(
        kind === 'hair'
          ? { hairstyles: selectedAvatarHairstyles }
          : { makeups: selectedAvatarMakeups },
      );
      onUpdatePhotos(photosFromSlots({
        ...result.photos,
        styleAvatarHairstyles: result.hairstyles,
        styleAvatarMakeups: result.makeups,
      }));
      setSelectedAvatarHairstyles(result.hairstyles);
      setSelectedAvatarMakeups(result.makeups);
      if (kind === 'hair') setHairReveal(false);
      else setMakeupReveal(false);
      setAvatarMessage(
        kind === 'hair'
          ? 'Hairstyles saved. They stay selected after refresh.'
          : 'Makeup looks saved. They stay selected after refresh.',
      );
    } catch (error) {
      if (error instanceof AccountApiError && error.status === 401) {
        onUnauthenticated?.();
        return;
      }
      setAvatarMessage(error instanceof AccountApiError ? error.message : 'Could not save your selections.');
    } finally {
      setLookPrefsBusy(null);
    }
  };

  const handleBakeStyleAvatar = async () => {
    if (!usesAccount) {
      setAvatarMessage('Sign in to create a virtual likeness from your photographs.');
      return;
    }
    if (!canBakeAvatar) {
      setAvatarMessage('Upload a portrait and a full-body front photograph first.');
      openProfileWizard('photos');
      return;
    }
    if (selectedAvatarHairstyles.length !== AVATAR_HAIRSTYLE_PICK_COUNT) {
      setAvatarMessage(`Choose exactly ${AVATAR_HAIRSTYLE_PICK_COUNT} hairstyles — the first one styles your virtual likeness.`);
      return;
    }
    if (selectedAvatarMakeups.length !== AVATAR_MAKEUP_PICK_COUNT) {
      setAvatarMessage(`Choose exactly ${AVATAR_MAKEUP_PICK_COUNT} makeup looks — the first one styles your virtual likeness.`);
      return;
    }
    setAvatarBusy(true);
    setAvatarMessage(null);
    try {
      const result = await accountApi.bakeStyleAvatar(selectedAvatarHairstyles, selectedAvatarMakeups);
      onUpdatePhotos(photosFromSlots({
        ...result.photos,
        styleAvatarHairstyles: result.hairstyles ?? result.photos.styleAvatarHairstyles,
        styleAvatarMakeups: result.makeups ?? result.photos.styleAvatarMakeups,
      }));
      setSelectedAvatarHairstyles(result.hairstyles ?? selectedAvatarHairstyles);
      setSelectedAvatarMakeups(result.makeups ?? selectedAvatarMakeups);
      setAvatarMessage(
        hasStyleAvatar
          ? 'Your virtual likeness was refreshed with your four hairstyles and four makeup looks.'
          : 'Your virtual likeness is ready with your four hairstyles and four makeup looks.',
      );
    } catch (error) {
      if (error instanceof AccountApiError && error.status === 401) {
        onUnauthenticated?.();
        return;
      }
      if (error instanceof AccountApiError && error.code === 'external_photo_ai_consent_required') {
        setAvatarMessage('Grant External AI photograph consent in Privacy, then create your virtual likeness.');
        onOpenMembership?.('privacy', 'external_photo_ai');
        return;
      }
      setAvatarMessage(error instanceof AccountApiError ? error.message : 'Could not create your virtual likeness.');
    } finally {
      setAvatarBusy(false);
    }
  };

  const handleEstimateSilhouette = async () => {
    setSilhouetteBusy(true);
    setSilhouetteMessage(null);
    try {
      const hasFrontPhoto = Boolean(photos.fullBodyFrontUrl);

      // Prefer server vision from uploaded full-body photos when signed in.
      if (usesAccount && hasFrontPhoto) {
        try {
          const result = await accountApi.estimateSilhouette(true, undefined, { fromPhotos: true });
          if (result.profile) {
            await onUpdateProfile(fromApiProfile(result.profile));
          }
          setSilhouetteMessage(
            result.estimate.disclaimer
            || 'Styling silhouette determined from your full-body photographs.',
          );
          return;
        } catch (error) {
          if (error instanceof AccountApiError && error.status === 401) {
            onUnauthenticated?.();
            return;
          }
          if (error instanceof AccountApiError && error.code === 'external_photo_ai_consent_required') {
            setSilhouetteMessage('Grant External AI photograph consent in Privacy to analyse silhouette from your photos, or we can scan on this device.');
            onOpenMembership?.('privacy', 'external_photo_ai');
            // Fall through to on-device scan so the user still gets a result.
          } else if (!(error instanceof AccountApiError && (
            error.code === 'silhouette_vision_disabled'
            || error.code === 'silhouette_vision_failed'
            || error.code === 'ai_budget_exhausted'
          ))) {
            throw error;
          }
        }
      }

      if (hasFrontPhoto) {
        const scanned = await estimateSilhouetteFromPhotoUrls({
          frontUrl: photos.fullBodyFrontUrl,
          additionalUrl: photos.fullBodyAdditionalUrl,
          backUrl: photos.fullBodyBackUrl,
        });
        let fused = scanned;
        if (hasBodyMeasures) {
          const fromMeasures = estimateSilhouetteFromCm(
            Number(profile.sizes.bustCm),
            Number(profile.sizes.waistCm),
            Number(profile.sizes.hipCm),
          );
          if (fromMeasures.id === scanned.id) {
            fused = { ...scanned, confidence: 'high' };
          }
        }

        if (usesAccount) {
          const result = await accountApi.estimateSilhouette(true, {
            id: fused.id,
            confidence: fused.confidence,
          });
          if (result.profile) {
            await onUpdateProfile(fromApiProfile(result.profile));
          } else {
            await onUpdateProfile({
              ...profile,
              personal: {
                ...profile.personal,
                bodyShape: fused.id,
                bodyShapeLabel: fused.label,
                bodyShapeNote: fused.note,
                bodyShapeSource: 'photo_scan',
              },
            });
          }
          setSilhouetteMessage(
            result.estimate.disclaimer
            || 'Scanned your full-body photograph for styling proportions. Photos stayed on this device for the scan.',
          );
          return;
        }

        await onUpdateProfile({
          ...profile,
          personal: {
            ...profile.personal,
            bodyShape: fused.id,
            bodyShapeLabel: fused.label,
            bodyShapeNote: fused.note,
            bodyShapeSource: 'photo_scan',
          },
        });
        setSilhouetteMessage(
          'Scanned your full-body photograph for shoulder, waist, and hip proportions. Photos were not uploaded to an external AI.',
        );
        return;
      }

      if (!hasBodyMeasures) {
        setSilhouetteMessage('Add a full-body front photograph to scan your silhouette, or enter bust, waist, and hip in Sizes.');
        openProfileWizard('photos');
        return;
      }

      const estimated = estimateSilhouetteFromCm(
        Number(profile.sizes.bustCm),
        Number(profile.sizes.waistCm),
        Number(profile.sizes.hipCm),
      );

      if (usesAccount) {
        const result = await accountApi.estimateSilhouette(true);
        if (result.profile) {
          await onUpdateProfile(fromApiProfile(result.profile));
        } else {
          await onUpdateProfile({
            ...profile,
            personal: {
              ...profile.personal,
              bodyShape: estimated.id,
              bodyShapeLabel: estimated.label,
              bodyShapeNote: estimated.note,
              bodyShapeSource: 'measurements',
            },
          });
        }
        setSilhouetteMessage(
          `${result.estimate.disclaimer} Tip: add a full-body front photo to scan proportions from the image instead.`,
        );
        return;
      }

      await onUpdateProfile({
        ...profile,
        personal: {
          ...profile.personal,
          bodyShape: estimated.id,
          bodyShapeLabel: estimated.label,
          bodyShapeNote: estimated.note,
          bodyShapeSource: 'measurements',
        },
      });
      setSilhouetteMessage(
        'Estimated from bust, waist, and hip measurements. Add a full-body front photo to scan the image directly.',
      );
    } catch (error) {
      const message = error instanceof AccountApiError
        ? error.message
        : error instanceof Error
          ? error.message
          : 'Silhouette could not be estimated.';
      setSilhouetteMessage(message);
      if (
        error instanceof AccountApiError
        && (error.code === 'measurements_required' || /bust, waist, and hip/i.test(error.message))
      ) {
        openProfileWizard('sizes');
      } else if (!hasFullBodyPhoto) {
        openProfileWizard('photos');
      }
    } finally {
      setSilhouetteBusy(false);
    }
  };

  const handlePickSilhouette = async (id: StylingSilhouetteId) => {
    const option = SILHOUETTE_OPTIONS.find((item) => item.id === id);
    if (!option) return;
    setSilhouetteMessage(null);
    await onUpdateProfile({
      ...profile,
      personal: {
        ...profile.personal,
        bodyShape: option.id,
        bodyShapeLabel: option.label,
        bodyShapeNote: option.note,
        bodyShapeSource: 'manual',
      },
    });
  };
  const familyMembers = usesAccount ? [] : familyService.getFamilyMembers();
  const wardrobeItems = usesAccount ? [] : getWardrobeItems();
  const wardrobeOutfits = usesAccount ? [] : getWardrobeOutfits();
  const wardrobePieceCount = wardrobeCounts ? wardrobeCounts.pieces : wardrobeItems.length;
  const wardrobeOutfitCount = wardrobeCounts ? wardrobeCounts.outfits : wardrobeOutfits.length;
  const savedBeauty = usesAccount ? [] : getSavedBeautyLooks();
  const demoMembership = getMembership();
  const demoCredits = getCreditBalance();
  const membership = usesAccount && accountMembership ? accountMembership : demoMembership;
  const totalCredits = usesAccount
    ? (accountCreditBalance ?? 0)
    : demoCredits.remainingCredits + demoCredits.bonusCredits;

  if (activeEditSection) {
    return (
      <ProfileSectionWizard
        startSection={activeEditSection}
        profile={profile}
        photos={photos}
        onSaveProfile={onUpdateProfile}
        onUpdatePhotos={onUpdatePhotos}
        onClose={closeProfileWizard}
        usesAccount={usesAccount}
        storageConsentGranted={storageConsentGranted}
        onGrantStorageConsent={onGrantStorageConsent}
        onUploadPhotoSlot={onUploadPhotoSlot}
        onDeletePhotoSlot={onDeletePhotoSlot}
      />
    );
  }

  if (hubPage === 'looks') {
    return (
      <div className="max-w-2xl mx-auto space-y-4 animate-fadeIn pb-6">
        <button
          type="button"
          onClick={() => {
            setHubPage('home');
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          className="inline-flex items-center gap-1.5 min-h-11 text-xs font-medium text-[#5C585E] hover:text-[#242326] cursor-pointer"
        >
          <ArrowRight className="w-4 h-4 rotate-180" />
          Back to profile pages
        </button>
        <div className="grid grid-cols-1 gap-4">
        {/* CARD 6: PHOTO MANAGEMENT + SILHOUETTE */}
        <div className="rounded-3xl bg-white border border-[#242326]/10 p-5 sm:p-6 shadow-xs flex flex-col justify-between md:col-span-2">
          <div>
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-[#9C6A61]/15 text-[#9C6A61] flex items-center justify-center">
                  <Camera className="w-4 h-4" />
                </div>
                <h3
                  data-howto-anchor="profile-photos"
                  className="font-serif text-base font-semibold text-[#242326]"
                >
                  Styling Photographs & Silhouette
                </h3>
              </div>
              <button
                type="button"
                onClick={() => openProfileWizard('photos')}
                className="text-xs font-medium text-[#9C6A61] hover:text-[#794E46] flex items-center gap-1 cursor-pointer"
                aria-label="Manage Photos"
              >
                <Pencil className="w-3 h-3" />
                <span>Manage Photos</span>
              </button>
            </div>

            <div className="flex items-start gap-3 mb-4">
              <div className="flex gap-2 flex-wrap">
                <div className="text-center">
                  <div className="w-14 h-14 rounded-2xl overflow-hidden bg-[#F6F2EC] border border-[#242326]/10 flex items-center justify-center shrink-0">
                    {photos.profilePhotoUrl ? (
                      <img src={photos.profilePhotoUrl} alt="Profile" className="w-full h-full object-cover" />
                    ) : (
                      <User className="w-5 h-5 text-[#5C585E]" />
                    )}
                  </div>
                  <span className="text-[9px] text-[#5C585E] mt-1 block">Portrait</span>
                </div>
                <div className="text-center">
                  <div className="w-14 h-14 rounded-2xl overflow-hidden bg-[#F6F2EC] border border-[#242326]/10 flex items-center justify-center shrink-0">
                    {photos.fullBodyFrontUrl ? (
                      <img src={photos.fullBodyFrontUrl} alt="Full-body front" className="w-full h-full object-cover" />
                    ) : (
                      <Camera className="w-5 h-5 text-[#5C585E]" />
                    )}
                  </div>
                  <span className="text-[9px] text-[#5C585E] mt-1 block">Front</span>
                </div>
                <div className="text-center">
                  <div className={`w-14 h-14 rounded-2xl overflow-hidden bg-[#F6F2EC] flex items-center justify-center shrink-0 border ${
                    photos.fullBodyBackUrl ? 'border-[#242326]/10' : 'border-dashed border-[#866a40]/50'
                  }`}>
                    {photos.fullBodyBackUrl ? (
                      <img src={photos.fullBodyBackUrl} alt="Full-body back" className="w-full h-full object-cover" />
                    ) : (
                      <Camera className="w-5 h-5 text-[#866a40]" />
                    )}
                  </div>
                  <span className="text-[9px] font-semibold text-[#866a40] mt-1 block">Back</span>
                </div>
                <div className="text-center">
                  <div className="w-14 h-14 rounded-2xl overflow-hidden bg-[#F6F2EC] border border-[#242326]/10 flex items-center justify-center shrink-0">
                    {photos.fullBodyAdditionalUrl ? (
                      <img src={photos.fullBodyAdditionalUrl} alt="45 degree angle" className="w-full h-full object-cover" />
                    ) : (
                      <Camera className="w-5 h-5 text-[#5C585E]" />
                    )}
                  </div>
                  <span className="text-[9px] text-[#5C585E] mt-1 block">45°</span>
                </div>
              </div>
              <div className="text-xs text-[#5C585E] leading-snug min-w-0 pt-0.5">
                <span>
                  {photos.profilePhotoUrl || photos.fullBodyFrontUrl || photos.fullBodyBackUrl || photos.fullBodyAdditionalUrl
                    ? (usesAccount ? 'Private styling photographs on this account' : 'Photos active in temporary browser memory')
                    : 'No fitting photos selected yet'}
                </span>
                <span className="block text-[10px] text-[#9C6A61] mt-0.5">
                  Upload a <strong>full-body back</strong> photo to unlock Back view in the Fitting Room. Optional 45° helps with drape. Front (and 45°) photos power silhouette scanning — with External AI consent we analyse the photos directly for higher accuracy.
                </span>
                {!photos.fullBodyBackUrl && (
                  <button
                    type="button"
                    onClick={() => openProfileWizard('photos')}
                    className="mt-1.5 text-[11px] font-semibold text-[#9C6A61] hover:text-[#794E46] cursor-pointer"
                  >
                    Add full-body back photo →
                  </button>
                )}
              </div>
            </div>

            <div className="rounded-2xl border border-[#242326]/8 bg-[#F6F2EC]/50 p-4 space-y-3 mb-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex items-start gap-3 min-w-0">
                  {hasStyleAvatar ? (
                    <button
                      type="button"
                      onClick={() => setAvatarExpanded(true)}
                      className="relative w-16 h-24 rounded-2xl overflow-hidden bg-white border border-[#242326]/10 flex items-center justify-center shrink-0 cursor-zoom-in group text-left"
                      aria-label="View full virtual likeness"
                      title="Click to view full virtual likeness"
                    >
                      <img src={photos.styleAvatarUrl} alt="Your virtual likeness" className="w-full h-full object-cover" />
                      <span className="absolute inset-x-0 bottom-0 flex items-center justify-center gap-1 bg-[#242326]/70 py-1 text-[9px] font-semibold text-white opacity-90 group-hover:opacity-100">
                        <Maximize2 className="w-2.5 h-2.5" />
                        Full
                      </span>
                    </button>
                  ) : (
                    <div className="w-16 h-24 rounded-2xl overflow-hidden bg-white border border-[#242326]/10 flex items-center justify-center shrink-0">
                      <Sparkles className="w-5 h-5 text-[#9C6A61]" />
                    </div>
                  )}
                  <div className="min-w-0">
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-[#B49361]">Your virtual likeness</p>
                    <p className="font-serif text-base text-[#242326]">
                      {hasStyleAvatar ? 'Ready for looks & Fitting Room' : 'Not created yet'}
                    </p>
                    <p className="text-[11px] text-[#5C585E] mt-1 leading-relaxed max-w-xl">
                      Upload your photos once, then create a reusable virtual likeness. Stylist look visualizations and the Fitting Room dress this figure instead of reinventing your face and body each time.
                      {hasStyleAvatar ? ' Tap the preview for a full-screen view.' : ''}
                    </p>
                    {hasStyleAvatar && (
                      <button
                        type="button"
                        onClick={() => setAvatarExpanded(true)}
                        className="mt-1.5 inline-flex items-center gap-1 text-[11px] font-semibold text-[#9C6A61] hover:text-[#794E46] cursor-pointer"
                      >
                        <Maximize2 className="w-3 h-3" />
                        View full virtual likeness
                      </button>
                    )}
                  </div>
                </div>
                <button
                  type="button"
                  disabled={
                    avatarBusy
                    || !usesAccount
                    || selectedAvatarHairstyles.length !== AVATAR_HAIRSTYLE_PICK_COUNT
                    || selectedAvatarMakeups.length !== AVATAR_MAKEUP_PICK_COUNT
                  }
                  onClick={() => { void handleBakeStyleAvatar(); }}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold bg-[#242326] text-white hover:bg-[#3a383c] disabled:opacity-60 cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  {avatarBusy
                    ? 'Creating virtual likeness…'
                    : hasStyleAvatar
                      ? 'Refresh virtual likeness'
                      : 'Create my virtual likeness'}
                </button>
              </div>

              <div className="space-y-3 rounded-2xl border border-[#242326]/8 bg-white/60 p-3 sm:p-4">
                <button
                  type="button"
                  onClick={() => {
                    if (hairComplete) setHairReveal((open) => !open);
                  }}
                  aria-expanded={hairSectionOpen}
                  className="w-full flex items-start justify-between gap-3 text-left cursor-pointer"
                >
                  <div className="min-w-0 space-y-1">
                    <p className="text-[11px] font-semibold text-[#242326]">
                      {selectedAvatarHairstyles.length === AVATAR_HAIRSTYLE_PICK_COUNT
                        ? 'Hairstyles selected'
                        : `Choose ${AVATAR_HAIRSTYLE_PICK_COUNT} looks on your face`}
                    </p>
                    <p className="text-[10px] text-[#5C585E] leading-relaxed">
                      {selectedAvatarHairstyles.length === AVATAR_HAIRSTYLE_PICK_COUNT
                        ? selectedAvatarHairstyles.map((label, index) => `${index + 1}. ${label}`).join(' · ')
                        : `${selectedAvatarHairstyles.length}/${AVATAR_HAIRSTYLE_PICK_COUNT} selected`}
                      {selectedAvatarHairstyles[0] ? ` · Virtual likeness wears “${selectedAvatarHairstyles[0]}”` : ''}
                    </p>
                  </div>
                  {hairComplete ? (
                    <span className="inline-flex items-center gap-1 shrink-0 text-[11px] font-semibold text-[#9C6A61]">
                      {hairReveal ? 'Hide' : 'Change'}
                      <ChevronDown className={`w-4 h-4 transition-transform ${hairReveal ? 'rotate-180' : ''}`} />
                    </span>
                  ) : null}
                </button>
                {hairSectionOpen ? (
                  <>
                    <p className="text-[11px] text-[#5C585E] leading-relaxed">
                      We read your hair colour and length from your uploaded photos, then show styles on your exact face. Pick four pictures — the first styles this virtual likeness; the stylist rotates among all four.
                    </p>
                    {hairstylePreviewCache?.hair ? (
                      <p className="text-[11px] text-[#242326] leading-relaxed rounded-xl bg-white border border-[#242326]/8 px-3 py-2">
                        From your photos:{' '}
                        <span className="font-semibold">{hairstylePreviewCache.hair.colour}</span>
                        {' · '}
                        <span className="font-semibold">{hairstylePreviewCache.hair.lengthLabel}</span>
                        {' · '}
                        <span className="font-semibold">{hairstylePreviewCache.hair.texture}</span>
                      </p>
                    ) : null}
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        disabled={hairstylePreviewBusy || makeupPreviewBusy || avatarBusy || !usesAccount || !canBakeAvatar}
                        onClick={() => { void handleGenerateHairstylePreviews(Boolean(hairstylePreviewCache)); }}
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold bg-[#9C6A61] text-white hover:bg-[#83554D] disabled:opacity-60 cursor-pointer"
                      >
                        <Camera className="w-3.5 h-3.5" />
                        {hairstylePreviewBusy
                          ? 'Creating looks on your face…'
                          : hairstylePreviewCache
                            ? 'Refresh face previews'
                            : 'Show styles on my face'}
                      </button>
                      <button
                        type="button"
                        disabled={
                          lookPrefsBusy !== null
                          || avatarBusy
                          || hairstylePreviewBusy
                          || !usesAccount
                          || selectedAvatarHairstyles.length !== AVATAR_HAIRSTYLE_PICK_COUNT
                          || !hairPrefsDirty
                        }
                        onClick={() => { void handleSaveLookPreferences('hair'); }}
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold border border-[#242326]/15 bg-white text-[#242326] hover:border-[#9C6A61]/50 disabled:opacity-60 cursor-pointer"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        {lookPrefsBusy === 'hair' ? 'Saving…' : hairPrefsDirty ? 'Save hairstyles' : 'Hairstyles saved'}
                      </button>
                    </div>
                    {hairstylePreviewBusy ? (
                      <p className="text-[11px] text-[#5C585E] leading-relaxed" role="status">
                        Matching styles to your face and hair. This can take a minute or two.
                      </p>
                    ) : null}
                    {hairstylePreviewCache?.previews?.length ? (
                      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5">
                        {hairstylePreviewCache.previews.map((preview) => {
                          const selected = selectedAvatarHairstyles.includes(preview.label);
                          const order = selected ? selectedAvatarHairstyles.indexOf(preview.label) + 1 : 0;
                          const atLimit = !selected && selectedAvatarHairstyles.length >= AVATAR_HAIRSTYLE_PICK_COUNT;
                          return (
                            <button
                              key={`${preview.label}-${preview.mediaId}`}
                              type="button"
                              disabled={avatarBusy || hairstylePreviewBusy || lookPrefsBusy !== null || atLimit}
                              onClick={() => toggleAvatarHairstyle(preview.label)}
                              aria-pressed={selected}
                              className={[
                                'relative text-left rounded-2xl overflow-hidden border-2 bg-white transition-all cursor-pointer disabled:cursor-not-allowed disabled:opacity-50',
                                selected
                                  ? 'border-[#9C6A61] shadow-sm ring-2 ring-[#9C6A61]/25'
                                  : 'border-[#242326]/10 hover:border-[#9C6A61]/45',
                              ].join(' ')}
                            >
                              <div className="aspect-[3/4] bg-[#F6F2EC] overflow-hidden">
                                <img
                                  src={mediaDisplayUrl(preview.mediaId)}
                                  alt={`${preview.label} on you`}
                                  className="w-full h-full object-cover"
                                  loading="lazy"
                                />
                              </div>
                              <div className="p-2 space-y-1">
                                <p className="text-[11px] font-semibold text-[#242326] leading-snug line-clamp-2">
                                  {preview.label}
                                </p>
                                <p className="text-[10px] text-[#5C585E]">
                                  {selected ? `Selected · ${order}` : 'Tap to select'}
                                </p>
                              </div>
                              {selected ? (
                                <span className="absolute top-2 left-2 inline-flex h-6 w-6 items-center justify-center rounded-full bg-[#9C6A61] text-white text-[11px] font-bold shadow">
                                  {order}
                                </span>
                              ) : null}
                            </button>
                          );
                        })}
                      </div>
                    ) : (
                      <div className="rounded-2xl border border-dashed border-[#242326]/15 bg-white/70 px-4 py-6 text-center">
                        <p className="text-[12px] text-[#5C585E] leading-relaxed max-w-sm mx-auto">
                          Tap <span className="font-semibold text-[#242326]">Show styles on my face</span> to generate pictures with your exact face, hair colour, and length — then pick four.
                        </p>
                      </div>
                    )}
                  </>
                ) : null}
              </div>

              <div className="space-y-3 rounded-2xl border border-[#242326]/8 bg-white/60 p-3 sm:p-4">
                <button
                  type="button"
                  onClick={() => {
                    if (makeupComplete) setMakeupReveal((open) => !open);
                  }}
                  aria-expanded={makeupSectionOpen}
                  className="w-full flex items-start justify-between gap-3 text-left cursor-pointer"
                >
                  <div className="min-w-0 space-y-1">
                    <p className="text-[11px] font-semibold text-[#242326]">
                      {selectedAvatarMakeups.length === AVATAR_MAKEUP_PICK_COUNT
                        ? 'Makeup looks selected'
                        : `Choose ${AVATAR_MAKEUP_PICK_COUNT} makeup looks on your face`}
                    </p>
                    <p className="text-[10px] text-[#5C585E] leading-relaxed">
                      {selectedAvatarMakeups.length === AVATAR_MAKEUP_PICK_COUNT
                        ? selectedAvatarMakeups.map((label, index) => `${index + 1}. ${label}`).join(' · ')
                        : `${selectedAvatarMakeups.length}/${AVATAR_MAKEUP_PICK_COUNT} selected`}
                      {selectedAvatarMakeups[0] ? ` · Virtual likeness wears “${selectedAvatarMakeups[0]}”` : ''}
                    </p>
                  </div>
                  {makeupComplete ? (
                    <span className="inline-flex items-center gap-1 shrink-0 text-[11px] font-semibold text-[#9C6A61]">
                      {makeupReveal ? 'Hide' : 'Change'}
                      <ChevronDown className={`w-4 h-4 transition-transform ${makeupReveal ? 'rotate-180' : ''}`} />
                    </span>
                  ) : null}
                </button>
                {makeupSectionOpen ? (
                  <>
                    <p className="text-[11px] text-[#5C585E] leading-relaxed">
                      We apply each makeup look on your exact face from your uploaded photos. Pick four pictures — the first styles this virtual likeness; the stylist rotates among all four.
                    </p>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        disabled={makeupPreviewBusy || hairstylePreviewBusy || avatarBusy || !usesAccount || !canBakeAvatar}
                        onClick={() => { void handleGenerateMakeupPreviews(Boolean(makeupPreviewCache)); }}
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold bg-[#9C6A61] text-white hover:bg-[#83554D] disabled:opacity-60 cursor-pointer"
                      >
                        <Palette className="w-3.5 h-3.5" />
                        {makeupPreviewBusy
                          ? 'Creating makeup on your face…'
                          : makeupPreviewCache
                            ? 'Refresh makeup previews'
                            : 'Show makeup on my face'}
                      </button>
                      <button
                        type="button"
                        disabled={
                          lookPrefsBusy !== null
                          || avatarBusy
                          || makeupPreviewBusy
                          || !usesAccount
                          || selectedAvatarMakeups.length !== AVATAR_MAKEUP_PICK_COUNT
                          || !makeupPrefsDirty
                        }
                        onClick={() => { void handleSaveLookPreferences('makeup'); }}
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold border border-[#242326]/15 bg-white text-[#242326] hover:border-[#9C6A61]/50 disabled:opacity-60 cursor-pointer"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        {lookPrefsBusy === 'makeup' ? 'Saving…' : makeupPrefsDirty ? 'Save makeup' : 'Makeup saved'}
                      </button>
                    </div>
                    {makeupPreviewBusy ? (
                      <p className="text-[11px] text-[#5C585E] leading-relaxed" role="status">
                        Matching makeup to your face. This can take a minute or two.
                      </p>
                    ) : null}
                    {makeupPreviewCache?.previews?.length ? (
                      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5">
                        {makeupPreviewCache.previews.map((preview) => {
                          const selected = selectedAvatarMakeups.includes(preview.label);
                          const order = selected ? selectedAvatarMakeups.indexOf(preview.label) + 1 : 0;
                          const atLimit = !selected && selectedAvatarMakeups.length >= AVATAR_MAKEUP_PICK_COUNT;
                          return (
                            <button
                              key={`${preview.label}-${preview.mediaId}`}
                              type="button"
                              disabled={avatarBusy || makeupPreviewBusy || lookPrefsBusy !== null || atLimit}
                              onClick={() => toggleAvatarMakeup(preview.label)}
                              aria-pressed={selected}
                              className={[
                                'relative text-left rounded-2xl overflow-hidden border-2 bg-white transition-all cursor-pointer disabled:cursor-not-allowed disabled:opacity-50',
                                selected
                                  ? 'border-[#9C6A61] shadow-sm ring-2 ring-[#9C6A61]/25'
                                  : 'border-[#242326]/10 hover:border-[#9C6A61]/45',
                              ].join(' ')}
                            >
                              <div className="aspect-[3/4] bg-[#F6F2EC] overflow-hidden">
                                <img
                                  src={mediaDisplayUrl(preview.mediaId)}
                                  alt={`${preview.label} on you`}
                                  className="w-full h-full object-cover"
                                  loading="lazy"
                                />
                              </div>
                              <div className="p-2 space-y-1">
                                <p className="text-[11px] font-semibold text-[#242326] leading-snug line-clamp-2">
                                  {preview.label}
                                </p>
                                <p className="text-[10px] text-[#5C585E]">
                                  {selected ? `Selected · ${order}` : 'Tap to select'}
                                </p>
                              </div>
                              {selected ? (
                                <span className="absolute top-2 left-2 inline-flex h-6 w-6 items-center justify-center rounded-full bg-[#9C6A61] text-white text-[11px] font-bold shadow">
                                  {order}
                                </span>
                              ) : null}
                            </button>
                          );
                        })}
                      </div>
                    ) : (
                      <div className="rounded-2xl border border-dashed border-[#242326]/15 bg-white/70 px-4 py-6 text-center">
                        <p className="text-[12px] text-[#5C585E] leading-relaxed max-w-sm mx-auto">
                          Tap <span className="font-semibold text-[#242326]">Show makeup on my face</span> to generate pictures with your exact face — then pick four.
                        </p>
                      </div>
                    )}
                  </>
                ) : null}
              </div>

              {!canBakeAvatar && (
                <button
                  type="button"
                  onClick={() => openProfileWizard('photos')}
                  className="text-[11px] font-medium text-[#9C6A61] hover:text-[#794E46] cursor-pointer"
                >
                  Add a portrait and full-body front photograph first →
                </button>
              )}
              {canBakeAvatar && !hasStyleAvatar && (
                <p className="text-[11px] text-[#5C585E]">
                  Creating a virtual likeness sends your photos to external AI once — grant consent in{' '}
                  <button
                    type="button"
                    onClick={() => onOpenMembership?.('privacy', 'external_photo_ai')}
                    className="font-medium text-[#9C6A61] hover:text-[#794E46] cursor-pointer"
                  >
                    Privacy
                  </button>
                  {' '}if prompted.
                </p>
              )}
              {avatarMessage && (
                <p className="text-[11px] text-[#5C585E] leading-relaxed" role="status">
                  {avatarMessage}
                </p>
              )}
            </div>

            {avatarExpanded && hasStyleAvatar && photos.styleAvatarUrl && typeof document !== 'undefined'
              ? createPortal(
                  <ZoomableImageViewer
                    src={photos.styleAvatarUrl}
                    alt="Full virtual likeness"
                    caption="Your virtual likeness"
                    fullscreenOnly
                    maxScale={6}
                    onClose={() => setAvatarExpanded(false)}
                  />,
                  document.body,
                )
              : null}

            <div className="rounded-2xl border border-[#242326]/8 bg-[#F6F2EC]/50 p-4 space-y-3">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-[#B49361]">Styling silhouette</p>
                  <p className="font-serif text-lg text-[#242326]">
                    {profile.personal.bodyShapeLabel || 'Not estimated yet'}
                  </p>
                  {profile.personal.bodyShapeNote ? (
                    <p className="text-[11px] text-[#5C585E] mt-1 leading-relaxed max-w-xl">
                      {profile.personal.bodyShapeNote}
                    </p>
                  ) : (
                    <p className="text-[11px] text-[#5C585E] mt-1 leading-relaxed max-w-xl">
                      Scan your full-body photographs to determine hourglass, pear, inverted triangle, apple, or rectangle for cut suggestions.
                    </p>
                  )}
                </div>
                <button
                  type="button"
                  disabled={silhouetteBusy}
                  onClick={() => { void handleEstimateSilhouette(); }}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold bg-[#9C6A61] text-white hover:bg-[#8A5B53] disabled:opacity-60 cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  {silhouetteBusy
                    ? (hasFullBodyPhoto ? 'Scanning photo…' : 'Estimating…')
                    : (hasFullBodyPhoto ? 'Scan photograph' : 'Estimate silhouette')}
                </button>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {SILHOUETTE_OPTIONS.map((option) => {
                  const selected = profile.personal.bodyShape === option.id;
                  return (
                    <button
                      key={option.id}
                      type="button"
                      title={option.note}
                      onClick={() => { void handlePickSilhouette(option.id); }}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-medium border cursor-pointer transition-colors ${
                        selected
                          ? 'bg-[#242326] text-white border-[#242326]'
                          : 'bg-white text-[#5C585E] border-[#242326]/10 hover:border-[#9C6A61]/40'
                      }`}
                    >
                      {option.label}
                    </button>
                  );
                })}
              </div>

              {!hasFullBodyPhoto && (
                <button
                  type="button"
                  onClick={() => openProfileWizard('photos')}
                  className="text-[11px] font-medium text-[#9C6A61] hover:text-[#794E46] cursor-pointer"
                >
                  Add a full-body front photograph to scan your silhouette →
                </button>
              )}
              {hasFullBodyPhoto && !hasBodyMeasures && (
                <p className="text-[11px] text-[#5C585E]">
                  Optional:{' '}
                  <button
                    type="button"
                    onClick={() => openProfileWizard('sizes')}
                    className="font-medium text-[#9C6A61] hover:text-[#794E46] cursor-pointer"
                  >
                    add bust, waist &amp; hip
                  </button>
                  {' '}to cross-check the photo scan.
                </p>
              )}
              {silhouetteMessage && (
                <p className="text-[11px] text-[#5C585E] leading-relaxed" role="status">
                  {silhouetteMessage}
                </p>
              )}
            </div>
          </div>
        </div>
        </div>
      </div>
    );
  }

  return (
    <ProfileHub
      profile={profile}
      photos={photos}
      accountEmail={accountEmail}
      saveMessage={saveMessage}
      completeness={completeness}
      membershipLabel={membership.planId}
      membershipStatus={membership.status}
      membershipRenewsOn={membership.renewsOn}
      membershipBillingCycle={membership.billingCycle === 'monthly' ? 'Monthly billing' : 'Annual billing'}
      totalCredits={usesAccount && accountCreditBalance === null ? '…' : totalCredits}
      usesAccount={usesAccount}
      wardrobePieceCount={wardrobePieceCount}
      familyMemberCount={familyMembers.length}
      onOpenSection={(section) => openProfileWizard(section)}
      onOpenLooks={openLooksPage}
      onContinueSequential={() => openProfileWizard('personal')}
      onLogout={onLogout}
      onRestartOnboarding={onRestartOnboarding}
      onStartHowToTour={onStartHowToTour}
      onOpenSavedLooks={onOpenSavedLooks}
      onOpenFamily={onOpenFamily}
      onOpenWardrobe={onOpenWardrobe}
      onOpenBeautyStudio={onOpenBeautyStudio}
      onOpenMembership={onOpenMembership}
      onUnauthenticated={onUnauthenticated}
    />
  );
};
