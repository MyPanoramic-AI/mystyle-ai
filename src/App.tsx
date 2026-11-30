/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { Suspense, lazy, useEffect, useState } from 'react';
import type { ReadyAccount } from './account/AccountRoot';
import {
  NavigationTab,
  OccasionShortcut,
  StyleInspiration,
  StylistNavigationState,
  UserProfile,
  TemporaryPhotos,
  FashionLook,
  PreloadedGarment,
  FamilyOutfitConcept,
  FamilyShoppingItem,
} from './types';
import { AppShell } from './components/layout/AppShell';
import { HomeScreen } from './components/pages/HomeScreen';
import { StylistChatScreen } from './components/stylist/StylistChatScreen';
import { TryOnPlaceholder } from './components/pages/TryOnPlaceholder';
import { ShopPreloadedContext } from './components/pages/ShopPlaceholder';
import { ShopScreen } from './components/shop/ShopScreen';
import { ProfileDashboard } from './components/profile/ProfileDashboard';
import { CapsuleScreen } from './components/wardrobe/CapsuleScreen';
import { OnboardingFlow } from './components/onboarding/OnboardingFlow';
import { AppHowToTour } from './components/howto/AppHowToTour';
import { APP_HOW_TO_STEPS, howToStorageKey, type AppHowToStep, type HowToPracticeKind } from './data/appHowToSteps';
import { accountApi } from './services/accountApi';
import { photosFromSlots } from './services/profilePhotosClient';
import {
  BeautyCategory,
  BeautyProductItem,
  WardrobeItem,
  WardrobeOutfit,
  MembershipSubpageTab,
} from './types';

const DiscoverScreen = lazy(() => import('./components/discover/DiscoverScreen').then((module) => ({ default: module.DiscoverScreen })));
const FamilyStylingScreen = lazy(() => import('./components/family/FamilyStylingScreen').then((module) => ({ default: module.FamilyStylingScreen })));
const WardrobeScreen = lazy(() => import('./components/wardrobe/WardrobeScreen').then((module) => ({ default: module.WardrobeScreen })));
const BeautyStudioScreen = lazy(() => import('./components/beauty/BeautyStudioScreen').then((module) => ({ default: module.BeautyStudioScreen })));
const MembershipHubScreen = lazy(() => import('./components/membership/MembershipHubScreen').then((module) => ({ default: module.MembershipHubScreen })));

function SubpageFallback() {
  return (
    <div className="max-w-4xl mx-auto px-4 py-16 text-sm text-[#5C585E]" role="status" aria-live="polite">
      Loading this section…
    </div>
  );
}

type AppSubpage = 'discover' | 'family' | 'beauty' | 'wardrobe' | 'membership' | null;

const NAV_TABS: NavigationTab[] = ['home', 'stylist', 'try-on', 'shop', 'wardrobe', 'capsule', 'profile'];
const NAV_SUBPAGES: AppSubpage[] = ['discover', 'family', 'beauty', 'wardrobe', 'membership'];

function navigationStorageKey(account: ReadyAccount): string {
  return `mystyle_nav_v1_${account.mode}_${account.email ?? 'anonymous'}`;
}

function readStoredNavigation(account: ReadyAccount): { tab: NavigationTab; subpage: AppSubpage } {
  try {
    const raw = window.sessionStorage.getItem(navigationStorageKey(account));
    if (!raw) return { tab: 'home', subpage: null };
    const parsed = JSON.parse(raw) as { tab?: string; subpage?: string | null };
    const tab = NAV_TABS.includes(parsed.tab as NavigationTab) ? (parsed.tab as NavigationTab) : 'home';
    const subpage = NAV_SUBPAGES.includes(parsed.subpage as AppSubpage) ? (parsed.subpage as AppSubpage) : null;
    if (subpage === 'wardrobe') return { tab: 'wardrobe', subpage: null };
    return { tab, subpage };
  } catch {
    return { tab: 'home', subpage: null };
  }
}

