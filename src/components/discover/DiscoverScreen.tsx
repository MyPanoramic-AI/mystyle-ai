/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useMemo, useState } from 'react';
import type { FashionLook } from '../../types/discover';
import type { UserProfile, NavigationTab } from '../../types';
import type { PreloadedGarment, Product, ProductCategory } from '../../types/shop';
import { clearLiveCatalogueCache, ensureLiveCatalogueSearch } from '../../services/liveCatalogueCache';
import { searchShopProducts } from '../../services/shopSearchApi';
import { SavedLooksView } from './SavedLooksView';
import { ProductCard } from '../shop/ProductCard';
import { ProductDetailModal } from '../shop/ProductDetailModal';
import {
  Search,
  X,
  Sparkles,
  ArrowLeft,
  Heart,
  Compass,
  Shirt,
  MessageCircle,
  ShoppingBag,
  Loader2,
} from 'lucide-react';

const STYLE_QUERIES: Array<{ id: string; label: string; q: string; category?: ProductCategory | null }> = [
  { id: 'all', label: 'For you', q: "women's dresses tops trousers jackets shoes" },
  { id: 'elegant', label: 'Elegant', q: "women's elegant dress blazer midi" },
  { id: 'casual', label: 'Casual', q: "women's casual jeans knit top sneakers" },
  { id: 'professional', label: 'Work', q: "women's work blazer trousers shirt office" },
  { id: 'minimal', label: 'Minimal', q: "women's minimal cream linen trousers shirt" },
  { id: 'evening', label: 'Evening', q: "women's evening dress heels clutch" },
  { id: 'dresses', label: 'Dresses', q: "women's dress", category: 'Dresses' },
  { id: 'tops', label: 'Tops', q: "women's blouse top shirt", category: 'Tops & Blouses' },
  { id: 'shoes', label: 'Shoes', q: "women's shoes heels sneakers", category: 'Shoes' },
];

const DEFAULT_DISCOVER_QUERY = STYLE_QUERIES[0]!.q;

/** Map onboarding style titles to short retailer-friendly search tokens. */
const STYLE_SEARCH_TOKENS: Record<string, string> = {
  'Classic & Elegant': 'elegant',
  'Casual & Comfortable': 'casual',
  'Trendy & Bold': 'trendy',
  'Smart & Professional': 'work',
  'Modern & Minimal': 'minimal',
  'Romantic & Feminine': 'feminine',
  'Sporty & Active': 'sporty',
};

interface DiscoverScreenProps {
  profile: UserProfile;
  initialCollectionId?: string;
  initialSelectedLookId?: string;
  onNavigate: (tab: NavigationTab) => void;
  onTryThisLook: (look: FashionLook) => void;
  onAskMyStylist: (look: FashionLook) => void;
  onFindSimilarClothes: (look: FashionLook) => void;
  onSendToTryOn?: (garment: PreloadedGarment) => void;
  onBackToHome: () => void;
}

function styleSearchToken(label: string): string {
  const mapped = STYLE_SEARCH_TOKENS[label];
  if (mapped) return mapped;
  const first = label.split(/[&/]/)[0]?.trim().split(/\s+/)[0];
  return (first || '').toLowerCase().replace(/[^a-z]/g, '');
}

function colourSearchToken(label: string): string {
  const primary = label.split(/[/]/)[0]?.trim() || '';
  const parts = primary.split(/\s+/).filter(Boolean);
  const word = parts[parts.length - 1] || parts[0] || '';
  return word.toLowerCase().replace(/[^a-z]/g, '');
}

function buildProfileQuery(profile: UserProfile): string {
  const styleBits = (profile.styles || []).map(styleSearchToken).filter(Boolean).slice(0, 2);
  const colourBits = (profile.colours?.favoriteColors || [])
    .map(colourSearchToken)
    .filter(Boolean)
    .slice(0, 1);
  // Keep this short — long profile label dumps ("Casual & Comfortable…") return zero retailer hits.
  // Always include "women's" so shop search can hard-filter menswear for female shoppers.
  const bits = ["women's", ...styleBits, ...colourBits, 'dress', 'top'].filter(Boolean);
  return bits.join(' ') || DEFAULT_DISCOVER_QUERY;
}

