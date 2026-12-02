/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { Product, PreloadedGarment } from '../../types/shop';
import type { UserProfile } from '../../types';
import { fabricForProduct } from '../../data/shopData';
import { pickPreferredProductSize } from '../../utils/productSizeMatch';
import { savedProductsService } from '../../services/savedProductsService';
import { ImageWithFallback } from '../common/ImageWithFallback';
import { Button } from '../common/Button';
import { PriceComparisonModal } from './PriceComparisonModal';
import {
  X,
  Heart,
  Shirt,
  Scale,
  ExternalLink,
  Sparkles,
  Check,
  ShieldCheck,
  Tag,
  Info,
} from 'lucide-react';

interface ProductDetailModalProps {
  product: Product | null;
  isOpen: boolean;
  onClose: () => void;
  onTryItem: (garment: PreloadedGarment) => void;
  onToast?: (message: string) => void;
  profile?: UserProfile | null;
}

export const ProductDetailModal: React.FC<ProductDetailModalProps> = ({
  product,
  isOpen,
  onClose,
  onTryItem,
  onToast,
  profile = null,
}) => {
  const [selectedSize, setSelectedSize] = useState<string>('');
  const [sizeAutoPicked, setSizeAutoPicked] = useState(false);
  const [isSaved, setIsSaved] = useState<boolean>(false);
  const [showPriceComparison, setShowPriceComparison] = useState<boolean>(false);
  const [showRetailerNotice, setShowRetailerNotice] = useState<boolean>(false);

  useEffect(() => {
    if (product) {
      setIsSaved(savedProductsService.isProductSaved(product.id));
      const preferred = pickPreferredProductSize(product, profile);
      setSelectedSize(preferred || product.sizes[0] || 'M');
      setSizeAutoPicked(Boolean(preferred));
    }
  }, [product, profile]);

  if (!isOpen || !product) return null;

  const handleToggleSave = () => {
    void savedProductsService.toggleSaveProduct(product.id).then((nowSaved) => {
      setIsSaved(nowSaved);
      if (onToast) {
        onToast(
          nowSaved
            ? `Saved listing reference for "${product.name}"`
            : `Removed "${product.name}" from saved items`,
        );
      }
    }).catch(() => {
      if (onToast) onToast('That wishlist change could not be saved.');
    });
  };

  const handleSendToTryOn = () => {
    onTryItem({
      productId: product.id,
      productName: product.name,
      imageUrl: product.imageUrl,
      category: product.category,
      retailer: product.retailer,
      priceZar: product.demoPriceZar,
    });
    onClose();
  };

  const isLive = Boolean(product.isLiveOffer || product.purchaseUrl);
  const buyUrl = product.purchaseUrl || product.offers.find((o) => o.purchaseUrl)?.purchaseUrl || null;

  const handleBuy = () => {
    if (buyUrl) {
      window.open(buyUrl, '_blank', 'noopener,noreferrer');
      return;
    }
    setShowRetailerNotice(true);
  };

  return (
    <>
      <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-6 bg-[#242326]/60 backdrop-blur-xs animate-in fade-in duration-200">
        <div
          className="relative w-full max-w-4xl max-h-[94dvh] sm:max-h-[92vh] bg-white rounded-t-3xl sm:rounded-3xl shadow-2xl flex flex-col md:flex-row overflow-hidden animate-in zoom-in-95 duration-200 text-left pb-[env(safe-area-inset-bottom,0px)]"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Close button top right */}
          <button
            onClick={onClose}
            aria-label="Close product details"
            className="absolute top-3 right-3 z-20 w-11 h-11 rounded-full bg-white/90 text-[#242326] hover:bg-white shadow-md flex items-center justify-center transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>

          {/* Left Column: Editorial Product Image — capped on phones so CTAs stay reachable */}
          <div className="relative w-full md:w-1/2 aspect-[4/5] max-h-[38vh] sm:max-h-[42vh] md:max-h-none md:aspect-auto md:h-full bg-[#FAF7F2] shrink-0 overflow-hidden">
            <ImageWithFallback
              src={product.imageUrl}
              alt={product.name}
              className="w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/40 via-transparent to-transparent md:hidden" />

            {/* Quality & Retailer Badge Overlay */}
            <div className="absolute bottom-3 left-3 sm:bottom-4 sm:left-4 flex flex-col gap-1.5 items-start">
              <span className="text-[10px] uppercase font-bold tracking-wider px-2.5 py-1 rounded-lg bg-[#242326]/90 text-white backdrop-blur-xs shadow-xs">
                {product.retailer} · {product.dataQualityState}
              </span>
              <span className="text-[10px] text-white/90 drop-shadow-sm">
                {product.lastChecked}
              </span>
            </div>
          </div>

          {/* Right Column: Details & Actions */}
          <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-4 sm:p-8 flex flex-col justify-between space-y-5 sm:space-y-6">
            <div className="space-y-4">
              {/* Category, Aesthetic & Retailer Bar */}
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-[#91635a] bg-[#FAF7F2] px-2.5 py-1 rounded-md">
                    {product.category}
                  </span>
                  <span className="text-[10px] text-[#5C585E]">
                    {product.styleCategory} · {product.colour}
                  </span>
                </div>

                {/* Save Heart Button */}
                <button
                  onClick={handleToggleSave}
                  className={`min-h-11 min-w-11 px-2.5 rounded-xl border transition-all cursor-pointer flex items-center justify-center gap-1.5 text-xs font-medium shrink-0 ${
                    isSaved
                      ? 'bg-[#FAF7F2] border-[#9C6A61] text-[#91635a]'
                      : 'border-[#242326]/12 text-[#5C585E] hover:text-[#242326]'
                  }`}
                >
                  <Heart className={`w-4 h-4 ${isSaved ? 'fill-[#9C6A61]' : ''}`} />
                  <span className="hidden sm:inline">{isSaved ? 'Saved' : 'Save'}</span>
                </button>
              </div>

              {/* Title */}
              <h2 className="font-serif text-2xl sm:text-3xl font-semibold text-[#242326] leading-tight">
                {product.name}
              </h2>

              <p className="text-xs sm:text-sm text-[#242326]">
                <span className="font-bold uppercase tracking-wider text-[10px] text-[#91635a] mr-2">Material</span>
                {fabricForProduct(product)}
              </p>

              {/* Price Banner */}
              <div className="p-3.5 rounded-2xl bg-[#FAF7F2] border border-[#B49361]/25 flex items-baseline justify-between flex-wrap gap-2">
                <div>
                  <div className="text-xl sm:text-2xl font-bold text-[#242326]">
                    {isLive ? 'From' : 'Listed price:'} R{product.demoPriceZar}
                  </div>
                  {product.demoOriginalPriceZar && (
                    <div className="flex items-center gap-2 mt-0.5">
                      <span className="text-xs text-[#5C585E] line-through">
                        R{product.demoOriginalPriceZar}
                      </span>
                      <span className="text-xs font-semibold text-[#91635a]">
                        Save {product.demoDiscountPercent}%{isLive ? '' : ' (on sale)'}
                      </span>
                    </div>
                  )}
                </div>

                <button
                  onClick={() => setShowPriceComparison(true)}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#91635a] hover:text-[#7d5048] hover:underline cursor-pointer"
                >
                  <Scale className="w-3.5 h-3.5" />
                  <span>Compare {product.offers.length} Stores</span>
                </button>
              </div>

              {/* Description */}
              <div>
                <h4 className="text-xs font-bold uppercase tracking-wider text-[#242326] mb-1.5">
                  About This Piece
                </h4>
                <p className="text-xs sm:text-sm text-[#5C585E] leading-relaxed">
                  {product.longDescription}
                </p>
              </div>

              {/* Available Sizes Selector */}
              <div>
                <div className="flex items-center justify-between mb-2 gap-2">
                  <label className="text-xs font-bold uppercase tracking-wider text-[#242326]">
                    {isLive ? 'Available sizes' : 'Catalogue sizes'}
                  </label>
                  <span className="text-[10px] text-[#5C585E] text-right">
                    {sizeAutoPicked
                      ? `Your size · ${selectedSize}`
                      : isLive
                        ? 'Confirm on site'
                        : 'Confirm availability'}
                  </span>
                </div>
                <div className="flex flex-wrap gap-2">
                  {product.sizes.map((sz) => (
                    <button
                      key={sz}
                      type="button"
                      onClick={() => {
                        setSelectedSize(sz);
                        setSizeAutoPicked(false);
                      }}
                      className={`min-w-10 h-10 px-3 rounded-xl text-xs font-semibold border transition-all cursor-pointer ${
                        selectedSize === sz
                          ? 'bg-[#242326] text-white border-[#242326]'
                          : 'bg-white text-[#242326] border-[#242326]/15 hover:border-[#9C6A61]'
                      }`}
                    >
                      {sz}
                    </button>
                  ))}
                </div>
                {sizeAutoPicked ? (
                  <p className="mt-2 text-[10px] text-[#5C585E] leading-relaxed">
                    Pre-selected from your saved size profile. Tap another size to override.
                  </p>
                ) : null}
              </div>

              {/* Occasion Tags */}
              <div className="flex flex-wrap gap-1.5">
                {product.occasionTags.map((occ, i) => (
                  <span
                    key={i}
                    className="text-[10px] px-2.5 py-1 rounded-full bg-[#F6F2EC] text-[#242326] font-medium"
                  >
                    {occ}
                  </span>
                ))}
              </div>

              {/* Styling Suggestions Box */}
              {product.stylingSuggestions.length > 0 && (
                <div className="p-4 rounded-2xl bg-[#F6F2EC]/60 border border-[#242326]/8 space-y-2">
                  <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#91635a]">
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>How to Style This Piece</span>
                  </div>
                  <ul className="space-y-1.5 text-xs text-[#5C585E]">
                    {product.stylingSuggestions.map((tip, idx) => (
                      <li key={idx} className="flex items-start gap-2">
                        <span className="w-1.5 h-1.5 rounded-full bg-[#B49361] mt-1.5 shrink-0" />
                        <span>{tip}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>

            {/* Action Buttons Row */}
            <div className="pt-4 border-t border-[#242326]/8 space-y-2.5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {/* 1. Try This Item */}
                <Button
                  variant="primary"
                  size="md"
                  icon={<Shirt className="w-4 h-4 text-[#E5CDBE]" />}
                  onClick={handleSendToTryOn}
                >
                  Try It On
                </Button>

                {/* 2. Compare Prices */}
                <Button
                  variant="secondary"
                  size="md"
                  icon={<Scale className="w-4 h-4 text-[#866a40]" />}
                  onClick={() => setShowPriceComparison(true)}
                >
                  Compare Prices
                </Button>
              </div>

              {/* 3. Buy now / retailer checkout */}
              <Button
                variant="charcoal"
                size="md"
                fullWidth
                icon={<ExternalLink className="w-4 h-4" />}
                onClick={handleBuy}
              >
                Buy now at {product.retailer}
              </Button>
              <p className="text-[10px] text-center text-[#5C585E]">
                {buyUrl
                  ? 'Opens the retailer storefront in a new tab. Confirm price and stock there.'
                  : 'No live checkout URL for this listing yet.'}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Price Comparison Modal */}
      <PriceComparisonModal
        product={product}
        isOpen={showPriceComparison}
        onClose={() => setShowPriceComparison(false)}
      />

      {/* Retailer Integration Notice Modal */}
      {showRetailerNotice && (
        <div className="fixed inset-0 z-60 flex items-center justify-center p-4 bg-[#242326]/60 backdrop-blur-xs animate-in fade-in">
          <div className="bg-white rounded-3xl p-6 sm:p-8 max-w-md w-full shadow-2xl text-left space-y-4">
            <div className="w-12 h-12 rounded-2xl bg-[#B49361]/15 text-[#866a40] flex items-center justify-center">
              <Info className="w-6 h-6" />
            </div>
            <div>
              <h3 className="font-serif text-lg font-semibold text-[#242326]">
                Buy now — almost ready
              </h3>
              <p className="text-xs text-[#5C585E] mt-2 leading-relaxed">
                You selected <span className="font-semibold text-[#242326]">{product.name}</span> from {product.retailer}
                {product.demoPriceZar ? ` (listed R${product.demoPriceZar.toLocaleString('en-ZA')})` : ''}.
                Live checkout opens at the retailer once store integrations are connected.
              </p>
              <p className="text-xs text-[#5C585E] mt-1.5 leading-relaxed">
                Save the piece to your wishlist meanwhile so it stays with your look.
              </p>
            </div>
            <div className="pt-2 flex justify-end">
              <Button
                variant="primary"
                size="md"
                onClick={() => setShowRetailerNotice(false)}
              >
                Understood
              </Button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