export default function App({ account }: { account: ReadyAccount }) {
  const initialNav = readStoredNavigation(account);
  const [currentTab, setCurrentTab] = useState<NavigationTab>(initialNav.tab);
  const [activeSubpage, setActiveSubpage] = useState<AppSubpage>(initialNav.subpage);
  const [discoverInitialCollectionId, setDiscoverInitialCollectionId] = useState<string | undefined>(undefined);
  const [discoverInitialLookId, setDiscoverInitialLookId] = useState<string | undefined>(undefined);
  const [familyInitialTab, setFamilyInitialTab] = useState<'planner' | 'members' | 'shopping' | 'saved'>('planner');
  const [wardrobeInitialTab, setWardrobeInitialTab] = useState<'pieces' | 'studio' | 'outfits' | 'planner' | 'gaps' | 'capsules'>('pieces');
  const [beautyInitialTab, setBeautyInitialTab] = useState<BeautyCategory | 'saved' | 'bag'>('complete-looks');
  const [membershipInitialTab, setMembershipInitialTab] = useState<MembershipSubpageTab>('membership');
  const [membershipPrivacyFocus, setMembershipPrivacyFocus] = useState<string | null>(null);

  // Preloaded data passed across tabs
  const [tryOnPreloadedLook, setTryOnPreloadedLook] = useState<FashionLook | null>(null);
  const [tryOnPreloadedGarment, setTryOnPreloadedGarment] = useState<PreloadedGarment | null>(null);
  const [tryOnFamilyMemberName, setTryOnFamilyMemberName] = useState<string | null>(null);
  const [shopPreloadedContext, setShopPreloadedContext] = useState<ShopPreloadedContext | null>(null);
  const [stylistState, setStylistState] = useState<StylistNavigationState>({});

  // Profile and photograph slots (account media ids or demo blob URLs)
  const [profile, setProfile] = useState<UserProfile>(account.profile);
  const [photos, setPhotos] = useState<TemporaryPhotos>({});
  const [photoStorageConsent, setPhotoStorageConsent] = useState(false);
  const [isOnboardingActive, setIsOnboardingActive] = useState<boolean>(account.mode === 'account' && account.profile.onboardingStatus === 'pending');
  const [howToActive, setHowToActive] = useState(false);
  const [howToStepIndex, setHowToStepIndex] = useState(0);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);
  const [accountError, setAccountError] = useState<string | null>(null);
  const [wardrobeCounts, setWardrobeCounts] = useState<{ pieces: number; outfits: number } | null>(null);

  useEffect(() => {
    setProfile(account.profile);
  }, [account.profile]);

  useEffect(() => {
    if (account.mode !== 'account' || !account.email || isOnboardingActive) {
      setHowToActive(false);
      return;
    }
    try {
      const seen = window.localStorage.getItem(howToStorageKey(account.email));
      if (!seen) {
        setHowToStepIndex(0);
        setHowToActive(true);
      }
    } catch {
      setHowToStepIndex(0);
      setHowToActive(true);
    }
  }, [account.mode, account.email, isOnboardingActive]);

  const markHowToFinished = (status: 'completed' | 'skipped') => {
    if (account.email) {
      try {
        window.localStorage.setItem(howToStorageKey(account.email), status);
      } catch {
        // Ignore storage failures — tour still closes.
      }
    }
    // Leave a clean Home shell so Skip mid-tour cannot stick on stylist lockViewport
    // or a practice subpage. Do not reset howToStepIndex here — that belongs in startHowToTour.
    setActiveSubpage(null);
    setCurrentTab('home');
    setShopPreloadedContext(null);
    setStylistState({});
    setHowToActive(false);
    window.scrollTo({ top: 0 });

    // WebKit can leave touch hit-testing dead after tearing down the tour sheet.
    if (typeof document !== 'undefined') {
      const active = document.activeElement;
      if (active instanceof HTMLElement) active.blur();
      const body = document.body;
      const prevOverflow = body.style.overflow;
      const prevTouchAction = body.style.touchAction;
      body.style.overflow = 'hidden';
      body.style.touchAction = 'none';
      window.requestAnimationFrame(() => {
        body.style.overflow = prevOverflow;
        body.style.touchAction = prevTouchAction;
      });
    }
  };

  const navigateHowToStep = (step: AppHowToStep) => {
    const dest = step.destination;
    if (dest.kind === 'tab') {
      setActiveSubpage(null);
      setCurrentTab(dest.tab);
    } else if (dest.kind === 'discover') {
      setDiscoverInitialCollectionId(undefined);
      setDiscoverInitialLookId(undefined);
      setActiveSubpage('discover');
    } else if (dest.kind === 'family') {
      setFamilyInitialTab('planner');
      setActiveSubpage('family');
    } else if (dest.kind === 'beauty') {
      setBeautyInitialTab('complete-looks');
      setActiveSubpage('beauty');
    } else if (dest.kind === 'membership') {
      setMembershipInitialTab(dest.tab ?? 'membership');
      setActiveSubpage('membership');
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const startHowToTour = () => {
    setHowToStepIndex(0);
    setHowToActive(true);
  };

  const runHowToPractice = (practice: HowToPracticeKind) => {
    switch (practice) {
      case 'acknowledge':
        setActiveSubpage(null);
        setCurrentTab('home');
        window.scrollTo({ top: 0, behavior: 'smooth' });
        break;
      case 'scroll-home-occasions': {
        setActiveSubpage(null);
        setCurrentTab('home');
        window.setTimeout(() => {
          const target = document.querySelector<HTMLElement>('[data-howto-anchor="occasions"]')
            || Array.from(document.querySelectorAll('h2')).find((node) => /Style for the Occasion/i.test(node.textContent || ''));
          target?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }, 120);
        break;
      }
      case 'open-discover':
        setDiscoverInitialCollectionId(undefined);
        setDiscoverInitialLookId(undefined);
        setActiveSubpage('discover');
        window.scrollTo({ top: 0, behavior: 'smooth' });
        break;
      case 'prompt-stylist':
        setActiveSubpage(null);
        setStylistState({
          suggestedPrompt: 'Outfit ideas for a smart dinner this week',
          origin: 'hero',
          timestamp: Date.now(),
        });
        setCurrentTab('stylist');
        window.scrollTo({ top: 0, behavior: 'smooth' });
        break;
      case 'shop-shoes':
        setShopPreloadedContext({
          outfitTitle: 'How to · Shoes',
          category: 'Shoes',
          pieces: ['Shoes'],
        });
        setActiveSubpage(null);
        setCurrentTab('shop');
        window.scrollTo({ top: 0, behavior: 'smooth' });
        break;
      case 'shop-bags':
        setShopPreloadedContext({
          outfitTitle: 'How to · Bags',
          category: 'Bags',
          pieces: ['Bags'],
        });
        setActiveSubpage(null);
        setCurrentTab('shop');
        window.scrollTo({ top: 0, behavior: 'smooth' });
        break;
      case 'wardrobe-studio':
        setWardrobeInitialTab('studio');
        setActiveSubpage(null);
        setCurrentTab('wardrobe');
        window.scrollTo({ top: 0, behavior: 'smooth' });
        break;
      case 'open-beauty-hair':
        setBeautyInitialTab('hairstyles');
        setActiveSubpage('beauty');
        window.scrollTo({ top: 0, behavior: 'smooth' });
        break;
      case 'open-family-members':
        setFamilyInitialTab('members');
        setActiveSubpage('family');
        window.scrollTo({ top: 0, behavior: 'smooth' });
        break;
      case 'open-membership-plans':
        setMembershipInitialTab('plans');
        setActiveSubpage('membership');
        window.scrollTo({ top: 0, behavior: 'smooth' });
        break;
      case 'open-notifications':
        setMembershipInitialTab('notifications');
        setActiveSubpage('membership');
        window.scrollTo({ top: 0, behavior: 'smooth' });
        break;
      case 'focus-profile-photos':
        setActiveSubpage(null);
        setCurrentTab('profile');
        window.setTimeout(() => {
          const target = document.querySelector<HTMLElement>('[data-howto-anchor="profile-photos"]')
            || Array.from(document.querySelectorAll('h3')).find((node) => /Photograph|Silhouette/i.test(node.textContent || ''));
          target?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }, 160);
        break;
      default:
        break;
    }
  };

  useEffect(() => {
    if (account.mode !== 'account') {
      setPhotos({});
      setPhotoStorageConsent(false);
      return;
    }
    if (isOnboardingActive) return;

    let cancelled = false;

    void accountApi.profilePhotos().then((response) => {
      if (cancelled) return;
      const next = photosFromSlots(response.photos);
      setPhotos((previous) => {
        const nextHas = Boolean(
          next.portraitMediaId
          || next.fullBodyFrontMediaId
          || next.fullBodyBackMediaId
          || next.fullBodyAdditionalMediaId
          || next.styleAvatarMediaId,
        );
        const previousHas = Boolean(
          previous.portraitMediaId
          || previous.fullBodyFrontMediaId
          || previous.fullBodyBackMediaId
          || previous.fullBodyAdditionalMediaId
          || previous.styleAvatarMediaId
          || previous.profilePhotoUrl
          || previous.fullBodyFrontUrl
          || previous.fullBodyBackUrl
          || previous.fullBodyAdditionalUrl
          || previous.styleAvatarUrl,
        );
        // Do not replace in-memory photographs with an empty account payload.
        if (!nextHas && previousHas) return previous;
        return next;
      });
    }).catch(() => {
      // Keep any photos already shown (for example right after onboarding) if reload fails.
    });

    void accountApi.privacyConsent().then((consent) => {
      if (cancelled) return;
      setPhotoStorageConsent(consent.current.find((row) => row.purpose === 'private_photo_storage')?.granted === true);
    }).catch(() => {
      // Consent failure must not wipe loaded photographs.
    });

    return () => {
      cancelled = true;
    };
  }, [account.mode, account.email, isOnboardingActive, currentTab]);

  useEffect(() => {
    if (!account.wardrobe) {
      setWardrobeCounts(null);
      return;
    }
    let cancelled = false;
    void account.wardrobe.load().then((loaded) => {
      if (!cancelled) setWardrobeCounts({ pieces: loaded.items.length, outfits: loaded.outfits.length });
    }).catch(() => {
      if (!cancelled) setWardrobeCounts({ pieces: 0, outfits: 0 });
    });
    return () => {
      cancelled = true;
    };
  }, [account.wardrobe]);

  useEffect(() => {
    if (isOnboardingActive) return;
    try {
      window.sessionStorage.setItem(
        navigationStorageKey(account),
        JSON.stringify({ tab: currentTab, subpage: activeSubpage }),
      );
    } catch {
      // Ignore quota or private-mode failures; navigation still works in memory.
    }
  }, [account, currentTab, activeSubpage, isOnboardingActive]);

  const handleUpdateProfile = async (newProfile: UserProfile) => {
    const saved = await account.saveProfile(newProfile);
    setProfile(saved);
    setSaveMessage('Your style profile is saved.');
    setAccountError(null);
  };

  const handleUpdatePhotos = (newPhotos: TemporaryPhotos) => {
    setPhotos(newPhotos);
  };

  const handleNavigate = (tab: NavigationTab) => {
    setActiveSubpage(null);
    setCurrentTab(tab);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Open internal Discover page
  const handleOpenDiscover = (collectionId?: string, lookId?: string) => {
    setDiscoverInitialCollectionId(collectionId);
    setDiscoverInitialLookId(lookId);
    setActiveSubpage('discover');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSelectOccasion = (occasion: OccasionShortcut) => {
    setActiveSubpage(null);
    setStylistState({
      occasionTitle: occasion.title,
      suggestedPrompt: occasion.promptSuggestion,
      origin: 'occasion',
      timestamp: Date.now(),
    });
    setCurrentTab('stylist');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleAskStylist = (initialPrompt?: string) => {
    setActiveSubpage(null);
    setStylistState({
      suggestedPrompt: initialPrompt || '',
      origin: 'hero',
      timestamp: Date.now(),
    });
    setCurrentTab('stylist');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleStyleSimilar = (inspiration: StyleInspiration) => {
    setActiveSubpage(null);
    setStylistState({
      occasionTitle: inspiration.occasion,
      suggestedPrompt: `Help me style an outfit inspired by "${inspiration.title}" with a ${inspiration.aesthetic} aesthetic for ${inspiration.occasion}.`,
      origin: 'inspiration',
      timestamp: Date.now(),
    });
    setCurrentTab('stylist');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Discover Action 1: Try This Look -> Navigates to Try On
  const handleTryThisLook = (look: FashionLook) => {
    setTryOnPreloadedLook(look);
    setActiveSubpage(null);
    setCurrentTab('try-on');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Discover Action 2: Ask My Stylist -> Navigates to Stylist with rich look context
  const handleAskMyStylistFromLook = (look: FashionLook) => {
    setStylistState({
      occasionTitle: look.occasions[0] || look.category,
      suggestedPrompt: `Help me personalise this look: "${look.title}" (${look.category} style). How can I adapt it for my silhouette and budget?`,
      origin: 'inspiration',
      timestamp: Date.now(),
    });
    setActiveSubpage(null);
    setCurrentTab('stylist');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Discover Action 3: Find Similar Clothes -> Navigates to Shop
  const handleFindSimilarClothes = (look: FashionLook) => {
    const pieceNames = look.pieces.map((p) => p.name);
    setShopPreloadedContext({
      outfitTitle: look.title,
      category: look.category,
      pieces: pieceNames,
      searchQuery: pieceNames.slice(0, 2).join(' '),
    });
    setActiveSubpage(null);
    setCurrentTab('shop');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Shop Action: Try This Item -> Navigates to Try On with preloaded garment
  const handleSendToTryOnFromShop = (garment: PreloadedGarment) => {
    const completeWith = shopPreloadedContext?.completeWith;
    if (completeWith?.imageUrl) {
      setTryOnPreloadedGarment({
        productId: `upload-complete-${Date.now()}`,
        productName: completeWith.name || 'Your garment',
        imageUrl: completeWith.imageUrl,
        category: completeWith.category || 'dresses',
        retailer: 'Your upload',
        priceZar: 0,
        companionLayers: [
          {
            productId: garment.productId,
            productName: garment.productName,
            imageUrl: garment.imageUrl,
            category: garment.category,
            retailer: garment.retailer,
            priceZar: garment.priceZar,
          },
        ],
      });
    } else {
      setTryOnPreloadedGarment(garment);
    }
    setTryOnPreloadedLook(null);
    setTryOnFamilyMemberName(null);
    setActiveSubpage(null);
    setCurrentTab('try-on');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Family Action: Open Family Hub
  const handleOpenFamily = (tab: 'planner' | 'members' | 'shopping' | 'saved' = 'planner') => {
    setFamilyInitialTab(tab);
    setActiveSubpage('family');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Family Action: Try On in Studio
  const handleSendFamilyToTryOn = (concept: FamilyOutfitConcept) => {
    const garment: PreloadedGarment = {
      productId: concept.id,
      productName: `${concept.familyMemberName}'s ${concept.conceptTitle}`,
      retailer: 'Family Styling Ensemble',
      priceZar: concept.pieces.reduce((sum, p) => sum + p.estimatedPriceZar, 0),
      imageUrl: concept.imageUrl,
      category: 'Family Styling',
    };
    setTryOnPreloadedGarment(garment);
    setTryOnPreloadedLook(null);
    setTryOnFamilyMemberName(concept.familyMemberName);
    setActiveSubpage(null);
    setCurrentTab('try-on');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Family Action: Send items to Shop
  const handleSendFamilyToShop = (items: FamilyShoppingItem[]) => {
    setShopPreloadedContext({
      outfitTitle: 'Coordinated Family Outfits',
      category: 'Family Collection',
      pieces: items.map((i) => `${i.familyMemberName}: ${i.pieceName}`),
    });
    setActiveSubpage(null);
    setCurrentTab('shop');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Family Action: Ask Stylist advice
  const handleAskStylistFamily = (prompt: string) => {
    setActiveSubpage(null);
    setStylistState({
      occasionTitle: 'Family Styling',
      suggestedPrompt: prompt,
      origin: 'occasion',
      timestamp: Date.now(),
    });
    setCurrentTab('stylist');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Wardrobe Action: Open Digital Wardrobe Hub
  const handleOpenWardrobe = (tab: 'pieces' | 'studio' | 'outfits' | 'planner' | 'gaps' | 'capsules' = 'pieces') => {
    setWardrobeInitialTab(tab);
    setActiveSubpage(null);
    setCurrentTab('wardrobe');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Wardrobe Action: Send assembled look to Virtual Try-On
  const handleSendWardrobeToTryOn = (outfit: WardrobeOutfit, pieces: WardrobeItem[]) => {
    const garment: PreloadedGarment = {
      productId: outfit.id,
      productName: outfit.title,
      retailer: 'Personal Wardrobe Ensemble',
      priceZar: 0,
      imageUrl: pieces[0]?.imageUrl || '',
      category: outfit.occasion,
    };
    setTryOnPreloadedGarment(garment);
    setTryOnPreloadedLook(null);
    setTryOnFamilyMemberName(null);
    setActiveSubpage(null);
    setCurrentTab('try-on');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleTryWardrobeItem = (item: WardrobeItem) => {
    const garment: PreloadedGarment = {
      productId: item.id,
      productName: item.name,
      retailer: item.brand || 'Digital Wardrobe',
      priceZar: 0,
      imageUrl: item.imageUrl || '',
      category: item.category,
    };
    setTryOnPreloadedGarment(garment);
    setTryOnPreloadedLook(null);
    setTryOnFamilyMemberName(null);
    setActiveSubpage(null);
    setCurrentTab('try-on');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Wardrobe Action: Send Gap requirement to Shop
  const handleSendWardrobeToShop = (searchQuery: string, title?: string) => {
    setShopPreloadedContext({
      outfitTitle: title || 'Wardrobe Gap Foundational Item',
      category: 'Wardrobe Gap',
      pieces: [searchQuery],
      searchQuery,
    });
    setActiveSubpage(null);
    setCurrentTab('shop');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Wardrobe Action: Ask Stylist advice (optional assembled-look consult with piece photos)
  const handleAskStylistWardrobe = (
    prompt: string,
    lookConsultation?: import('./types').StylistLookConsultation,
  ) => {
    setActiveSubpage(null);
    setStylistState({
      occasionTitle: lookConsultation?.occasion || lookConsultation?.title || 'Wardrobe Planning',
      suggestedPrompt: lookConsultation ? undefined : prompt,
      lookConsultation,
      origin: 'wardrobe',
      timestamp: Date.now(),
    });
    setCurrentTab('stylist');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Beauty Action: Open Beauty Studio
  const handleOpenBeauty = (tab: BeautyCategory | 'saved' | 'bag' = 'complete-looks') => {
    setBeautyInitialTab(tab);
    setActiveSubpage('beauty');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Beauty Action: Send products to Shop
  const handleSendBeautyToShop = (products: BeautyProductItem[], outfitTitle?: string) => {
    setShopPreloadedContext({
      outfitTitle: outfitTitle || 'Curated Beauty Essentials',
      category: 'Beauty Studio',
      pieces: products.map((p) => `${p.brand} ${p.name}`),
    });
    setActiveSubpage(null);
    setCurrentTab('shop');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Beauty Action: Ask Stylist advice
  const handleAskStylistBeauty = (prompt: string) => {
    setActiveSubpage(null);
    setStylistState({
      occasionTitle: 'Beauty Consultation',
      suggestedPrompt: prompt,
      origin: 'occasion',
      timestamp: Date.now(),
    });
    setCurrentTab('stylist');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Membership Action: Open Membership, Credits & Settings Hub
  const handleOpenMembership = (tab: MembershipSubpageTab = 'membership', privacyFocusPurpose?: string | null) => {
    setMembershipInitialTab(tab);
    setMembershipPrivacyFocus(tab === 'privacy' ? (privacyFocusPurpose ?? null) : null);
    setActiveSubpage('membership');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleClearStylistState = () => {
    setStylistState({});
  };

  const handleOnboardingComplete = async (completedProfile: UserProfile, completedPhotos: TemporaryPhotos) => {
    const saved = await account.saveProfile({ ...completedProfile, isOnboardingCompleted: true, onboardingStatus: 'completed' });
    setProfile(saved);
    setPhotos(completedPhotos);
    try {
      const slots = await accountApi.profilePhotos();
      setPhotos(photosFromSlots(slots.photos));
    } catch {
      // Keep onboarding photographs if the slot reload fails.
    }
    setSaveMessage('Your style profile is saved.');
    setIsOnboardingActive(false);
    setActiveSubpage(null);
    setCurrentTab('home');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleExitOnboarding = async () => {
    if (account.mode === 'account' && profile.onboardingStatus === 'pending') {
      try {
        const saved = await account.deferOnboarding();
        setProfile(saved);
      } catch (error) {
        setAccountError(error instanceof Error ? error.message : 'Onboarding could not be saved.');
        return;
      }
    }
    setIsOnboardingActive(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // If onboarding flow is active, render full-screen guided experience
  if (isOnboardingActive) {
    return (
      <OnboardingFlow
        initialProfile={profile}
        initialPhotos={photos}
        onComplete={handleOnboardingComplete}
        onExit={handleExitOnboarding}
        saveError={accountError}
        usesAccount={account.mode === 'account'}
        storageConsentGranted={photoStorageConsent}
        onGrantStorageConsent={async () => {
          await accountApi.setPrivacyConsent({ purpose: 'private_photo_storage', granted: true, captureMethod: 'settings_toggle' });
          setPhotoStorageConsent(true);
        }}
        onUploadPhotoSlot={async (slot, imageBase64) => {
          const uploaded = await accountApi.uploadProfilePhotoSlot(slot, imageBase64);
          return { mediaId: uploaded.mediaId };
        }}
        onDeletePhotoSlot={async (slot) => {
          await accountApi.deleteProfilePhotoSlot(slot);
        }}
      />
    );
  }

  return (
    <AppShell
      currentTab={currentTab}
      onNavigate={handleNavigate}
      userAvatarName={profile.personal.firstName || 'Guest'}
      userAvatarPhoto={photos.profilePhotoUrl}
      onOpenMembership={handleOpenMembership}
      allowPageScroll={Boolean(activeSubpage)}
      usesAccount={account.mode === 'account'}
    >
      {howToActive && account.mode === 'account' ? (
        <AppHowToTour
          steps={APP_HOW_TO_STEPS}
          stepIndex={howToStepIndex}
          onStepIndexChange={setHowToStepIndex}
          onSkip={() => markHowToFinished('skipped')}
          onComplete={() => markHowToFinished('completed')}
          onGoToStep={navigateHowToStep}
          onPractice={runHowToPractice}
        />
      ) : null}
      {account.mode === 'demo' ? (
        <div className="max-w-4xl mx-auto mb-4 rounded-2xl border border-[#B49361]/40 bg-[#E5CDBE]/30 px-4 py-3 text-sm text-[#242326] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <span>Demonstration profile. This is not a saved customer account.</span>
          <button type="button" className="text-xs font-semibold uppercase tracking-wider text-[#9C6A61]" onClick={account.leaveDemo}>Leave demonstration</button>
        </div>
      ) : null}
      <Suspense fallback={<SubpageFallback />}>
      {/* 1. Internal Discover Page */}
      {activeSubpage === 'discover' && (
        <DiscoverScreen
          profile={profile}
          initialCollectionId={discoverInitialCollectionId}
          initialSelectedLookId={discoverInitialLookId}
          onNavigate={handleNavigate}
          onTryThisLook={handleTryThisLook}
          onAskMyStylist={handleAskMyStylistFromLook}
          onFindSimilarClothes={handleFindSimilarClothes}
          onBackToHome={() => {
            setActiveSubpage(null);
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
        />
      )}

      {/* 2. Internal Family Styling Hub */}
      {activeSubpage === 'family' && (
        <FamilyStylingScreen
          userProfile={profile}
          initialTab={familyInitialTab}
          onNavigate={handleNavigate}
          onSendToTryOn={handleSendFamilyToTryOn}
          onSendToShop={handleSendFamilyToShop}
          onAskStylist={handleAskStylistFamily}
          browserNotice={account.mode === 'account' ? 'Family profiles and event plans are saved with this account. Dependent profiles cannot sign in, and they are not sent to AI or shopping services.' : 'Demonstration family profiles stay in this browser. They are not part of a saved account.'}
          accountFamily={account.family}
          onBack={() => {
            setActiveSubpage(null);
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
        />
      )}

      {/* 2.6. Internal AI Beauty Studio */}
      {activeSubpage === 'beauty' && (
        <BeautyStudioScreen
          initialTab={beautyInitialTab}
          accountBeauty={account.beauty}
          accountWardrobe={account.wardrobe}
          onBack={() => {
            setActiveSubpage(null);
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          onSendToShop={handleSendBeautyToShop}
          onAskStylist={handleAskStylistBeauty}
        />
      )}

      {/* 2.7. Internal Memberships, AI Credits & Account Settings Hub */}
      {activeSubpage === 'membership' && (
        <MembershipHubScreen
          initialTab={membershipInitialTab}
          privacyFocusPurpose={membershipPrivacyFocus}
          usesAccount={account.mode === 'account'}
          onUnauthenticated={() => account.requireSignIn()}
          onBack={() => {
            setActiveSubpage(null);
            setMembershipPrivacyFocus(null);
            setCurrentTab('profile');
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
        />
      )}
      </Suspense>

      {/* 3. Primary Tabs (when not on a subpage) */}
      {!activeSubpage && currentTab === 'home' && (
        <HomeScreen
          profile={profile}
          onNavigate={handleNavigate}
          onSelectOccasion={handleSelectOccasion}
          onAskStylist={handleAskStylist}
          onExploreLook={handleStyleSimilar}
          onStartOnboarding={() => setIsOnboardingActive(true)}
          onDiscoverStyles={() => handleOpenDiscover()}
          onOpenFamily={() => handleOpenFamily('planner')}
          onOpenWardrobe={handleOpenWardrobe}
          onOpenBeautyStudio={() => handleOpenBeauty('complete-looks')}
          onOpenMembership={handleOpenMembership}
          onTryAccessory={handleSendToTryOnFromShop}
          onShopAccessories={(category) => {
            setShopPreloadedContext({
              outfitTitle: 'Accessories',
              category,
              pieces: [category],
            });
            setActiveSubpage(null);
            setCurrentTab('shop');
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          wardrobeCounts={wardrobeCounts}
          usesAccount={account.mode === 'account'}
        />
      )}

      {!activeSubpage && currentTab === 'stylist' && (
        <StylistChatScreen
          profile={profile}
          photos={photos}
          state={stylistState}
          onNavigate={handleNavigate}
          onClearState={handleClearStylistState}
          onOpenDiscover={() => handleOpenDiscover()}
          onSendToTryOn={handleSendToTryOnFromShop}
          onShopForGarment={(context) => {
            setShopPreloadedContext(context);
            setActiveSubpage(null);
            setCurrentTab('shop');
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          onOpenBeautyStudio={() => handleOpenBeauty('complete-looks')}
          onOpenPrivacyConsent={() => handleOpenMembership('privacy', 'external_photo_ai')}
          connection={account.stylist ? {
            aiConsent: account.aiConsent,
            onEnableConsent: () => account.setAiConsent(true),
            availability: account.stylist.availability,
            list: account.stylist.list,
            open: account.stylist.open,
            restore: account.stylist.restore,
            startFresh: account.stylist.startFresh,
            send: account.stylist.send,
            remove: account.stylist.remove,
          } : undefined}
        />
      )}

      {!activeSubpage && currentTab === 'try-on' && (
        <TryOnPlaceholder
          onNavigate={handleNavigate}
          profile={profile}
          preloadedOutfit={tryOnPreloadedLook}
          preloadedGarment={tryOnPreloadedGarment}
          familyMemberName={tryOnFamilyMemberName}
          photos={photos}
          usesAccount={account.mode === 'account'}
          onUnauthenticated={() => account.requireSignIn()}
          onClearGarment={() => {
            setTryOnPreloadedGarment(null);
            setTryOnFamilyMemberName(null);
          }}
          onClearOutfit={() => setTryOnPreloadedLook(null)}
          onBuyTriedOn={(context) => {
            setShopPreloadedContext(context);
            setActiveSubpage(null);
            setCurrentTab('shop');
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
        />
      )}

      {!activeSubpage && currentTab === 'capsule' && (
        <CapsuleScreen
          usesAccount={account.mode === 'account'}
          onBack={() => handleNavigate('home')}
          onNavigate={handleNavigate}
          onTryPiece={(piece) => {
            setTryOnPreloadedGarment({
              productId: piece.wardrobeItemId || `capsule-${piece.name}`,
              productName: piece.name,
              retailer: piece.brand || 'Style capsule',
              priceZar: 0,
              imageUrl: piece.imageUrl,
              category: piece.category,
            });
            setTryOnPreloadedLook(null);
            setTryOnFamilyMemberName(null);
            setActiveSubpage(null);
            setCurrentTab('try-on');
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
        />
      )}

      {!activeSubpage && currentTab === 'wardrobe' && (
        <WardrobeScreen
          key={wardrobeInitialTab}
          accountStore={account.wardrobe}
          initialTab={wardrobeInitialTab}
          onBack={() => handleNavigate('home')}
          onSendToTryOn={handleSendWardrobeToTryOn}
          onTryWardrobeItem={handleTryWardrobeItem}
          onSendToShop={handleSendWardrobeToShop}
          onAskStylist={handleAskStylistWardrobe}
        />
      )}

      {!activeSubpage && currentTab === 'shop' && (
        <ShopScreen
          profile={profile}
          preloadedContext={shopPreloadedContext}
          onNavigate={handleNavigate}
          onSendToTryOn={handleSendToTryOnFromShop}
          onClearPreloadedContext={() => setShopPreloadedContext(null)}
        />
      )}

      {!activeSubpage && currentTab === 'profile' && (
        <ProfileDashboard
          profile={profile}
          photos={photos}
          onUpdateProfile={handleUpdateProfile}
          onUpdatePhotos={handleUpdatePhotos}
          accountEmail={account.email}
          saveMessage={saveMessage}
          onLogout={account.mode === 'account' ? () => { void account.logout(); } : undefined}
          onRestartOnboarding={() => setIsOnboardingActive(true)}
          onStartHowToTour={account.mode === 'account' ? startHowToTour : undefined}
          onOpenSavedLooks={() => handleOpenDiscover()}
          onOpenFamily={() => handleOpenFamily('members')}
          onOpenWardrobe={handleOpenWardrobe}
          onOpenBeautyStudio={() => handleOpenBeauty('complete-looks')}
          onOpenMembership={handleOpenMembership}
          wardrobeCounts={wardrobeCounts}
          usesAccount={account.mode === 'account'}
          onUnauthenticated={() => account.requireSignIn()}
          storageConsentGranted={photoStorageConsent}
          onGrantStorageConsent={async () => {
            await accountApi.setPrivacyConsent({ purpose: 'private_photo_storage', granted: true, captureMethod: 'settings_toggle' });
            setPhotoStorageConsent(true);
          }}
          onUploadPhotoSlot={async (slot, imageBase64) => {
            const uploaded = await accountApi.uploadProfilePhotoSlot(slot, imageBase64);
            return { mediaId: uploaded.mediaId };
          }}
          onDeletePhotoSlot={async (slot) => {
            await accountApi.deleteProfilePhotoSlot(slot);
          }}
        />
      )}
    </AppShell>
  );
}
