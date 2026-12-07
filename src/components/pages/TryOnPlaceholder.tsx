/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { NavigationTab, TemporaryPhotos, UserProfile } from '../../types';
import { FashionLook } from '../../types/discover';
import { PreloadedGarment } from '../../types/shop';
import { Button } from '../common/Button';
import { ImageWithFallback } from '../common/ImageWithFallback';
import { ZoomableImageViewer } from '../common/ZoomableImageViewer';
import { ProductDetailModal } from '../shop/ProductDetailModal';
import {
  Camera,
  Upload,
  ArrowLeft,
  ShieldCheck,
  Sparkles,
  X,
  User,
  Trash2,
  RefreshCw,
  Shirt,
  MessageCircle,
  ShoppingBag,
} from 'lucide-react';
import type { ShopPreloadedContext } from './ShopPlaceholder';
import {
  AccountApiError,
  accountApi,
  type TryOnAvailabilityResponse,
  type TryOnCategory,
  type TryOnGarmentOption,
  type TryOnJobRecord,
  type TryOnProviderId,
} from '../../services/accountApi';
import { fileToBase64, mediaDisplayUrl } from '../../services/profilePhotosClient';
import { displayableImageUrl } from '../../utils/stockImages';
import { rankProductsForProfile } from '../../data/shopData';
import { getCachedLiveProducts, ensureLiveCatalogueSearch } from '../../services/liveCatalogueCache';
import type { Product } from '../../types/shop';
import { buildLocalTryOnOpinion, type TryOnOpinion } from '../../data/tryOnStylistOpinion';
import {
  describeShopProduct,
  describeTryOnGarment,
  type GarmentStylingCopy,
} from '../../data/tryOnGarmentCopy';

interface TryOnPlaceholderProps {
  onNavigate: (tab: NavigationTab) => void;
  profile?: UserProfile | null;
  preloadedOutfit?: FashionLook | null;
  preloadedGarment?: PreloadedGarment | null;
  familyMemberName?: string | null;
  photos?: TemporaryPhotos;
  usesAccount?: boolean;
  onUnauthenticated?: () => void;
  onClearGarment?: () => void;
  onClearOutfit?: () => void;
  /** Open Shop focused on the garment that was just tried on. */
  onBuyTriedOn?: (context: ShopPreloadedContext) => void;
}

type PersonSlot = 'style_avatar' | 'full_body_front' | 'full_body_back' | 'full_body_additional' | 'portrait';
type GarmentMode = 'existing' | 'shop' | 'upload';
type Step = 'garment' | 'photo' | 'confirm' | 'progress' | 'result' | 'fittings';

const TRYON_WAIT_LINES = [
  'Imagining you in this garment…',
  'Picturing the fabric on your silhouette…',
  'Seeing how the colour sits on you…',
  'Draping it so it feels like yours…',
  'Finding the angle that flatters you most…',
  'Holding the look up to the light…',
  'Almost ready to show you in it…',
  'Sketching you into the outfit…',
] as const;

const CATEGORIES: { id: TryOnCategory; label: string }[] = [
  { id: 'tops', label: 'Tops' },
  { id: 'bottoms', label: 'Bottoms' },
  { id: 'one-pieces', label: 'One-pieces' },
  { id: 'outerwear', label: 'Jacket / outerwear' },
  { id: 'shoes', label: 'Shoes' },
  { id: 'bags', label: 'Bags' },
  { id: 'accessories', label: 'Accessories' },
];

type LayerKind = 'outerwear' | 'shoes' | 'accessory';

interface LayerPick {
  name: string;
  category: TryOnCategory;
  imageUrl: string;
  productId?: string;
  retailer?: string;
  priceZar?: number;
  mediaId?: string;
  wardrobeItemId?: string;
  source: 'shop' | 'wardrobe' | 'upload';
}

const LAYER_META: { kind: LayerKind; title: string; hint: string; categories: TryOnCategory[]; shopMatch: string[] }[] = [
  {
    kind: 'outerwear',
    title: 'Jacket / outerwear',
    hint: 'Optional layer over the base piece',
    categories: ['outerwear'],
    shopMatch: ['Jackets & Blazers'],
  },
  {
    kind: 'shoes',
    title: 'Shoes',
    hint: 'Optional footwear for the look',
    categories: ['shoes'],
    shopMatch: ['Shoes'],
  },
  {
    kind: 'accessory',
    title: 'Bag / accessory',
    hint: 'Optional bag, jewellery, or scarf',
    categories: ['bags', 'accessories'],
    shopMatch: ['Bags', 'Jewellery & Accessories'],
  },
];

function personOptions(photos?: TemporaryPhotos): { slot: PersonSlot; mediaId: string; url: string; label: string }[] {
  const options: { slot: PersonSlot; mediaId: string; url: string; label: string }[] = [];
  if (photos?.styleAvatarMediaId && photos.styleAvatarUrl) {
    options.push({ slot: 'style_avatar', mediaId: photos.styleAvatarMediaId, url: photos.styleAvatarUrl, label: 'Virtual likeness' });
  }
  if (photos?.fullBodyFrontMediaId && photos.fullBodyFrontUrl) {
    options.push({ slot: 'full_body_front', mediaId: photos.fullBodyFrontMediaId, url: photos.fullBodyFrontUrl, label: 'Full-body front' });
  }
  if (photos?.fullBodyBackMediaId && photos.fullBodyBackUrl) {
    options.push({ slot: 'full_body_back', mediaId: photos.fullBodyBackMediaId, url: photos.fullBodyBackUrl, label: 'Full-body back' });
  }
  if (photos?.fullBodyAdditionalMediaId && photos.fullBodyAdditionalUrl) {
    options.push({ slot: 'full_body_additional', mediaId: photos.fullBodyAdditionalMediaId, url: photos.fullBodyAdditionalUrl, label: '45° / side angle' });
  }
  if (photos?.portraitMediaId && photos.profilePhotoUrl) {
    options.push({ slot: 'portrait', mediaId: photos.portraitMediaId, url: photos.profilePhotoUrl, label: 'Portrait' });
  }
  return options;
}

type ResultView = 'front' | 'back';

function categoryFromText(raw?: string | null): TryOnCategory {
  const value = (raw || '').toLowerCase();
  if (value.includes('shoe') || value.includes('heel') || value.includes('sneaker') || value.includes('loafer') || value.includes('sandal') || value.includes('boot')) return 'shoes';
  if (value.includes('bag') || value.includes('tote') || value.includes('clutch') || value.includes('crossbody')) return 'bags';
  if (value.includes('jewel') || value.includes('earring') || value.includes('necklace') || value.includes('scarf') || value.includes('sunglass') || value.includes('accessor')) return 'accessories';
  if (value.includes('bottom') || value.includes('pant') || value.includes('skirt') || value.includes('jean')) return 'bottoms';
  if (value.includes('dress') || value.includes('jumpsuit') || value.includes('one-piece') || value.includes('one piece') || value === 'one-pieces') return 'one-pieces';
  if (value.includes('outer') || value.includes('coat') || value.includes('jacket') || value.includes('blazer')) return 'outerwear';
  return 'tops';
}

function tryOnCataloguePool(): Product[] {
  return getCachedLiveProducts();
}

function shopProductsForLayer(meta: (typeof LAYER_META)[number], profile?: UserProfile | null): Product[] {
  const pool = tryOnCataloguePool().filter((product) => meta.shopMatch.includes(product.category));
  return rankProductsForProfile(pool, profile ?? undefined, 8);
}

function layerNeedsMax(layers: LayerPick[]): boolean {
  return layers.some((layer) => layer.category === 'shoes' || layer.category === 'bags' || layer.category === 'accessories');
}

const SHOP_CATEGORY_BY_TRYON: Record<TryOnCategory, string[]> = {
  tops: ['Tops & Blouses', 'Activewear'],
  bottoms: ['Jeans & Trousers'],
  'one-pieces': ['Dresses'],
  outerwear: ['Jackets & Blazers'],
  shoes: ['Shoes'],
  bags: ['Bags'],
  accessories: ['Jewellery & Accessories'],
};

function normalizeTryOnCategory(raw?: string | null): TryOnCategory | 'uncategorized' {
  if (!raw?.trim()) return 'uncategorized';
  const value = raw.trim().toLowerCase();
  if (value === 'dresses' || value === 'one-pieces' || value === 'one-piece') return 'one-pieces';
  if (CATEGORIES.some((item) => item.id === value)) return value as TryOnCategory;
  return categoryFromText(raw);
}

function shopProductsForTryOnCategory(tryOnCategory: TryOnCategory, profile?: UserProfile | null): Product[] {
  const match = SHOP_CATEGORY_BY_TRYON[tryOnCategory] ?? [];
  const pool = tryOnCataloguePool().filter((product) => match.includes(product.category));
  return rankProductsForProfile(pool, profile ?? undefined, 12);
}

function profileMatchSummary(profile?: UserProfile | null): string {
  if (!profile) return 'Add a style profile to personalise these pieces.';
  const bits: string[] = [];
  if (profile.personal.ageRange) bits.push(profile.personal.ageRange);
  if (profile.styles.length > 0) bits.push(profile.styles.slice(0, 2).join(', '));
  if (profile.sizes.topsSize) bits.push(`tops ${profile.sizes.topsSize}`);
  if (profile.shoePreferences?.heelComfort && profile.shoePreferences.heelComfort !== 'no-preference') {
    bits.push(profile.shoePreferences.heelComfort.replace(/-/g, ' '));
  }
  if (bits.length === 0) return 'Matched loosely — complete your profile for sharper picks.';
  return `Matched to your profile · ${bits.join(' · ')}`;
}

type BrowseCategory = TryOnCategory | 'uncategorized';

interface BrowsePhoto {
  id: string;
  name: string;
  category: BrowseCategory;
  imageUrl: string;
  source: 'wardrobe' | 'upload' | 'shop';
  mediaId?: string;
  wardrobeItemId?: string;
  productId?: string;
  retailer?: string;
  priceZar?: number;
  fabric?: string | null;
  notes?: string | null;
  pairingNotes?: string | null;
  shortDescription?: string | null;
  longDescription?: string | null;
  stylingSuggestions?: string[];
}