function withPhotos(products: Product[]): Product[] {
  return products.filter((product) => Boolean(product.imageUrl?.trim()));
}

export const DiscoverScreen: React.FC<DiscoverScreenProps> = ({
  profile,
  onNavigate,
  onTryThisLook,
  onSendToTryOn,
  onBackToHome,
}) => {
  // onAskMyStylist / onFindSimilarClothes remain on the props contract for App wiring.
  const [activeTab, setActiveTab] = useState<'browse' | 'saved'>('browse');
  const [searchQuery, setSearchQuery] = useState('');
  const [activeStyleId, setActiveStyleId] = useState('all');
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 2500);
  };

  const activeStyle = STYLE_QUERIES.find((s) => s.id === activeStyleId) || STYLE_QUERIES[0]!;

  const profileQuery = useMemo(
    () => buildProfileQuery(profile),
    [profile.styles, profile.colours?.favoriteColors],
  );

  const resolvedQuery = useMemo(() => {
    const typed = searchQuery.trim();
    if (typed) return typed;
    if (activeStyleId === 'all') return profileQuery;
    return activeStyle.q;
  }, [searchQuery, activeStyleId, activeStyle.q, profileQuery]);

  useEffect(() => {
    // Drop any session cache that still holds pre-fix blank scrapes (e.g. "Go to Product: …").
    clearLiveCatalogueCache();
  }, []);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setLoadError(null);
    const category = searchQuery.trim() ? null : (activeStyle.category ?? null);

    // Fresh shop search — do not reuse a forever-cache of blank listing tiles.
    void searchShopProducts({
      q: resolvedQuery,
      category,
      pageSize: 24,
    })
      .then(async (result) => {
        if (cancelled) return;
        let list = withPhotos(result.products);
        if (list.length === 0) {
          list = withPhotos(
            await ensureLiveCatalogueSearch({
              q: resolvedQuery,
              category,
              forceRefresh: true,
            }),
          );
        }
        // Profile-tuned queries can still miss; fall back to a broad catalogue search.
        if (list.length === 0 && resolvedQuery !== DEFAULT_DISCOVER_QUERY) {
          const fallback = await searchShopProducts({
            q: DEFAULT_DISCOVER_QUERY,
            category: null,
            pageSize: 24,
          });
          if (cancelled) return;
          list = withPhotos(fallback.products);
        }
        if (cancelled) return;
        setProducts(list);
        setLoading(false);
      })
      .catch(() => {
        if (cancelled) return;
        setProducts([]);
        setLoadError('Live retailer search is unavailable right now.');
        setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [resolvedQuery, activeStyle.category, searchQuery]);

  const handleTryProduct = (garment: PreloadedGarment) => {
    if (onSendToTryOn) {
      onSendToTryOn(garment);
      return;
    }
    onNavigate('try-on');
  };

  return (
    <div className="max-w-6xl mx-auto space-y-8 animate-fadeIn pb-12">
      <div className="space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <button
            type="button"
            onClick={onBackToHome}
            className="inline-flex items-center gap-1.5 min-h-11 text-xs font-medium text-[#5C585E] hover:text-[#242326] transition-colors cursor-pointer self-start"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to Home</span>
          </button>

          <div className="flex items-center gap-1 p-1 bg-[#F6F2EC] rounded-full border border-[#242326]/5 text-xs self-start sm:self-auto">
            <button
              type="button"
              onClick={() => setActiveTab('browse')}
              className={`px-3.5 py-1.5 rounded-full font-medium transition-colors cursor-pointer flex items-center gap-1.5 ${
                activeTab === 'browse'
                  ? 'bg-white text-[#242326] shadow-2xs font-semibold'
                  : 'text-[#5C585E] hover:text-[#242326]'
              }`}
            >
              <Compass className="w-3.5 h-3.5 text-[#9C6A61]" />
              <span>Discover</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('saved')}
              className={`px-3.5 py-1.5 rounded-full font-medium transition-colors cursor-pointer flex items-center gap-1.5 ${
                activeTab === 'saved'
                  ? 'bg-white text-[#242326] shadow-2xs font-semibold'
                  : 'text-[#5C585E] hover:text-[#242326]'
              }`}
            >
              <Heart className="w-3.5 h-3.5 text-[#9C6A61]" />
              <span>Saved Looks</span>
            </button>
          </div>
        </div>

        {activeTab === 'browse' ? (
          <div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold tracking-wider uppercase text-[#9C6A61]">
                Live SA retailers
              </span>
              <span className="text-xs text-[#5C585E]">· Listing photos only</span>
            </div>
            <h1 className="font-serif text-3xl sm:text-4xl font-semibold text-[#242326] tracking-tight mt-1">
              Discover Your Next Look
            </h1>
            <p className="text-sm text-[#5C585E] max-w-xl mt-1 leading-relaxed">
              Browse real products from South African retailers, try them in the Fitting Room, or ask your stylist to build from your wardrobe.
            </p>
          </div>
        ) : null}
      </div>

      {activeTab === 'saved' ? (
        <SavedLooksView
          onOpenOutfit={(look) => onTryThisLook(look)}
          onExploreDiscover={() => setActiveTab('browse')}
          onToast={showToast}
        />
      ) : (
        <div className="space-y-6">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {[
              { label: 'Saved Looks', hint: 'Looks you kept', icon: Heart, onClick: () => setActiveTab('saved') },
              { label: 'Wardrobe', hint: 'Your own pieces', icon: Shirt, onClick: () => onNavigate('wardrobe') },
              { label: 'Stylist', hint: 'Outfit ideas from your closet', icon: MessageCircle, onClick: () => onNavigate('stylist') },
              { label: 'Shop', hint: 'Full catalogue search', icon: ShoppingBag, onClick: () => onNavigate('shop') },
            ].map(({ label, hint, icon: Icon, onClick }) => (
              <button
                key={label}
                type="button"
                onClick={onClick}
                className="text-left rounded-2xl bg-white border border-[#242326]/10 p-4 hover:border-[#9C6A61]/40 hover:shadow-xs transition-all cursor-pointer"
              >
                <span className="w-9 h-9 rounded-full bg-[#FAF7F2] text-[#9C6A61] flex items-center justify-center mb-3">
                  <Icon className="w-4 h-4" />
                </span>
                <span className="block text-sm font-semibold text-[#242326]">{label}</span>
                <span className="block text-xs text-[#5C585E] mt-0.5">{hint}</span>
              </button>
            ))}
          </div>

          <div className="relative max-w-xl">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-[#5C585E] pointer-events-none" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search live listings (e.g. black midi dress, white sneakers)…"
              className="w-full bg-white text-[#242326] placeholder-[#5C585E]/60 text-xs sm:text-sm pl-11 pr-10 py-3 rounded-2xl border border-[#242326]/12 focus:border-[#9C6A61] focus:ring-1 focus:ring-[#9C6A61] outline-none shadow-2xs transition-all"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-2 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full hover:bg-[#F6F2EC] text-[#5C585E] flex items-center justify-center cursor-pointer"
                aria-label="Clear search"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none">
            {STYLE_QUERIES.map((style) => {
              const isActive = activeStyleId === style.id && !searchQuery.trim();
              return (
                <button
                  key={style.id}
                  type="button"
                  onClick={() => {
                    setActiveStyleId(style.id);
                    setSearchQuery('');
                  }}
                  className={`shrink-0 px-4 py-2 rounded-full text-xs font-medium border transition-all cursor-pointer ${
                    isActive
                      ? 'bg-[#9C6A61] text-white border-[#9C6A61] shadow-2xs font-semibold'
                      : 'bg-white hover:bg-[#FAF7F2] text-[#5C585E] hover:text-[#242326] border-[#242326]/10'
                  }`}
                >
                  {style.label}
                </button>
              );
            })}
          </div>

          <section className="space-y-4 pt-1">
            <div className="flex items-baseline justify-between border-b border-[#242326]/10 pb-3 gap-3">
              <div>
                <h2 className="font-serif text-xl sm:text-2xl font-semibold text-[#242326]">
                  {searchQuery.trim()
                    ? `Results for “${searchQuery.trim()}”`
                    : activeStyleId === 'all'
                      ? 'Picked for your style'
                      : `${activeStyle.label} inspiration`}
                </h2>
                <p className="text-xs text-[#5C585E] mt-0.5">
                  {loading
                    ? 'Searching live retailers…'
                    : `${products.length} ${products.length === 1 ? 'listing' : 'listings'} from SA stores`}
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('shop')}
                className="text-xs font-semibold text-[#9C6A61] hover:text-[#242326] transition-colors cursor-pointer shrink-0"
              >
                Open Shop
              </button>
            </div>

            {loading ? (
              <div className="flex items-center justify-center gap-2 py-16 text-sm text-[#5C585E]">
                <Loader2 className="w-4 h-4 animate-spin text-[#9C6A61]" />
                Loading live listings…
              </div>
            ) : loadError ? (
              <div className="rounded-3xl bg-white border border-[#242326]/10 p-5 sm:p-8 text-center max-w-md mx-auto space-y-3">
                <Sparkles className="w-5 h-5 text-[#B49361] mx-auto" />
                <h3 className="font-serif text-lg font-semibold text-[#242326]">Couldn’t load listings</h3>
                <p className="text-xs text-[#5C585E] leading-relaxed">{loadError}</p>
                <button
                  type="button"
                  onClick={() => onNavigate('shop')}
                  className="px-4 py-2 rounded-xl bg-[#242326] text-white text-xs font-semibold cursor-pointer"
                >
                  Try Shop instead
                </button>
              </div>
            ) : products.length > 0 ? (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3.5 sm:gap-5">
                {products.map((product) => (
                  <ProductCard
                    key={product.id}
                    product={product}
                    onOpenDetail={setSelectedProduct}
                    onTryItem={handleTryProduct}
                    onToast={showToast}
                  />
                ))}
              </div>
            ) : (
              <div className="rounded-3xl bg-white border border-[#242326]/10 p-5 sm:p-12 text-center max-w-md mx-auto space-y-4">
                <div className="w-12 h-12 rounded-full bg-[#FAF7F2] text-[#5C585E] flex items-center justify-center mx-auto">
                  <ShoppingBag className="w-5 h-5" />
                </div>
                <div className="space-y-1">
                  <h3 className="font-serif text-lg font-semibold text-[#242326]">No listings for this search</h3>
                  <p className="text-xs text-[#5C585E] leading-relaxed">
                    Try another style chip, a broader search, or ask the stylist to shop your wardrobe gaps.
                  </p>
                </div>
                <div className="flex flex-wrap justify-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setActiveStyleId('all');
                      setSearchQuery('');
                    }}
                    className="px-4 py-2 rounded-xl bg-[#242326] text-white text-xs font-semibold cursor-pointer"
                  >
                    Reset filters
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigate('stylist')}
                    className="px-4 py-2 rounded-xl bg-[#FAF7F2] border border-[#242326]/10 text-[#242326] text-xs font-semibold cursor-pointer"
                  >
                    Ask stylist
                  </button>
                </div>
              </div>
            )}
          </section>
        </div>
      )}

      <ProductDetailModal
        isOpen={Boolean(selectedProduct)}
        product={selectedProduct}
        onClose={() => setSelectedProduct(null)}
        onTryItem={(garment) => {
          setSelectedProduct(null);
          handleTryProduct(garment);
        }}
        onToast={showToast}
        profile={profile}
      />

      {toastMessage && (
        <div className="fixed bottom-[calc(5.5rem+env(safe-area-inset-bottom,0px))] sm:bottom-8 left-1/2 -translate-x-1/2 z-50 max-w-[calc(100vw-1.5rem)] px-4 py-2.5 rounded-full bg-[#242326] text-white text-xs font-medium shadow-xl border border-white/10 animate-in fade-in zoom-in-95 duration-150">
          {toastMessage}
        </div>
      )}
    </div>
  );
};
