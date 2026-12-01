/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { StylistOutfitRecommendation, TemporaryPhotos, UserProfile } from '../../types';
import { ImageWithFallback } from '../common/ImageWithFallback';
import { ShareToFriendButton } from '../common/ShareToFriendButton';
import { listingSharePayload, outfitSharePayload } from '../../services/shareToFriend';
import { Camera, ShoppingBag, Heart, ChevronDown, ChevronUp, Loader2 } from 'lucide-react';

interface OutfitRecommendationCardProps {
  outfit: StylistOutfitRecommendation;
  profile?: UserProfile;
  photos?: TemporaryPhotos;
  onNavigateToShop: () => void;
  onShopNow?: (outfit: StylistOutfitRecommendation) => void;
  /** Generate a stylist look visualization for this outfit in chat (does not open Fitting Room). */
  onGenerateLook?: (outfit: StylistOutfitRecommendation) => void | Promise<void>;
  generateLookBusy?: boolean;
  onSelectPrompt?: (prompt: string) => void;
}

export const OutfitRecommendationCard: React.FC<OutfitRecommendationCardProps> = ({
  outfit,
  photos,
  onNavigateToShop,
  onShopNow,
  onGenerateLook,
  generateLookBusy = false,
}) => {
  const [isSaved, setIsSaved] = useState(false);
  const [showAllPieces, setShowAllPieces] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [localBusy, setLocalBusy] = useState(false);
  const busy = generateLookBusy || localBusy;

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 2500);
  };

  const handleToggleSave = () => {
    setIsSaved(!isSaved);
    showToast(!isSaved
      ? 'Kept on this screen only. It was not saved to your wardrobe or account.'
      : 'Removed from this screen.');
  };

  const displayedPieces = showAllPieces ? outfit.pieces : outfit.pieces.slice(0, 2);
  // Generated look media is full-body — never crop it into a landscape strip on mobile.
  const isGeneratedLook = Boolean(outfit.imageUrl && /\/api\/media\//.test(outfit.imageUrl));
  const identityPhotoUrl = photos?.styleAvatarUrl
    || photos?.profilePhotoUrl
    || photos?.fullBodyFrontUrl
    || undefined;
  // Concept cards must never show a stock fashion model — that looks like a different person.
  const showConceptIdentity = !isGeneratedLook;

  return (
    <div className="rounded-xl border border-[#242326]/10 bg-white overflow-hidden my-0.5 w-full max-w-xl">
      <div
        className={`relative bg-[#FAF7F2] overflow-hidden ${
          isGeneratedLook
            ? 'aspect-[3/4] max-h-[20rem] sm:max-h-[24rem]'
            : 'aspect-[16/10] max-h-[14rem] sm:max-h-[16rem]'
        }`}
      >
        {isGeneratedLook ? (
          <ImageWithFallback
            src={outfit.imageUrl}
            alt={outfit.title}
            className="w-full h-full"
            imageClassName="object-contain object-center"
            fallbackTitle={outfit.title}
            priority
          />
        ) : (
          <div
            className="absolute inset-0"
            style={{
              background: `linear-gradient(135deg, ${outfit.palette[0] || '#F6F2EC'} 0%, ${outfit.palette[1] || '#E5CDBE'} 45%, ${outfit.palette[2] || '#C4A574'} 100%)`,
            }}
          >
            {identityPhotoUrl ? (
              <div className="absolute top-3 left-3 w-[30%] max-w-[7.5rem] aspect-[3/4] rounded-2xl overflow-hidden border border-white/55 shadow-sm bg-white/25">
                <ImageWithFallback
                  src={identityPhotoUrl}
                  alt="You"
                  className="w-full h-full"
                  imageClassName="object-cover object-top"
                  fallbackTitle="You"
                  priority
                />
              </div>
            ) : null}
          </div>
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent flex flex-col justify-end p-3 text-white pointer-events-none">
          {showConceptIdentity ? (
            <span className="text-[10px] font-semibold uppercase tracking-wider text-[#E5CDBE] mb-0.5">
              Outfit concept · tap See this look
            </span>
          ) : null}
          <span className="text-[10px] text-white/80 font-medium tracking-wide">
            {outfit.occasion}
            {outfit.aesthetic ? ` · ${outfit.aesthetic}` : ''}
          </span>
          <h4 className="font-serif text-base sm:text-lg font-semibold text-white leading-snug">
            {outfit.title}
          </h4>
          {showConceptIdentity ? (
            <p className="text-[11px] text-white/90 leading-snug mt-1 max-w-[20rem]">
              {identityPhotoUrl
                ? 'Visualize this outfit on you — not a stock model.'
                : 'Generate a personal visualization of this outfit on you.'}
            </p>
          ) : null}
        </div>
      </div>

      {/* Card Content — flattened, less nested chrome */}
      <div className="p-3 space-y-2.5">
        <p className="text-xs text-[#5C585E] leading-relaxed">
          {outfit.stylistRationale}
        </p>

        <div className="flex items-center gap-1.5">
          {outfit.palette.map((color, idx) => (
            <div
              key={idx}
              className="w-4 h-4 rounded-full border border-black/10"
              style={{ backgroundColor: color }}
              title={color}
            />
          ))}
        </div>

        <div className="space-y-1.5">
          {displayedPieces.map((piece, i) => (
            <div key={i} className="flex items-center gap-2.5 text-xs">
              <div className="w-9 h-11 rounded-md overflow-hidden bg-[#F6F2EC] border border-[#242326]/8 shrink-0">
                <ImageWithFallback
                  src={piece.imageUrl || ''}
                  alt={piece.name}
                  className="w-full h-full"
                  imageClassName="object-cover object-center"
                  fallbackTitle={piece.category}
                />
              </div>
              <div className="min-w-0 flex-1">
                <p className="font-medium text-[#242326] leading-snug truncate">{piece.name}</p>
                <p className="text-[10px] text-[#5C585E] mt-0.5">
                  {piece.owned ? (
                    <span className="text-emerald-800">In wardrobe</span>
                  ) : piece.productId && piece.imageUrl ? (
                    <>{piece.retailer} · R{piece.priceZar.toLocaleString()}</>
                  ) : (
                    <span>Concept · find in Shop</span>
                  )}
                </p>
              </div>
              <ShareToFriendButton
                variant="icon"
                className="w-7 h-7"
                label={`Share ${piece.name} to a friend`}
                payload={listingSharePayload({
                  name: piece.name,
                  retailer: piece.owned ? 'Your wardrobe' : piece.retailer,
                  priceZar: piece.owned ? 0 : piece.priceZar,
                  category: piece.category,
                  productId: piece.productId,
                  imageUrl: piece.imageUrl || '',
                })}
                onToast={showToast}
              />
            </div>
          ))}

          {outfit.pieces.length > 2 && (
            <button
              onClick={() => setShowAllPieces(!showAllPieces)}
              className="w-full text-center py-1 text-[11px] font-medium text-[#9C6A61] hover:text-[#242326] flex items-center justify-center gap-1 transition-colors cursor-pointer"
            >
              <span>{showAllPieces ? 'Show fewer' : `+${outfit.pieces.length - 2} more`}</span>
              {showAllPieces ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5 pt-1">
          {!onGenerateLook ? null : (
            <button
              type="button"
              disabled={busy}
              onClick={() => {
                void (async () => {
                  setLocalBusy(true);
                  try {
                    await onGenerateLook(outfit);
                  } finally {
                    setLocalBusy(false);
                  }
                })();
              }}
              className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#9C6A61] hover:bg-[#83554D] disabled:opacity-60 text-white text-[11px] font-semibold transition-colors cursor-pointer"
              data-testid="stylist-generate-look"
              title="Ask the stylist to generate a look visualization of this outfit"
            >
              {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Camera className="w-3.5 h-3.5" />}
              <span>{busy ? 'Creating…' : 'See this look'}</span>
            </button>
          )}

          {(outfit.ownedPieceCount ?? 0) > 0 && outfit.conceptOnly ? null : (
            <button
              type="button"
              onClick={() => (onShopNow ? onShopNow(outfit) : onNavigateToShop())}
              className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#242326] hover:bg-black text-white text-[11px] font-semibold transition-colors cursor-pointer"
              data-testid="stylist-shop-now"
            >
              <ShoppingBag className="w-3.5 h-3.5" />
              <span>
                {(outfit.ownedPieceCount ?? 0) > 0
                  && (outfit.ownedPieceCount ?? 0) < outfit.pieces.length
                  ? 'Shop missing pieces'
                  : (outfit.ownedPieceCount ?? 0) >= outfit.pieces.length
                    ? 'Browse alternatives'
                    : 'Shop outfit'}
              </span>
            </button>
          )}

          <ShareToFriendButton
            payload={outfitSharePayload(outfit)}
            onToast={showToast}
          />

          <button
            onClick={handleToggleSave}
            className={`w-8 h-8 rounded-lg flex items-center justify-center transition-colors cursor-pointer ${
              isSaved
                ? 'bg-[#9C6A61] text-white'
                : 'text-[#5C585E] hover:bg-[#F6F2EC]'
            }`}
            title={isSaved ? 'Saved to Wardrobe' : 'Save to Wardrobe'}
            aria-label="Save outfit"
          >
            <Heart className={`w-3.5 h-3.5 ${isSaved ? 'fill-current' : ''}`} />
          </button>
        </div>
      </div>

      {/* Floating toast */}
      {toastMessage && (
        <div className="fixed bottom-24 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-full bg-[#242326] text-white text-xs font-medium shadow-lg animate-in fade-in duration-150">
          {toastMessage}
        </div>
      )}
    </div>
  );
};