function GarmentDescriptionCard({
  title,
  copy,
}: {
  title: string;
  copy: GarmentStylingCopy;
}) {
  return (
    <div className="rounded-2xl border border-[#B49361]/30 bg-[#FAF7F2] p-4 space-y-2.5" data-testid="tryon-garment-description">
      <div>
        <p className="text-[11px] font-semibold uppercase tracking-wider text-[#866a40]">Before you try it on</p>
        <h3 className="font-serif text-base font-semibold text-[#242326] mt-0.5">{title}</h3>
      </div>
      <p className="text-xs text-[#5C585E] leading-relaxed">{copy.overview}</p>
      <ul className="space-y-1.5">
        {copy.bullets.map((line) => (
          <li key={line} className="text-[11px] text-[#5C585E] leading-relaxed flex gap-2">
            <span className="text-[#B49361] shrink-0 mt-0.5">·</span>
            <span>{line}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function isUnauthorised(error: unknown): boolean {
  return error instanceof AccountApiError && error.status === 401;
}

function tryOnFailureMessage(error: unknown, fallback: string): string {
  if (error instanceof AccountApiError) return error.message;
  if (error instanceof Error && error.name === 'AccountApiError' && error.message) return error.message;
  if (error instanceof Error && error.message.trim()) return error.message;
  return fallback;
}

function mediaIdFromUrl(url: string): string | null {
  try {
    const pathname = new URL(url, typeof window !== 'undefined' ? window.location.origin : 'https://local.invalid').pathname;
    const match = /^\/api\/media\/([0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12})$/i.exec(pathname);
    return match?.[1] ?? null;
  } catch {
    return null;
  }
}

/** Prefer server-side garment loading — browser fetch hits CORS on Unsplash and some CDNs. */
function garmentUrlForServer(url: string): string | null {
  const trimmed = url.trim();
  if (!trimmed || trimmed.startsWith('blob:') || trimmed.startsWith('data:')) return null;
  try {
    const parsed = new URL(trimmed, typeof window !== 'undefined' ? window.location.origin : 'https://local.invalid');
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null;
    // Same-origin catalogue assets: send path only so the API can read dist/assets.
    if (typeof window !== 'undefined' && parsed.origin === window.location.origin) {
      if (
        parsed.pathname.startsWith('/assets/')
        || parsed.pathname.startsWith('/images/')
      ) {
        return `${parsed.pathname}${parsed.search}`;
      }
    }
    // Absolute remote (retailer CDN images) — server allowlist fetches these.
    if (/^https?:\/\//i.test(trimmed)) return trimmed;
    if (trimmed.startsWith('/')) return trimmed;
    return null;
  } catch {
    return null;
  }
}

async function blobOrDataUrlToBase64(url: string): Promise<string> {
  let response: Response;
  try {
    response = await fetch(url);
  } catch {
    throw new Error('The garment preview could not be loaded.');
  }
  if (!response.ok) throw new Error('The garment preview could not be loaded.');
  const blob = await response.blob();
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || '');
      const comma = result.indexOf(',');
      if (comma < 0) {
        reject(new Error('The garment preview could not be encoded.'));
        return;
      }
      resolve(result.slice(comma + 1));
    };
    reader.onerror = () => reject(new Error('The garment preview could not be encoded.'));
    reader.readAsDataURL(blob);
  });
}

/**
 * Customer-facing blockers only — never dump ops/server checks when live is simply off.
 * Priority: sign-in → storage consent → live disabled → customer live prerequisites.
 * API key / budget are never shown to customers (ops-only).
 */
function generationBlockers(availability: TryOnAvailabilityResponse | null, usesAccount: boolean): string[] {
  if (!usesAccount) return ['Sign in with an adult account to use the Fitting Room.'];
  if (!availability) return ['Checking try-on availability…'];
  if (availability.generationMode !== 'unavailable') return [];

  const checks = availability.readiness?.checks || {};
  if (!availability.privatePhotoStorageConsent && !checks.privatePhotoStorageConsent) {
    return ['Grant private photograph storage consent before using saved photos.'];
  }

  // Live is off (Render/production default): one honest message — not a checklist of plan/key/budget.
  if (!availability.liveEnabled) {
    return ['Live virtual try-on is currently unavailable.'];
  }

  // Live flag is on but this account/server is not ready — only actionable customer items.
  const blockers: string[] = [];
  if (!availability.externalPhotoAiConsent) {
    blockers.push('Grant external AI consent to continue.');
  }
  if (availability.aiImageEntitlement === false) {
    blockers.push('This plan does not include virtual try-on.');
  }
  if (
    typeof availability.creditBalance === 'number'
    && typeof availability.estimatedCustomerCredits === 'number'
    && availability.creditBalance < availability.estimatedCustomerCredits
  ) {
    blockers.push('You need available try-on credits.');
  }
  // Ops gaps (key/budget) collapse to the same customer-safe line.
  if (blockers.length === 0) {
    blockers.push('Live virtual try-on is currently unavailable.');
  }
  return blockers;
}

export const TryOnPlaceholder: React.FC<TryOnPlaceholderProps> = ({
  onNavigate,
  profile = null,
  preloadedOutfit,
  preloadedGarment,
  familyMemberName,
  photos,
  usesAccount = false,
  onUnauthenticated,
  onClearGarment,
  onClearOutfit,
  onBuyTriedOn,
}) => {
  const options = useMemo(() => personOptions(photos), [photos]);
  const preferredPerson = options.find((item) => item.slot === 'style_avatar')
    || options.find((item) => item.slot === 'full_body_front')
    || options[0];
  const [personMediaId, setPersonMediaId] = useState<string | undefined>(preferredPerson?.mediaId);
  const [category, setCategory] = useState<TryOnCategory>(categoryFromText(preloadedGarment?.category));
  const [garmentMode, setGarmentMode] = useState<GarmentMode>(preloadedGarment ? 'shop' : 'existing');
  const [accountGarments, setAccountGarments] = useState<TryOnGarmentOption[]>([]);
  const [selectedGarmentId, setSelectedGarmentId] = useState<string>('');
  const [shopBasePick, setShopBasePick] = useState<BrowsePhoto | null>(
    preloadedGarment
      ? {
        id: `shop:${preloadedGarment.productId}`,
        name: preloadedGarment.productName,
        category: categoryFromText(preloadedGarment.category),
        imageUrl: preloadedGarment.imageUrl,
        source: 'shop',
        productId: preloadedGarment.productId,
        retailer: preloadedGarment.retailer,
        priceZar: preloadedGarment.priceZar,
      }
      : null,
  );
  const [browseCategory, setBrowseCategory] = useState<BrowseCategory>(
    categoryFromText(preloadedGarment?.category) || 'tops',
  );
  const [shopNote, setShopNote] = useState('Searching live SA storefronts when available; catalogue listings are an offline fallback only.');
  const [catalogueTick, setCatalogueTick] = useState(0);
  const [garmentFile, setGarmentFile] = useState<File | null>(null);
  const [garmentPreview, setGarmentPreview] = useState<string | undefined>(preloadedGarment?.imageUrl);
  const [layers, setLayers] = useState<Partial<Record<LayerKind, LayerPick>>>({});
  const [activeLayerPicker, setActiveLayerPicker] = useState<LayerKind | null>(null);
  const [layerProgress, setLayerProgress] = useState<string | null>(null);
  const [availability, setAvailability] = useState<TryOnAvailabilityResponse | null>(null);
  const [step, setStep] = useState<Step>('garment');
  const [tryOnWaitIndex, setTryOnWaitIndex] = useState(0);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [job, setJob] = useState<TryOnJobRecord | null>(null);
  const [fittings, setFittings] = useState<TryOnJobRecord[]>([]);
  const [resultByView, setResultByView] = useState<Partial<Record<ResultView, TryOnJobRecord>>>({});
  const [activeResultView, setActiveResultView] = useState<ResultView>('front');
  const [stylistOpinion, setStylistOpinion] = useState<TryOnOpinion | null>(null);
  const [buyProduct, setBuyProduct] = useState<Product | null>(null);
  const [opinionLoading, setOpinionLoading] = useState(false);
  const garmentInputRef = useRef<HTMLInputElement>(null);
  const pollRef = useRef<number | null>(null);

  const frontPerson = options.find((item) => item.slot === 'style_avatar')
    || options.find((item) => item.slot === 'full_body_front')
    || options.find((item) => item.slot !== 'full_body_back' && item.slot !== 'full_body_additional');
  // Prefer dedicated back slot; fall back to older uploads that were stored as additional.
  const backPerson = options.find((item) => item.slot === 'full_body_back')
    || options.find((item) => item.slot === 'full_body_additional');
  const activePhoto = options.find((item) => item.mediaId === personMediaId)?.url || preferredPerson?.url;
  const selectedGarment = accountGarments.find((item) => item.id === selectedGarmentId);
  const generationMode = availability?.generationMode || 'unavailable';
  const hasFullBody = Boolean(photos?.styleAvatarMediaId || photos?.fullBodyFrontMediaId);
  const hasBackPhoto = Boolean(backPerson?.mediaId);

  useEffect(() => {
    let cancelled = false;
    void ensureLiveCatalogueSearch({
      q: 'women clothing fashion',
      retailers: profile?.shopping?.favoriteRetailers,
    }).then((products) => {
      if (cancelled) return;
      if (products.length) {
        setCatalogueTick((n) => n + 1);
        setShopNote('Live storefront listings loaded for try-on browse. Confirm price on the retailer site.');
      }
    });
    return () => {
      cancelled = true;
    };
  }, [profile?.shopping?.favoriteRetailers?.join('|')]);

  useEffect(() => {
    if (step !== 'progress') {
      setTryOnWaitIndex(0);
      return;
    }
    const timer = window.setInterval(() => {
      setTryOnWaitIndex((current) => current + 1);
    }, 2800);
    return () => window.clearInterval(timer);
  }, [step]);

  useEffect(() => {
    if (!options.some((item) => item.mediaId === personMediaId)) {
      setPersonMediaId(preferredPerson?.mediaId);
    }
  }, [options, personMediaId, preferredPerson?.mediaId]);

  useEffect(() => {
    const nextCategory = categoryFromText(preloadedGarment?.category);
    setCategory(nextCategory);
    setBrowseCategory(nextCategory);
    if (preloadedGarment?.imageUrl) {
      setGarmentMode('shop');
      setGarmentPreview(preloadedGarment.imageUrl);
      setGarmentFile(null);
      setShopBasePick({
        id: `shop:${preloadedGarment.productId}`,
        name: preloadedGarment.productName,
        category: nextCategory,
        imageUrl: preloadedGarment.imageUrl,
        source: 'shop',
        productId: preloadedGarment.productId,
        retailer: preloadedGarment.retailer,
        priceZar: preloadedGarment.priceZar,
      });
      const companions = preloadedGarment.companionLayers ?? [];
      const nextLayers: Partial<Record<LayerKind, LayerPick>> = {};
      for (const layer of companions) {
        const layerCategory = categoryFromText(layer.category);
        if (layerCategory !== 'outerwear' && layerCategory !== 'shoes' && layerCategory !== 'bags' && layerCategory !== 'accessories') {
          continue;
        }
        const kind: LayerKind =
          layerCategory === 'outerwear'
            ? 'outerwear'
            : layerCategory === 'shoes'
              ? 'shoes'
              : 'accessory';
        nextLayers[kind] = {
          name: layer.productName,
          category: layerCategory,
          imageUrl: layer.imageUrl,
          productId: layer.productId,
          retailer: layer.retailer,
          priceZar: layer.priceZar,
          source: 'shop',
        };
      }
      setLayers(nextLayers);
      // Skip ahead: photo ready → confirm; otherwise land on photograph step.
      setStep(hasFullBody || preferredPerson?.mediaId ? 'confirm' : 'photo');
    }
  }, [preloadedGarment, hasFullBody, preferredPerson?.mediaId]);

  const categorizedAccountGarments = useMemo((): BrowsePhoto[] => {
    return accountGarments.map((item) => {
      const mapped = normalizeTryOnCategory(item.category);
      return {
        id: item.id,
        name: item.name,
        category: mapped,
        imageUrl: mediaDisplayUrl(item.mediaId),
        source: item.source === 'wardrobe' ? 'wardrobe' : 'upload',
        mediaId: item.mediaId,
        wardrobeItemId: item.wardrobeItemId ?? undefined,
        fabric: item.fabric ?? null,
        notes: item.note ?? null,
        pairingNotes: item.pairingNotes ?? null,
        shortDescription: null,
        longDescription: null,
        stylingSuggestions: [],
      };
    });
  }, [accountGarments]);

  const browsePhotos = useMemo((): BrowsePhoto[] => {
    const fromAccount = categorizedAccountGarments.filter((item) => (
      browseCategory === 'uncategorized'
        ? item.category === 'uncategorized'
        : item.category === browseCategory
    ));
    const fromShop: BrowsePhoto[] = browseCategory === 'uncategorized'
      ? []
      : shopProductsForTryOnCategory(browseCategory, profile).map((product) => ({
        id: `shop:${product.id}`,
        name: product.name,
        category: browseCategory,
        imageUrl: product.imageUrl,
        source: 'shop',
        productId: product.id,
        retailer: product.retailer,
        priceZar: product.demoPriceZar,
        fabric: null,
        notes: null,
        pairingNotes: null,
        shortDescription: product.shortDescription,
        longDescription: product.longDescription,
        stylingSuggestions: product.stylingSuggestions,
      }));
    // Wardrobe / uploads first, then profile-ranked shop pieces.
    return [...fromAccount, ...fromShop];
  }, [browseCategory, categorizedAccountGarments, profile, catalogueTick]);

  const selectedBrowseId = garmentMode === 'existing' && selectedGarmentId
    ? selectedGarmentId
    : garmentMode === 'shop' && shopBasePick
      ? shopBasePick.id
      : garmentMode === 'shop' && preloadedGarment
        ? `shop:${preloadedGarment.productId}`
        : '';

  const selectedBrowsePhoto = useMemo(() => {
    if (!selectedBrowseId) return null;
    return browsePhotos.find((photo) => photo.id === selectedBrowseId)
      ?? categorizedAccountGarments.find((photo) => photo.id === selectedBrowseId)
      ?? null;
  }, [browsePhotos, categorizedAccountGarments, selectedBrowseId]);

  const selectedGarmentCopy = useMemo((): GarmentStylingCopy | null => {
    if (garmentMode === 'upload' && garmentFile) {
      return describeTryOnGarment({
        name: garmentFile.name.replace(/\.[^.]+$/, '') || 'Uploaded garment',
        category,
        source: 'upload',
        profile,
      });
    }
    if (selectedBrowsePhoto) {
      if (selectedBrowsePhoto.source === 'shop' && selectedBrowsePhoto.productId) {
        const product = tryOnCataloguePool().find((item) => item.id === selectedBrowsePhoto.productId);
        if (product) return describeShopProduct(product, profile);
      }
      return describeTryOnGarment({
        name: selectedBrowsePhoto.name,
        category: selectedBrowsePhoto.category,
        fabric: selectedBrowsePhoto.fabric,
        notes: selectedBrowsePhoto.notes,
        pairingNotes: selectedBrowsePhoto.pairingNotes,
        shortDescription: selectedBrowsePhoto.shortDescription,
        longDescription: selectedBrowsePhoto.longDescription,
        stylingSuggestions: selectedBrowsePhoto.stylingSuggestions,
        source: selectedBrowsePhoto.source === 'wardrobe' ? 'wardrobe' : selectedBrowsePhoto.source === 'shop' ? 'shop' : 'upload',
        profile,
      });
    }
    if (shopBasePick?.productId) {
      const product = tryOnCataloguePool().find((item) => item.id === shopBasePick.productId);
      if (product) return describeShopProduct(product, profile);
    }
    if (preloadedGarment) {
      const product = tryOnCataloguePool().find((item) => item.id === preloadedGarment.productId);
      if (product) return describeShopProduct(product, profile);
      return describeTryOnGarment({
        name: preloadedGarment.productName,
        category: preloadedGarment.category,
        source: 'shop',
        profile,
      });
    }
    if (selectedGarment) {
      return describeTryOnGarment({
        name: selectedGarment.name,
        category: selectedGarment.category,
        fabric: selectedGarment.fabric,
        notes: selectedGarment.note,
        pairingNotes: selectedGarment.pairingNotes,
        source: selectedGarment.source === 'wardrobe' ? 'wardrobe' : 'garment_reference',
        profile,
      });
    }
    return null;
  }, [category, garmentFile, garmentMode, preloadedGarment, profile, selectedBrowsePhoto, selectedGarment, shopBasePick]);

  const browseCategoryTabs = useMemo(() => {
    const counts = new Map<BrowseCategory, number>();
    for (const item of categorizedAccountGarments) {
      counts.set(item.category, (counts.get(item.category) ?? 0) + 1);
    }
    for (const tab of CATEGORIES) {
      counts.set(tab.id, (counts.get(tab.id) ?? 0) + shopProductsForTryOnCategory(tab.id, profile).length);
    }
    const tabs: { id: BrowseCategory; label: string; count: number }[] = CATEGORIES.map((item) => ({
      id: item.id,
      label: item.label,
      count: counts.get(item.id) ?? 0,
    }));
    const uploadedCount = counts.get('uncategorized') ?? 0;
    if (uploadedCount > 0) {
      tabs.push({ id: 'uncategorized', label: 'Uploaded', count: uploadedCount });
    }
    return tabs;
  }, [categorizedAccountGarments, profile]);

  const matchNote = useMemo(() => profileMatchSummary(profile), [profile]);

  const refreshFittings = async () => {
    if (!usesAccount) return;
    try {
      const listed = await accountApi.listTryOnFittings();
      setFittings(listed.fittings);
    } catch {
      // Keep the last successful fittings list if refresh fails.
    }
  };

  useEffect(() => {
    if (!usesAccount) return;
    let cancelled = false;
    void Promise.all([
      accountApi.tryOnAvailability(),
      accountApi.listTryOnGarments(),
      accountApi.listTryOnFittings().catch(() => ({ fittings: [] as TryOnJobRecord[] })),
    ]).then(([nextAvailability, garments, listed]) => {
      if (cancelled) return;
      setAvailability(nextAvailability);
      setAccountGarments(garments.garments);
      setShopNote(garments.shop.note);
      setFittings(listed.fittings);
      setStatusMessage(null);
      if (!preloadedGarment && garments.garments.length > 0) {
        setGarmentMode('existing');
        setSelectedGarmentId(garments.garments[0]!.id);
        setGarmentPreview(mediaDisplayUrl(garments.garments[0]!.mediaId));
        setCategory(categoryFromText(garments.garments[0]!.category));
      } else if (!preloadedGarment) {
        setGarmentMode(garments.preferredSource === 'upload' ? 'upload' : 'existing');
      }
    }).catch((error: unknown) => {
      if (cancelled) return;
      if (isUnauthorised(error)) {
        onUnauthenticated?.();
        setStatusMessage('Your session has ended. Sign in again to continue.');
        return;
      }
      setStatusMessage(null);
    });
    return () => {
      cancelled = true;
    };
  }, [usesAccount, preloadedGarment, onUnauthenticated]);

  useEffect(() => () => {
    if (pollRef.current) window.clearInterval(pollRef.current);
  }, []);

  const showStatus = (message: string) => setStatusMessage(message);

  const handleAccountError = (error: unknown, fallback: string): string => {
    if (isUnauthorised(error)) {
      onUnauthenticated?.();
      return 'Your session has ended. Sign in again to continue.';
    }
    return tryOnFailureMessage(error, fallback);
  };

  const stopPolling = () => {
    if (pollRef.current) {
      window.clearInterval(pollRef.current);
      pollRef.current = null;
    }
  };

  const watchJob = (jobId: string) => {
    stopPolling();
    setStep('progress');
    pollRef.current = window.setInterval(() => {
      void accountApi.getTryOnJob(jobId).then((next) => {
        setJob(next);
        if (next.status === 'succeeded') {
          stopPolling();
          setBusy(false);
          setStep('result');
          void refreshFittings();
          showStatus(next.demonstration
            ? 'Practice fitting complete — not a live FASHN result.'
            : 'Virtual try-on complete. This is an AI visualisation, not a precise physical fit guarantee.');
        } else if (next.status === 'failed' || next.status === 'cancelled') {
          stopPolling();
          setBusy(false);
          setStep(next.status === 'failed' ? 'result' : 'confirm');
          showStatus(next.errorMessage || (next.status === 'cancelled' ? 'Try-on cancelled.' : 'Try-on failed.'));
        }
      }).catch((error) => {
        stopPolling();
        setBusy(false);
        setStep('confirm');
        showStatus(handleAccountError(error, 'The try-on job could not be refreshed.'));
      });
    }, 400);
  };

  const handleGarmentFile = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    setGarmentMode('upload');
    setGarmentFile(file);
    setSelectedGarmentId('');
    setShopBasePick(null);
    setGarmentPreview(URL.createObjectURL(file));
  };

  const handleSelectExisting = (garmentId: string) => {
    const garment = accountGarments.find((item) => item.id === garmentId);
    setSelectedGarmentId(garmentId);
    setGarmentMode('existing');
    setGarmentFile(null);
    setShopBasePick(null);
    if (garment) {
      setGarmentPreview(mediaDisplayUrl(garment.mediaId));
      const mapped = normalizeTryOnCategory(garment.category);
      const nextCategory = mapped === 'uncategorized' ? categoryFromText(garment.name) : mapped;
      setCategory(nextCategory);
      setBrowseCategory(mapped === 'uncategorized' ? 'uncategorized' : nextCategory);
    }
  };

  const handleSelectBrowsePhoto = (photo: BrowsePhoto) => {
    if (photo.source === 'shop') {
      setGarmentMode('shop');
      setSelectedGarmentId('');
      setGarmentFile(null);
      setShopBasePick(photo);
      setGarmentPreview(photo.imageUrl);
      const nextCategory = photo.category === 'uncategorized' ? 'tops' : photo.category;
      setCategory(nextCategory);
      setBrowseCategory(photo.category);
      if (onClearGarment) onClearGarment();
      return;
    }
    handleSelectExisting(photo.id);
  };

  const garmentReady = Boolean(
    (garmentMode === 'existing' && selectedGarment)
    || (garmentMode === 'shop' && (shopBasePick?.imageUrl || preloadedGarment?.imageUrl))
    || (garmentMode === 'upload' && garmentFile),
  );

  const orderedLayers = useMemo(() => {
    const picks: LayerPick[] = [];
    for (const meta of LAYER_META) {
      const pick = layers[meta.kind];
      if (pick) picks.push(pick);
    }
    return picks;
  }, [layers]);

  const layerCopies = useMemo(() => {
    return orderedLayers.map((layer) => {
      if (layer.productId) {
        const product = tryOnCataloguePool().find((item) => item.id === layer.productId);
        if (product) return { layer, copy: describeShopProduct(product, profile) };
      }
      const wardrobe = accountGarments.find((item) => item.mediaId === layer.mediaId || item.wardrobeItemId === layer.wardrobeItemId);
      return {
        layer,
        copy: describeTryOnGarment({
          name: layer.name,
          category: layer.category,
          fabric: wardrobe?.fabric,
          notes: wardrobe?.note,
          pairingNotes: wardrobe?.pairingNotes,
          source: layer.source === 'shop' ? 'shop' : layer.source === 'wardrobe' ? 'wardrobe' : 'upload',
          profile,
        }),
      };
    });
  }, [accountGarments, orderedLayers, profile]);

  const buildPayloadFromPick = async (pick: {
    imageUrl?: string;
    mediaId?: string;
    wardrobeItemId?: string;
    garmentFile?: File | null;
    source?: string;
  }): Promise<Partial<{
    wardrobeItemId: string;
    garmentMediaId: string;
    garmentImageUrl: string;
    garmentImageBase64: string;
  }>> => {
    if (pick.wardrobeItemId) return { wardrobeItemId: pick.wardrobeItemId };
    if (pick.mediaId) return { garmentMediaId: pick.mediaId };
    if (pick.garmentFile) return { garmentImageBase64: await fileToBase64(pick.garmentFile) };
    if (pick.imageUrl) {
      const mediaId = mediaIdFromUrl(pick.imageUrl);
      if (mediaId) return { garmentMediaId: mediaId };
      const forServer = garmentUrlForServer(pick.imageUrl);
      if (forServer) return { garmentImageUrl: forServer };
      if (pick.imageUrl.startsWith('blob:') || pick.imageUrl.startsWith('data:')) {
        return { garmentImageBase64: await blobOrDataUrlToBase64(pick.imageUrl) };
      }
    }
    throw new Error('That garment image cannot be used for try-on. Choose a Shop listing, wardrobe photo, or upload.');
  };

  const buildGarmentPayload = async (): Promise<Partial<{
    wardrobeItemId: string;
    garmentMediaId: string;
    garmentImageUrl: string;
    garmentImageBase64: string;
  }>> => {
    if (garmentMode === 'existing' && selectedGarment) {
      if (selectedGarment.wardrobeItemId) return { wardrobeItemId: selectedGarment.wardrobeItemId };
      return { garmentMediaId: selectedGarment.mediaId };
    }
    if (garmentMode === 'shop' && (shopBasePick?.imageUrl || preloadedGarment?.imageUrl)) {
      return buildPayloadFromPick({
        imageUrl: shopBasePick?.imageUrl || preloadedGarment?.imageUrl,
        source: 'shop',
      });
    }
    if (garmentMode === 'upload' && garmentFile) {
      return { garmentImageBase64: await fileToBase64(garmentFile) };
    }
    throw new Error('Select a wardrobe garment, Shop listing, or upload.');
  };

  const waitForJobCompletion = (jobId: string): Promise<TryOnJobRecord> => new Promise((resolve, reject) => {
    const tick = () => {
      void accountApi.getTryOnJob(jobId).then((next) => {
        setJob(next);
        if (next.status === 'succeeded') resolve(next);
        else if (next.status === 'failed' || next.status === 'cancelled') {
          reject(new Error(next.errorMessage || (next.status === 'cancelled' ? 'Try-on cancelled.' : 'Try-on failed.')));
        } else {
          window.setTimeout(tick, 400);
        }
      }).catch((error) => reject(error instanceof Error ? error : new Error('The try-on job could not be refreshed.')));
    };
    tick();
  });

  const currentLookPieces = (): { name: string; category?: string | null }[] => {
    const baseName = shopBasePick?.name || preloadedGarment?.productName || selectedGarment?.name || 'Base garment';
    return [
      { name: baseName, category },
      ...orderedLayers.map((layer) => ({ name: layer.name, category: layer.category })),
    ];
  };

  const requestStylistOpinion = async (finalJob: TryOnJobRecord, view: ResultView) => {
    const pieces = currentLookPieces();
    const local = buildLocalTryOnOpinion({
      profile,
      pieces,
      view,
      demonstration: Boolean(finalJob.demonstration),
    });
    setStylistOpinion(local);
    if (!usesAccount) return;
    setOpinionLoading(true);
    try {
      const remote = await accountApi.stylistTryOnOpinion({
        pieces,
        view,
        demonstration: Boolean(finalJob.demonstration),
      });
      setStylistOpinion({
        stylistName: remote.stylistName,
        voiceLabel: remote.voiceLabel,
        verdict: remote.verdict,
        headline: remote.headline,
        body: remote.body,
        tips: remote.tips,
        source: remote.source,
      });
    } catch {
      // Keep the local persona-aware opinion if the live call is unavailable.
    } finally {
      setOpinionLoading(false);
    }
  };

  const resolveProviderId = (): TryOnProviderId | null => {
    if (generationMode === 'unavailable') return null;
    const providerId: TryOnProviderId = generationMode === 'live'
      ? (orderedLayers.length > 0 || layerNeedsMax(orderedLayers)
        ? 'fashn-tryon-max'
        : (availability?.defaultLiveProviderId || 'fashn-tryon-v1.6'))
      : 'mock';
    if (generationMode === 'live' && orderedLayers.length > 0 && providerId === 'fashn-tryon-max') {
      const maxReady = availability?.providers?.some((item) => item.id === 'fashn-tryon-max' && item.availability === 'ready');
      if (!maxReady) return null;
    }
    return providerId;
  };

  const runTryOnPipeline = async (startPersonId: string, view: ResultView): Promise<TryOnJobRecord | null> => {
    const providerId = resolveProviderId();
    if (!providerId) {
      if (generationMode === 'unavailable') {
        showStatus(availability?.note || 'The Fitting Room is currently unavailable. Your photographs have not been sent for AI processing.');
      } else {
        showStatus('Adding a jacket, shoes, or accessories on top of a look needs Try-On Max. Live Try-On Max is not ready on this server yet.');
      }
      return null;
    }

    setBusy(true);
    setJob(null);
    setStep('progress');
    setLayerProgress(null);
    const viewLabel = view === 'back' ? 'full-body back view' : 'front view';
    const totalSteps = 1 + orderedLayers.length;
    showStatus(
      view === 'back'
        ? `Generating ${viewLabel} with the same outfit…`
        : orderedLayers.length > 0
          ? `Building a layered look (${totalSteps} pieces)…`
          : (generationMode === 'live' ? 'Starting virtual try-on…' : 'Starting practice fitting…'),
    );

    let currentPersonId = startPersonId;
    const pipeline: { label: string; category: TryOnCategory; payload: Awaited<ReturnType<typeof buildGarmentPayload>> }[] = [
      {
        label: shopBasePick?.name || preloadedGarment?.productName || selectedGarment?.name || 'Base garment',
        category,
        payload: await buildGarmentPayload(),
      },
      ...await Promise.all(orderedLayers.map(async (layer) => ({
        label: layer.name,
        category: layer.category,
        payload: await buildPayloadFromPick(layer),
      }))),
    ];

    let finalJob: TryOnJobRecord | null = null;
    for (let index = 0; index < pipeline.length; index += 1) {
      const piece = pipeline[index]!;
      setLayerProgress(`${viewLabel}: layer ${index + 1} of ${pipeline.length} · ${piece.label}`);
      showStatus(`Applying ${piece.label} (${index + 1}/${pipeline.length}) for ${viewLabel}…`);

      const prepared = await accountApi.prepareTryOnJob({
        personMediaId: currentPersonId,
        category: piece.category,
        providerId,
        ...piece.payload,
      });
      if (!prepared.ok) {
        setBusy(false);
        setStep(view === 'back' && resultByView.front ? 'result' : 'confirm');
        setLayerProgress(null);
        showStatus(`Cannot generate yet: ${prepared.blockers.join(', ') || prepared.note}`);
        return null;
      }

      const created = await accountApi.createTryOnJob({
        personMediaId: currentPersonId,
        category: piece.category,
        providerId,
        idempotencyKey: `ui-${view}-layer-${index}-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`,
        ...piece.payload,
      });
      setJob(created);
      const done = created.status === 'succeeded' || created.status === 'failed' || created.status === 'cancelled'
        ? created
        : await waitForJobCompletion(created.id);
      setJob(done);
      if (done.status !== 'succeeded' || !done.resultMediaId) {
        throw new Error(done.errorMessage || `Layer "${piece.label}" did not produce a result.`);
      }
      currentPersonId = done.resultMediaId;
      finalJob = done;
    }

    if (finalJob) {
      setResultByView((current) => ({ ...current, [view]: finalJob! }));
      setActiveResultView(view);
      setJob(finalJob);
      void requestStylistOpinion(finalJob, view);
    }
    setBusy(false);
    setLayerProgress(null);
    setStep('result');
    void refreshFittings();
    return finalJob;
  };

  const handleGenerate = async () => {
    if (!usesAccount) {
      showStatus('Sign in to use the Fitting Room with your private photographs.');
      return;
    }
    if (!personMediaId) {
      showStatus('Add a private full-body photograph in My Profile → Manage Photos first.');
      return;
    }
    if (!garmentReady) {
      showStatus('Select a base garment before generating a fitting.');
      return;
    }

    const view: ResultView = backPerson?.mediaId && personMediaId === backPerson.mediaId ? 'back' : 'front';
    try {
      if (view === 'front') {
        setResultByView({});
        setStylistOpinion(null);
      }
      const finalJob = await runTryOnPipeline(personMediaId, view);
      if (!finalJob) return;
      showStatus(
        finalJob.demonstration
          ? (orderedLayers.length > 0
            ? 'Layered practice fitting complete — not a live FASHN result.'
            : 'Practice fitting complete — not a live FASHN result.')
          : (orderedLayers.length > 0
            ? 'Layered virtual try-on complete. Use Back view to see the rear when you have a back photo.'
            : 'Virtual try-on complete. Use Back view to see the rear when you have a back photo.'),
      );
    } catch (error) {
      setBusy(false);
      setLayerProgress(null);
      setStep('confirm');
      showStatus(handleAccountError(error, 'The layered try-on could not be completed.'));
    }
  };

  const handleGenerateBackView = async () => {
    if (!usesAccount) {
      showStatus('Sign in to use the Fitting Room with your private photographs.');
      return;
    }
    if (!garmentReady) {
      showStatus('Select a base garment before generating a back view.');
      return;
    }
    if (!backPerson?.mediaId) {
      showStatus('Add a full-body back photo in My Profile → Manage Photos, then generate the back view.');
      return;
    }
    try {
      const finalJob = await runTryOnPipeline(backPerson.mediaId, 'back');
      if (!finalJob) return;
      showStatus(
        finalJob.demonstration
          ? 'Full-body back view ready — practice result, not a live FASHN fitting.'
          : 'Full-body back try-on view ready. Toggle Front and Back to compare.',
      );
    } catch (error) {
      setBusy(false);
      setLayerProgress(null);
      setStep(resultByView.front ? 'result' : 'confirm');
      showStatus(handleAccountError(error, 'The back-view try-on could not be completed.'));
    }
  };

  const handleCancel = async () => {
    if (!job) return;
    try {
      const cancelled = await accountApi.cancelTryOnJob(job.id);
      setJob(cancelled);
      if (cancelled.status === 'cancelled') {
        stopPolling();
        setBusy(false);
        setStep('confirm');
        showStatus('Try-on cancelled.');
      }
    } catch (error) {
      showStatus(handleAccountError(error, 'That job could not be cancelled.'));
    }
  };

  const handleGrantExternalConsent = async () => {
    try {
      await accountApi.setPrivacyConsent({ purpose: 'external_photo_ai', granted: true, captureMethod: 'settings_toggle' });
      const next = await accountApi.tryOnAvailability();
      setAvailability(next);
      showStatus('External photograph AI consent is recorded.');
    } catch (error) {
      showStatus(handleAccountError(error, 'Consent could not be saved.'));
    }
  };

  const handleDeleteFitting = async (id: string) => {
    try {
      await accountApi.deleteTryOnJob(id);
      if (job?.id === id) {
        setJob(null);
        setStep('fittings');
      }
      await refreshFittings();
      showStatus('Fitting removed from this account.');
    } catch (error) {
      showStatus(handleAccountError(error, 'That fitting could not be removed.'));
    }
  };

  // Final “After” image MUST come from the job’s private result media — never garmentPreview / shop image.
  const activeViewJob = resultByView[activeResultView] || job;
  const hasCompletedResult = Boolean(activeViewJob?.status === 'succeeded' && activeViewJob.resultMediaId);
  const resultUrl = hasCompletedResult && activeViewJob?.resultMediaId ? mediaDisplayUrl(activeViewJob.resultMediaId) : undefined;

  const buyableProduct = useMemo((): Product | null => {
    const productId = shopBasePick?.productId
      || selectedBrowsePhoto?.productId
      || preloadedGarment?.productId
      || null;
    if (productId) {
      const match = tryOnCataloguePool().find((item) => item.id === productId);
      if (match) return match;
    }
    const label = (activeViewJob?.label || shopBasePick?.name || preloadedGarment?.productName || selectedGarment?.name || '')
      .trim()
      .toLowerCase();
    if (!label) return null;
    const pool = tryOnCataloguePool();
    return pool.find((item) => item.name.toLowerCase() === label)
      || pool.find((item) => label.includes(item.name.toLowerCase()) || item.name.toLowerCase().includes(label))
      || null;
  }, [activeViewJob?.label, preloadedGarment, selectedBrowsePhoto?.productId, selectedGarment?.name, shopBasePick]);

  const buyContext = useMemo((): ShopPreloadedContext => {
    const name = buyableProduct?.name
      || shopBasePick?.name
      || preloadedGarment?.productName
      || selectedGarment?.name
      || activeViewJob?.label
      || 'Tried-on garment';
    const shopCategory = buyableProduct?.category
      || preloadedGarment?.category
      || shopBasePick?.category
      || selectedGarment?.category
      || category
      || 'All';
    return {
      outfitTitle: `Buy ${name}`,
      category: String(shopCategory),
      pieces: [name],
      focusProductId: buyableProduct?.id,
    };
  }, [activeViewJob?.label, buyableProduct, category, preloadedGarment, selectedGarment, shopBasePick]);

  const handleBuyNow = () => {
    if (buyableProduct) {
      setBuyProduct(buyableProduct);
      return;
    }
    if (onBuyTriedOn) {
      onBuyTriedOn(buyContext);
      return;
    }
    onNavigate('shop');
  };
  const selectResultView = (view: ResultView) => {
    setActiveResultView(view);
    const next = resultByView[view];
    if (next) setJob(next);
  };
  const blockers = generationBlockers(availability, usesAccount);
  const generateLabel = generationMode === 'unavailable'
    ? 'Fitting Room Unavailable'
    : orderedLayers.length > 0
      ? (generationMode === 'live'
        ? `Generate layered look (${1 + orderedLayers.length})`
        : `Practice layered look (${1 + orderedLayers.length})`)
      : generationMode === 'live'
        ? 'Generate Fitting'
        : 'Run Practice Try-On';

  const goToStep = (next: Step) => {
    if (next === 'result' && !hasCompletedResult && job?.status !== 'failed') {
      showStatus('No generated try-on result yet. Confirm your selections and generate first.');
      setStep('confirm');
      return;
    }
    setStep(next);
  };

  return (
    <div className="max-w-3xl mx-auto space-y-6 text-left" data-testid="tryon-page">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <button
          type="button"
          onClick={() => onNavigate('home')}
          className="inline-flex items-center gap-1.5 min-h-11 text-xs font-medium text-[#5C585E] hover:text-[#242326] transition-colors cursor-pointer self-start"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Home</span>
        </button>
        <span className="text-[10px] sm:text-xs font-semibold uppercase tracking-wider text-[#B49361]">
          Virtual Fitting Room · {generationMode === 'live' ? 'Live ready' : generationMode === 'local_mock' ? 'Practice mode only' : 'Unavailable'}
        </span>
      </div>

      <div className="rounded-3xl bg-white border border-[#242326]/10 p-4 sm:p-8 shadow-sm space-y-5 sm:space-y-6">
        <div className="flex items-start gap-3 sm:gap-4">
          <div className="w-11 h-11 sm:w-12 sm:h-12 rounded-2xl bg-[#E5CDBE] text-[#9C6A61] flex items-center justify-center shrink-0">
            <Camera className="w-5 h-5 sm:w-6 sm:h-6" />
          </div>
          <div className="min-w-0">
            <h1 className="font-serif text-xl sm:text-3xl font-semibold text-[#242326]">
              Virtual Fitting Room
            </h1>
            <p className="text-xs sm:text-sm text-[#5C585E] mt-1">
              Choose a base piece, optionally add a jacket, shoes, and accessories, then generate a private layered try-on when authorised.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-2 text-[11px]">
          {([
            ['garment', '1 · Clothing'],
            ['photo', '2 · Photograph'],
            ['confirm', '3 · Confirm'],
            ['result', '4 · Result'],
            ['fittings', 'My Fittings'],
          ] as const).map(([id, label]) => {
            const resultLocked = id === 'result' && !hasCompletedResult;
            return (
              <button
                key={id}
                type="button"
                onClick={() => goToStep(id)}
                disabled={resultLocked}
                title={resultLocked ? 'Available after a successful generation' : undefined}
                className={`px-3 py-1.5 rounded-full border transition-colors ${
                  resultLocked ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'
                } ${
                  step === id || (step === 'progress' && id === 'confirm')
                    ? 'bg-[#9C6A61] text-white border-[#9C6A61]'
                    : 'bg-[#FAF7F2] text-[#5C585E] border-[#242326]/10 hover:text-[#242326]'
                }`}
              >
                {label}
              </button>
            );
          })}
        </div>

        {statusMessage && (
          <div role="status" className="p-4 rounded-2xl bg-amber-50 border border-amber-200 text-xs text-amber-950 leading-relaxed">
            {statusMessage}
          </div>
        )}

        {generationMode === 'unavailable' && (
          <div className="p-4 rounded-2xl bg-[#F6F2EC] border border-[#242326]/10 text-xs text-[#5C585E] space-y-2" data-testid="tryon-unavailable">
            <p className="font-semibold text-[#242326]">Live virtual try-on is currently unavailable</p>
            {blockers.length > 0 ? (
              <ul className="list-disc pl-4 space-y-1">
                {blockers.map((reason) => (
                  <li key={reason}>{reason}</li>
                ))}
              </ul>
            ) : (
              <p>{availability?.note || 'Your photographs have not been sent for AI processing.'}</p>
            )}
            {!availability?.externalPhotoAiConsent && usesAccount && (
              <Button type="button" variant="secondary" size="sm" onClick={() => void handleGrantExternalConsent()}>
                Grant external AI consent to continue
              </Button>
            )}
          </div>
        )}

        {generationMode === 'local_mock' && (
          <div className="p-4 rounded-2xl bg-[#FAF7F2] border border-[#B49361]/40 text-xs text-[#5C585E]">
            <span className="font-semibold text-[#9C6A61]">Practice mode.</span>{' '}
            This environment can run a labelled practice try-on that does not call FASHN and is not a real fitting.
          </div>
        )}

        {preloadedGarment && garmentMode === 'shop' && (
          <div className="p-4 sm:p-5 rounded-2xl bg-[#FAF7F2] border border-[#B49361]/40 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="w-16 h-20 rounded-xl overflow-hidden shrink-0 border border-[#242326]/10 bg-white">
                <ImageWithFallback src={preloadedGarment.imageUrl} alt={preloadedGarment.productName} className="w-full h-full object-cover" />
              </div>
              <div>
                <span className="text-[10px] uppercase font-bold tracking-wider text-[#9C6A61] flex items-center gap-1">
                  <Sparkles className="w-3 h-3" />
                  {familyMemberName ? `Fitting for ${familyMemberName}` : 'Shop garment preselected'}
                </span>
                <h4 className="font-serif text-base font-semibold text-[#242326] mt-0.5">{preloadedGarment.productName}</h4>
                <p className="text-xs text-[#5C585E] mt-0.5">
                  Catalogue listing · {preloadedGarment.retailer}. Not a verified retailer offer.
                </p>
              </div>
            </div>
            {onClearGarment && (
              <button type="button" onClick={onClearGarment} className="p-1.5 rounded-full text-[#5C585E] hover:bg-white cursor-pointer" title="Remove garment">
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        )}

        {preloadedOutfit && !preloadedGarment && (
          <div className="p-4 rounded-2xl bg-[#FAF7F2] border border-[#9C6A61]/30 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="w-16 h-16 rounded-xl overflow-hidden border border-[#242326]/10">
                <ImageWithFallback src={preloadedOutfit.imageUrl} alt={preloadedOutfit.title} className="w-full h-full object-cover" />
              </div>
              <div>
                <span className="text-[10px] uppercase font-bold tracking-wider text-[#9C6A61]">Outfit from Discover</span>
                <h4 className="font-serif text-base font-semibold text-[#242326]">{preloadedOutfit.title}</h4>
              </div>
            </div>
            {onClearOutfit && (
              <button type="button" onClick={onClearOutfit} className="p-1.5 rounded-full text-[#5C585E] cursor-pointer"><X className="w-4 h-4" /></button>
            )}
          </div>
        )}

        {(step === 'garment') && (
          <div className="space-y-4">
            <h2 className="font-serif text-lg font-semibold text-[#242326]">Select clothing</h2>
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                variant={garmentMode !== 'upload' ? 'primary' : 'secondary'}
                size="sm"
                onClick={() => setGarmentMode(shopBasePick || preloadedGarment ? 'shop' : 'existing')}
              >
                Browse photos
              </Button>
              <Button type="button" variant={garmentMode === 'upload' ? 'primary' : 'secondary'} size="sm" icon={<Upload className="w-4 h-4" />} onClick={() => garmentInputRef.current?.click()}>
                Upload new
              </Button>
              <input ref={garmentInputRef} type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={handleGarmentFile} />
            </div>
            <p className="text-[11px] text-[#5C585E]">{shopNote}</p>
            <p className="text-[11px] text-[#866a40] font-medium leading-relaxed">{matchNote}</p>

            {garmentMode !== 'upload' && (
              <div className="space-y-3">
                <div className="flex gap-2 overflow-x-auto pb-1 -mx-1 px-1">
                  {browseCategoryTabs.map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => {
                        setBrowseCategory(tab.id);
                        if (tab.id !== 'uncategorized') setCategory(tab.id);
                      }}
                      className={`shrink-0 rounded-full px-3 py-1.5 text-[11px] font-semibold border transition-colors cursor-pointer ${
                        browseCategory === tab.id
                          ? 'bg-[#242326] text-white border-[#242326]'
                          : 'bg-white text-[#5C585E] border-[#242326]/12 hover:border-[#242326]/30'
                      }`}
                    >
                      {tab.label}
                      <span className="ml-1 opacity-70">{tab.count}</span>
                    </button>
                  ))}
                </div>

                {browsePhotos.length > 0 ? (
                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5">
                    {browsePhotos.map((photo) => {
                      const selected = selectedBrowseId === photo.id;
                      return (
                        <button
                          key={photo.id}
                          type="button"
                          onClick={() => handleSelectBrowsePhoto(photo)}
                          className={`group relative aspect-[3/4] rounded-xl overflow-hidden border-2 text-left cursor-pointer transition-all ${
                            selected
                              ? 'border-[#9C6A61] ring-2 ring-[#9C6A61]/25'
                              : 'border-[#242326]/10 hover:border-[#242326]/25'
                          }`}
                        >
                          <img src={photo.imageUrl} alt={photo.name} className="w-full h-full object-cover" />
                          <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/75 to-transparent px-1.5 pt-6 pb-1.5">
                            <p className="text-[10px] font-semibold text-white truncate leading-tight">{photo.name}</p>
                            <p className="text-[9px] text-white/85 capitalize truncate">
                              {photo.source === 'wardrobe' ? 'Wardrobe' : photo.source === 'upload' ? 'Uploaded' : 'Shop'}
                              {photo.fabric ? ` · ${photo.fabric}` : photo.shortDescription ? ` · ${photo.shortDescription}` : ''}
                            </p>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                ) : (
                  <p className="text-xs text-[#5C585E]">
                    No photos in this category yet. Try another category, open Shop, or upload a garment image.
                  </p>
                )}

                {browseCategory === 'uncategorized' && (
                  <label className="text-xs text-[#5C585E] block max-w-xs">
                    Assign category for try-on
                    <select
                      className="mt-1 block w-full rounded-xl border border-[#242326]/12 bg-white px-3 py-2 text-[#242326]"
                      value={category}
                      onChange={(event) => setCategory(event.target.value as TryOnCategory)}
                    >
                      {CATEGORIES.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}
                    </select>
                  </label>
                )}
              </div>
            )}

            {garmentMode === 'upload' && (
              <div className="space-y-3">
                <p className="text-xs text-[#5C585E]">Choose a category for the garment you uploaded.</p>
                <label className="text-xs text-[#5C585E] block max-w-xs">
                  Garment category
                  <select
                    className="mt-1 block w-full rounded-xl border border-[#242326]/12 bg-white px-3 py-2 text-[#242326]"
                    value={category}
                    onChange={(event) => setCategory(event.target.value as TryOnCategory)}
                  >
                    {CATEGORIES.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}
                  </select>
                </label>
                {garmentPreview && (
                  <div className="w-24 h-32 rounded-xl overflow-hidden border border-[#242326]/10">
                    <img src={garmentPreview} alt="Uploaded garment" className="w-full h-full object-cover" />
                  </div>
                )}
              </div>
            )}

            {garmentMode !== 'upload' && garmentPreview && selectedBrowseId && (
              <p className="text-[11px] text-[#5C585E]">
                Selected: <span className="font-semibold text-[#242326]">{shopBasePick?.name || selectedGarment?.name || preloadedGarment?.productName}</span>
              </p>
            )}

            {selectedGarmentCopy && garmentReady && (
              <GarmentDescriptionCard
                title={shopBasePick?.name || selectedGarment?.name || preloadedGarment?.productName || garmentFile?.name || 'Selected garment'}
                copy={selectedGarmentCopy}
              />
            )}

            <div className="rounded-2xl border border-[#242326]/10 bg-[#FAF7F2] p-4 space-y-3">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[#866a40]">Build the look</p>
                <h3 className="font-serif text-base font-semibold text-[#242326] mt-0.5">Add jacket, shoes & accessories</h3>
                <p className="text-[11px] text-[#5C585E] mt-1 leading-relaxed">
                  Extra pieces are added over your base look — for example a jacket over a dress keeps the dress underneath. Only add the layers you want; leave the rest empty.
                </p>
              </div>
              <div className="space-y-2">
                {LAYER_META.map((meta) => {
                  const pick = layers[meta.kind];
                  return (
                    <div key={meta.kind} className="rounded-xl bg-white border border-[#242326]/8 p-3 flex items-center gap-3">
                      <div className="w-12 h-14 rounded-lg overflow-hidden bg-[#F6F2EC] border border-[#242326]/8 shrink-0">
                        {pick && displayableImageUrl(pick.imageUrl) ? (
                          <img src={displayableImageUrl(pick.imageUrl)} alt={pick.name} className="w-full h-full object-cover" />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center text-[#B49361]">
                            <Shirt className="w-4 h-4" />
                          </div>
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-semibold text-[#242326]">{meta.title}</p>
                        <p className="text-[11px] text-[#5C585E] truncate">{pick ? pick.name : meta.hint}</p>
                      </div>
                      {pick ? (
                        <button
                          type="button"
                          onClick={() => setLayers((current) => {
                            const next = { ...current };
                            delete next[meta.kind];
                            return next;
                          })}
                          className="text-[11px] font-semibold text-[#9C6A61] hover:text-[#794E46] cursor-pointer"
                        >
                          Remove
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setActiveLayerPicker(meta.kind)}
                          className="text-[11px] font-semibold px-2.5 py-1.5 rounded-lg bg-[#242326] text-white cursor-pointer"
                        >
                          Add
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>

              {activeLayerPicker && (() => {
                const meta = LAYER_META.find((item) => item.kind === activeLayerPicker)!;
                const shopOptions = shopProductsForLayer(meta, profile);
                const wardrobeOptions = accountGarments.filter((item) => {
                  const mapped = categoryFromText(item.category);
                  return meta.categories.includes(mapped) || meta.categories.includes(categoryFromText(item.name));
                });
                return (
                  <div className="rounded-xl border border-[#9C6A61]/25 bg-white p-3 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs font-semibold text-[#242326]">Choose {meta.title.toLowerCase()}</p>
                      <button type="button" onClick={() => setActiveLayerPicker(null)} className="text-[11px] text-[#5C585E] cursor-pointer">Close</button>
                    </div>
                    {wardrobeOptions.length > 0 && (
                      <div className="space-y-1.5">
                        <p className="text-[10px] uppercase tracking-wider font-semibold text-[#5C585E]">From wardrobe</p>
                        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                          {wardrobeOptions.map((item) => (
                            <button
                              key={item.id}
                              type="button"
                              onClick={() => {
                                setLayers((current) => ({
                                  ...current,
                                  [meta.kind]: {
                                    name: item.name,
                                    category: categoryFromText(item.category) || meta.categories[0]!,
                                    imageUrl: mediaDisplayUrl(item.mediaId),
                                    mediaId: item.mediaId,
                                    wardrobeItemId: item.wardrobeItemId ?? undefined,
                                    source: 'wardrobe',
                                  },
                                }));
                                setActiveLayerPicker(null);
                              }}
                              className="text-left rounded-lg border border-[#242326]/10 overflow-hidden hover:border-[#9C6A61]/40 cursor-pointer"
                            >
                              <div className="aspect-[3/4] bg-[#FAF7F2]">
                                <img src={mediaDisplayUrl(item.mediaId)} alt={item.name} className="w-full h-full object-cover" />
                              </div>
                              <p className="p-1.5 text-[10px] font-medium text-[#242326] line-clamp-2">{item.name}</p>
                              <p className="px-1.5 pb-1.5 text-[9px] text-[#5C585E] line-clamp-2">
                                {item.fabric || describeTryOnGarment({
                                  name: item.name,
                                  category: item.category,
                                  fabric: item.fabric,
                                  notes: item.note,
                                  pairingNotes: item.pairingNotes,
                                  source: item.source === 'wardrobe' ? 'wardrobe' : 'garment_reference',
                                  profile,
                                }).fabricFeel}
                              </p>
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                    <div className="space-y-1.5">
                      <p className="text-[10px] uppercase tracking-wider font-semibold text-[#5C585E]">From shop catalogue</p>
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                        {shopOptions.map((product) => (
                          <button
                            key={product.id}
                            type="button"
                            onClick={() => {
                              setLayers((current) => ({
                                ...current,
                                [meta.kind]: {
                                  name: product.name,
                                  category: categoryFromText(product.category),
                                  imageUrl: product.imageUrl,
                                  productId: product.id,
                                  retailer: product.retailer,
                                  priceZar: product.demoPriceZar,
                                  source: 'shop',
                                },
                              }));
                              setActiveLayerPicker(null);
                            }}
                            className="text-left rounded-lg border border-[#242326]/10 overflow-hidden hover:border-[#9C6A61]/40 cursor-pointer"
                          >
                            <div className="aspect-[3/4] bg-[#FAF7F2]">
                              <ImageWithFallback src={product.imageUrl} alt={product.name} className="w-full h-full" imageClassName="object-cover" />
                            </div>
                            <p className="p-1.5 text-[10px] font-medium text-[#242326] line-clamp-2">{product.name}</p>
                            <p className="px-1.5 text-[9px] text-[#5C585E] line-clamp-2">{product.shortDescription}</p>
                            <p className="px-1.5 pb-1.5 text-[10px] text-[#5C585E]">R{product.demoPriceZar.toLocaleString('en-ZA')}</p>
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                );
              })()}
            </div>

            <Button type="button" variant="primary" size="md" disabled={!garmentReady} onClick={() => setStep('photo')}>
              Continue to photograph
            </Button>
          </div>
        )}

        {step === 'photo' && (
          <div className="space-y-4">
            <h2 className="font-serif text-lg font-semibold text-[#242326]">My photograph</h2>
            {usesAccount && activePhoto && personMediaId ? (
              <>
                <div className="p-4 rounded-2xl border border-[#242326]/10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="flex items-center gap-3">
                    <div className="w-16 h-20 rounded-xl overflow-hidden border border-[#242326]/10 bg-[#FAF7F2]">
                      <img src={activePhoto} alt="Customer" className="w-full h-full object-cover" />
                    </div>
                    <div>
                      <div className="flex items-center gap-1.5">
                        <User className="w-3.5 h-3.5 text-[#9C6A61]" />
                        <span className="text-xs font-semibold text-[#242326]">
                          {hasFullBody ? 'Full-body photograph ready' : 'Using saved account photograph'}
                        </span>
                      </div>
                      <p className="text-[11px] text-[#5C585E]">
                        {hasFullBody
                          ? 'Defaulting to your privately stored full-body front image.'
                          : 'A full-body front photograph gives the best fittings. Portrait-only images are limited.'}
                      </p>
                    </div>
                  </div>
                  {options.length > 1 && (
                    <label className="text-xs text-[#5C585E]">
                      Photograph
                      <select
                        className="mt-1 block w-full rounded-xl border border-[#242326]/12 bg-white px-3 py-2 text-[#242326]"
                        value={personMediaId}
                        onChange={(event) => setPersonMediaId(event.target.value)}
                      >
                        {options.map((option) => (
                          <option key={option.mediaId} value={option.mediaId}>{option.label}</option>
                        ))}
                      </select>
                    </label>
                  )}
                </div>
                <div className="flex flex-wrap gap-3">
                  <Button type="button" variant="secondary" size="md" onClick={() => setStep('garment')}>Back</Button>
                  <Button type="button" variant="primary" size="md" onClick={() => setStep('confirm')}>Continue to confirm</Button>
                  <Button type="button" variant="secondary" size="md" onClick={() => onNavigate('profile')}>Manage Photos</Button>
                </div>
              </>
            ) : (
              <div className="border-2 border-dashed border-[#242326]/15 rounded-3xl p-8 text-center bg-[#F6F2EC]/40">
                <h3 className="font-serif text-lg font-semibold text-[#242326]">Full-body photograph required</h3>
                <p className="text-xs sm:text-sm text-[#5C585E] max-w-md mx-auto mt-1.5 mb-6">
                  {usesAccount
                    ? 'Add a private full-body front photograph in My Profile → Manage Photos. It stays on this account until you grant separate external AI consent for live generation.'
                    : 'Sign in and save a private full-body photograph before using the Fitting Room.'}
                </p>
                <Button type="button" variant="primary" size="md" onClick={() => onNavigate('profile')}>Open My Profile</Button>
              </div>
            )}
          </div>
        )}

        {step === 'confirm' && usesAccount && personMediaId && (
          <div className="space-y-4" data-testid="tryon-confirm">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#B49361]">Before generation</p>
              <h2 className="font-serif text-lg font-semibold text-[#242326] mt-1">Ready to generate virtual try-on</h2>
              <p className="text-xs text-[#5C585E] mt-1">
                These are your inputs only — not a finished try-on result.
              </p>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3" data-testid="tryon-confirm-inputs">
              <div className="rounded-xl border border-dashed border-[#242326]/20 overflow-hidden bg-[#FAF7F2]">
                <div className="aspect-square max-h-40 bg-white">
                  {activePhoto && (
                    <img src={activePhoto} alt="Your selected photo" className="w-full h-full object-cover" data-testid="tryon-confirm-photo" />
                  )}
                </div>
                <p className="text-[11px] p-2 text-[#5C585E]">Your selected photo</p>
              </div>
              <div className="rounded-xl border border-dashed border-[#242326]/20 overflow-hidden bg-[#FAF7F2]">
                <div className="aspect-square max-h-40 bg-white">
                  {garmentPreview && (
                    <img src={garmentPreview} alt="Selected garment" className="w-full h-full object-cover" data-testid="tryon-confirm-garment" />
                  )}
                </div>
                <p className="text-[11px] p-2 text-[#5C585E]">Base · {category}</p>
              </div>
              {orderedLayers.map((layer) => (
                <div key={`${layer.category}-${layer.name}`} className="rounded-xl border border-dashed border-[#242326]/20 overflow-hidden bg-[#FAF7F2]">
                  <div className="aspect-square max-h-40 bg-white">
                    {displayableImageUrl(layer.imageUrl) ? (
                      <img src={displayableImageUrl(layer.imageUrl)} alt={layer.name} className="w-full h-full object-cover" />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-[#B49361]"><Shirt className="w-5 h-5" /></div>
                    )}
                  </div>
                  <p className="text-[11px] p-2 text-[#5C585E] line-clamp-2">{layer.category} · {layer.name}</p>
                </div>
              ))}
            </div>

            {selectedGarmentCopy && (
              <GarmentDescriptionCard
                title={shopBasePick?.name || selectedGarment?.name || preloadedGarment?.productName || 'Base garment'}
                copy={selectedGarmentCopy}
              />
            )}
            {layerCopies.map(({ layer, copy }) => (
              <GarmentDescriptionCard
                key={`desc-${layer.category}-${layer.name}`}
                title={`${layer.category} · ${layer.name}`}
                copy={copy}
              />
            ))}

            {orderedLayers.length > 0 && (
              <p className="text-[11px] text-[#5C585E] leading-relaxed">
                Generation applies {1 + orderedLayers.length} pieces in sequence. Jacket/shoes/accessory layers use Try-On Max with “keep existing outfit” instructions so a dress is not replaced by trousers.
              </p>
            )}

            {blockers.length > 0 && (
              <div
                className="p-4 rounded-2xl bg-[#FDF6F4] border border-[#9C6A61]/30 text-xs text-[#5C585E] space-y-2"
                data-testid="tryon-blockers"
                role="alert"
              >
                <p className="font-semibold text-[#242326]">Generation cannot run yet</p>
                <ul className="list-disc pl-4 space-y-1">
                  {blockers.map((reason) => (
                    <li key={reason}>{reason}</li>
                  ))}
                </ul>
                {!availability?.externalPhotoAiConsent && usesAccount && (
                  <Button type="button" variant="secondary" size="sm" onClick={() => void handleGrantExternalConsent()}>
                    Grant external AI consent to continue
                  </Button>
                )}
              </div>
            )}

            {blockers.length === 0 && (
              <div className="p-4 rounded-2xl bg-[#F6F2EC] border border-[#242326]/8 text-xs text-[#5C585E] space-y-2">
                <p>
                  Estimated customer credits:{' '}
                  <span className="font-semibold text-[#242326]">
                    {generationMode === 'live' ? (availability?.estimatedCustomerCredits ?? 1) : 0}
                  </span>
                  {typeof availability?.creditBalance === 'number' ? ` · Balance: ${availability.creditBalance}` : ''}
                </p>
                <p className="flex items-start gap-2">
                  <ShieldCheck className="w-4 h-4 text-[#9C6A61] shrink-0 mt-0.5" />
                  <span>Results are AI visualisations, not a guarantee of physical fit, colour accuracy, or stock availability.</span>
                </p>
              </div>
            )}

            <div className="flex flex-wrap gap-3">
              <Button type="button" variant="secondary" size="md" onClick={() => setStep('photo')} disabled={busy}>Back</Button>
              <Button
                type="button"
                variant="primary"
                size="md"
                disabled={busy || !garmentReady || blockers.length > 0 || generationMode === 'unavailable'}
                onClick={() => void handleGenerate()}
                data-testid="tryon-generate"
              >
                {generateLabel}
              </Button>
            </div>
          </div>
        )}

        {step === 'progress' && (
          <div className="space-y-4" data-testid="tryon-progress" role="status">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#B49361]">Generating</p>
              <h2 className="font-serif text-lg font-semibold text-[#242326] mt-1">Virtual try-on in progress</h2>
              <p className="text-xs text-[#5C585E] mt-1">
                {layerProgress
                  || (job?.status === 'queued' || job?.status === 'running'
                    ? `Provider status: ${job.status}. Please wait — this is not a finished result yet.`
                    : 'Submitting your request…')}
              </p>
            </div>
            <div className="p-6 rounded-2xl border border-[#242326]/10 bg-[#FAF7F2] flex flex-col items-center gap-3 text-center">
              <RefreshCw className="w-8 h-8 text-[#9C6A61] animate-spin" aria-hidden />
              <p
                key={tryOnWaitIndex}
                className="text-sm text-[#242326] font-medium animate-in fade-in duration-300"
              >
                {orderedLayers.length > 0 && tryOnWaitIndex % 3 === 1
                  ? 'Layering the next piece onto you…'
                  : TRYON_WAIT_LINES[tryOnWaitIndex % TRYON_WAIT_LINES.length]}
              </p>
              {busy && job && (job.status === 'queued' || job.status === 'running') && (
                <Button type="button" variant="secondary" size="md" onClick={() => void handleCancel()}>Cancel</Button>
              )}
            </div>
          </div>
        )}

        {step === 'result' && job?.status === 'failed' && (
          <div className="space-y-4" data-testid="tryon-failed" role="alert">
            <h2 className="font-serif text-lg font-semibold text-[#242326]">Generation failed</h2>
            <p className="text-xs text-[#5C585E]">
              {job.errorMessage || 'The try-on could not be completed. No result image was saved.'}
            </p>
            <div className="flex flex-wrap gap-3">
              <Button type="button" variant="secondary" size="md" onClick={() => { setJob(null); setStep('confirm'); }}>
                Back to confirm
              </Button>
            </div>
          </div>
        )}

        {step === 'result' && hasCompletedResult && resultUrl && activeViewJob && (
          <div className="space-y-4" data-testid="tryon-result">
            <div className="flex items-center justify-between gap-3 flex-wrap">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[#B49361]">
                  {activeViewJob.demonstration ? 'Practice result — not a live virtual try-on' : 'Provider try-on result'}
                </p>
                <h2 className="font-serif text-lg font-semibold text-[#242326] mt-1">
                  {activeViewJob.demonstration ? 'Practice result' : 'Virtual try-on result'}
                </h2>
              </div>
              <span className="text-[11px] text-[#5C585E]">{activeViewJob.label}</span>
            </div>
            {activeViewJob.demonstration && (
              <p className="text-xs p-3 rounded-xl bg-[#F6F2EC] border border-[#242326]/8 text-[#5C585E]" data-testid="tryon-mock-banner">
                Practice result — not a live virtual try-on. The image below is an offline fitting, not a FASHN provider result.
              </p>
            )}

            <div className="flex flex-wrap gap-2 items-center">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-[#5C585E] mr-1">Angle</span>
              <Button
                type="button"
                variant={activeResultView === 'front' ? 'primary' : 'secondary'}
                size="sm"
                disabled={!resultByView.front && activeResultView !== 'front'}
                onClick={() => selectResultView('front')}
              >
                Front
              </Button>
              <Button
                type="button"
                variant={activeResultView === 'back' ? 'primary' : 'secondary'}
                size="sm"
                disabled={!resultByView.back}
                onClick={() => {
                  if (resultByView.back) selectResultView('back');
                }}
              >
                Back
              </Button>
              {!resultByView.back && (
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  disabled={busy}
                  onClick={() => {
                    if (!hasBackPhoto) {
                      showStatus('Add a full-body back photo in My Profile → Manage Photos first.');
                      onNavigate('profile');
                      return;
                    }
                    void handleGenerateBackView();
                  }}
                >
                  {hasBackPhoto ? (busy ? 'Generating back…' : 'Generate back view') : 'Add back photo'}
                </Button>
              )}
            </div>

            <ZoomableImageViewer
              src={resultUrl}
              alt={activeViewJob.demonstration ? 'Practice try-on result' : 'Provider try-on result'}
              caption={`${activeResultView === 'back' ? 'Full-body back view' : 'Front view'} · ${activeViewJob.demonstration ? 'Practice result — not a live virtual try-on' : 'Virtual try-on result'}`}
              data-testid="tryon-result-image"
              mediaId={activeViewJob.resultMediaId ?? undefined}
              viewLabel={activeResultView}
            />
            <p className="text-xs text-[#5C585E]">
              This is the stored try-on result for this angle — not the shop garment preview.
              A back view uses your saved full-body back photograph with the same outfit. AI visualisation only, not a precise physical fit guarantee.
            </p>

            {(stylistOpinion || opinionLoading) && (
              <div
                className={`rounded-2xl border p-4 sm:p-5 space-y-2.5 ${
                  stylistOpinion?.verdict === 'miss'
                    ? 'bg-[#FAF7F2] border-[#9C6A61]/35'
                    : stylistOpinion?.verdict === 'flatters'
                      ? 'bg-[#F6F2EC] border-[#B49361]/40'
                      : 'bg-white border-[#242326]/10'
                }`}
                data-testid="tryon-stylist-opinion"
                role="status"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-9 h-9 rounded-xl bg-[#9C6A61]/15 text-[#9C6A61] flex items-center justify-center shrink-0">
                      <MessageCircle className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-[#B49361]">
                        {stylistOpinion?.stylistName || 'Your stylist'} · opinion
                      </p>
                      <h3 className="font-serif text-base font-semibold text-[#242326] leading-snug">
                        {opinionLoading && !stylistOpinion
                          ? 'Your stylist is reviewing this look…'
                          : stylistOpinion?.headline}
                      </h3>
                    </div>
                  </div>
                  {stylistOpinion && (
                    <span className="text-[10px] font-semibold uppercase tracking-wider px-2 py-1 rounded-lg bg-white/80 border border-[#242326]/8 text-[#5C585E] shrink-0">
                      {stylistOpinion.verdict === 'flatters' ? 'Suits you' : stylistOpinion.verdict === 'miss' ? 'Not ideal' : 'Mixed'}
                      {stylistOpinion.source === 'live' ? ' · Live' : ''}
                    </span>
                  )}
                </div>
                {stylistOpinion && (
                  <>
                    <p className="text-xs sm:text-sm text-[#5C585E] leading-relaxed">{stylistOpinion.body}</p>
                    {stylistOpinion.tips.length > 0 && (
                      <ul className="space-y-1">
                        {stylistOpinion.tips.map((tip) => (
                          <li key={tip} className="text-[11px] text-[#5C585E] flex gap-2">
                            <span className="text-[#B49361] shrink-0">·</span>
                            <span>{tip}</span>
                          </li>
                        ))}
                      </ul>
                    )}
                    <p className="text-[10px] text-[#5C585E]/80">
                      Voice: {stylistOpinion.voiceLabel}. Styling commentary only — not a physical fit guarantee.
                      {opinionLoading ? ' Refreshing with your live stylist…' : ''}
                    </p>
                  </>
                )}
              </div>
            )}

            <div className="flex flex-wrap gap-3">
              <Button
                type="button"
                variant="primary"
                size="md"
                icon={<ShoppingBag className="w-4 h-4" />}
                onClick={handleBuyNow}
                data-testid="tryon-buy-now"
              >
                Buy now
              </Button>
              <Button type="button" variant="secondary" size="md" onClick={() => setStep('fittings')}>View previous results</Button>
              <Button type="button" variant="secondary" size="md" icon={<Shirt className="w-4 h-4" />} onClick={() => { setJob(null); setResultByView({}); setActiveResultView('front'); setStylistOpinion(null); setStep('garment'); }}>
                Try another garment
              </Button>
              <Button type="button" variant="secondary" size="md" icon={<Trash2 className="w-4 h-4" />} onClick={() => void handleDeleteFitting(activeViewJob.id)}>
                Delete result
              </Button>
            </div>
          </div>
        )}

        {step === 'result' && !hasCompletedResult && job?.status !== 'failed' && (
          <div className="space-y-3" data-testid="tryon-result-empty">
            <h2 className="font-serif text-lg font-semibold text-[#242326]">No result yet</h2>
            <p className="text-xs text-[#5C585E]">
              Generate a virtual try-on from the Confirm step. The garment preview is never shown as a finished result.
            </p>
            <Button type="button" variant="primary" size="md" onClick={() => setStep('confirm')}>Go to confirm</Button>
          </div>
        )}

        {step === 'fittings' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-3">
              <h2 className="font-serif text-lg font-semibold text-[#242326]">My Virtual Fittings</h2>
              <Button type="button" variant="secondary" size="sm" icon={<RefreshCw className="w-4 h-4" />} onClick={() => void refreshFittings()}>
                Refresh
              </Button>
            </div>
            {fittings.length === 0 ? (
              <p className="text-xs text-[#5C585E]">No saved fittings yet. Generate a try-on to see results here.</p>
            ) : (
              <ul className="space-y-3">
                {fittings.map((item) => {
                  const thumb = item.resultMediaId ? mediaDisplayUrl(item.resultMediaId) : undefined;
                  return (
                    <li key={item.id} className="p-3 rounded-2xl border border-[#242326]/10 flex gap-3 items-center">
                      {thumb && (
                        <button
                          type="button"
                          className="w-14 h-[4.5rem] rounded-xl overflow-hidden border border-[#242326]/10 shrink-0 cursor-pointer"
                          onClick={() => {
                            setJob(item);
                            setResultByView({ front: item });
                            setActiveResultView('front');
                            setStep('result');
                          }}
                        >
                          <img src={thumb} alt="" className="w-full h-full object-cover" />
                        </button>
                      )}
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-semibold text-[#242326] truncate">
                          {item.demonstration ? 'Practice' : 'Provider result'} · {item.category}
                        </p>
                        <p className="text-[11px] text-[#5C585E]">
                          {new Date(item.finishedAt || item.createdAt).toLocaleString()} · {item.label}
                        </p>
                      </div>
                      <button
                        type="button"
                        className="p-2 rounded-full text-[#5C585E] hover:bg-[#F6F2EC] cursor-pointer"
                        title="Delete fitting"
                        onClick={() => void handleDeleteFitting(item.id)}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        )}
      </div>

      <ProductDetailModal
        product={buyProduct}
        isOpen={Boolean(buyProduct)}
        onClose={() => setBuyProduct(null)}
        onTryItem={(garment) => {
          setBuyProduct(null);
          setGarmentMode('shop');
          setShopBasePick({
            id: `shop:${garment.productId}`,
            name: garment.productName,
            category: categoryFromText(garment.category),
            imageUrl: garment.imageUrl,
            source: 'shop',
            productId: garment.productId,
            retailer: garment.retailer,
            priceZar: garment.priceZar,
          });
          setStep('garment');
        }}
        profile={profile}
      />
    </div>
  );
};
