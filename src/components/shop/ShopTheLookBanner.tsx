/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { ShopPreloadedContext } from '../pages/ShopPlaceholder';
import { Sparkles, X, ShoppingBag } from 'lucide-react';

interface ShopTheLookBannerProps {
  context: ShopPreloadedContext;
  onClear: () => void;
  /** Switch search to another gap piece, or shop an alternative for an owned piece. */
  onShopPiece?: (pieceName: string, searchQuery: string, owned: boolean) => void;
}

export const ShopTheLookBanner: React.FC<ShopTheLookBannerProps> = ({
  context,
  onClear,
  onShopPiece,
}) => {
  const structured = context.outfitPieces?.length
    ? context.outfitPieces
    : context.pieces.map((label) => {
      const owned = /in your wardrobe|already owned/i.test(label);
      const name = label.replace(/\s*·\s*.*$/, '').trim() || label;
      return { name, owned, searchQuery: owned ? name : label };
    });
  const gapCount = structured.filter((piece) => !piece.owned).length;
  const ownedCount = structured.filter((piece) => piece.owned).length;

  return (
    <div className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-[#FAF7F2] to-[#F2EAE1] border border-[#B49361]/35 p-4 sm:p-5 shadow-xs">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#B49361]/15 text-[#866a40] flex items-center justify-center shrink-0 mt-0.5">
            <ShoppingBag className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-[10px] uppercase font-bold tracking-wider text-[#91635a] flex items-center gap-1">
                <Sparkles className="w-3 h-3" />
                Shop The Look
              </span>
              <span className="text-[10px] px-2 py-0.5 rounded-full bg-white/80 border border-[#242326]/10 text-[#242326] font-medium">
                {context.category}
              </span>
            </div>
            <h3 className="font-serif text-base sm:text-lg font-semibold text-[#242326] mt-0.5">
              Shopping for: {context.outfitTitle}
            </h3>
            <p className="text-xs text-[#5C585E] mt-0.5">
              {gapCount > 0
                ? `Shopping ${gapCount} missing piece${gapCount === 1 ? '' : 's'}${ownedCount ? ` · ${ownedCount} already owned` : ''}. Owned pieces stay out of the buy list unless you tap Want another.`
                : ownedCount > 0
                  ? 'You already own every piece in this look. Tap Want another on any piece to browse alternatives.'
                  : 'Browse live retailer listings for this look.'}
            </p>
          </div>
        </div>

        <button
          onClick={onClear}
          className="p-1.5 rounded-full text-[#5C585E] hover:text-[#242326] hover:bg-white/60 transition-colors cursor-pointer"
          title="Clear look filter and show all products"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {(context.lookImageUrl || context.completeWith?.imageUrl) && (
        <div className="mt-3 flex items-center gap-3 rounded-xl bg-white/80 border border-[#242326]/8 p-2.5">
          <div className="w-14 h-16 sm:w-16 sm:h-[4.5rem] rounded-lg overflow-hidden border border-[#242326]/10 shrink-0 bg-white">
            <img
              src={context.lookImageUrl || context.completeWith!.imageUrl}
              alt={context.completeWith?.name || context.outfitTitle}
              className="w-full h-full object-cover object-center"
            />
          </div>
          <div className="min-w-0">
            <span className="text-[10px] uppercase font-bold tracking-wider text-[#9C6A61]">
              {context.lookImageUrl ? 'Generated look' : 'Fit with'}
            </span>
            <p className="text-xs font-medium text-[#242326] truncate">
              {context.completeWith?.name || context.outfitTitle}
            </p>
            <p className="text-[11px] text-[#5C585E] mt-0.5">
              Full outfit: {structured.length} piece{structured.length === 1 ? '' : 's'}
            </p>
          </div>
        </div>
      )}

      {structured.length > 0 && (
        <div className="mt-3 pt-3 border-t border-[#242326]/8 space-y-2">
          <span className="text-[11px] text-[#5C585E] font-medium">Outfit pieces</span>
          <div className="flex flex-col gap-1.5">
            {structured.map((piece, i) => {
              const search = piece.searchQuery || piece.name;
              return (
                <div
                  key={`${piece.name}-${i}`}
                  className={`flex items-center gap-2 rounded-xl border px-2.5 py-2 ${
                    piece.owned
                      ? 'bg-[#F3F7F2] border-emerald-800/15'
                      : 'bg-white border-[#242326]/10'
                  }`}
                >
                  {piece.imageUrl ? (
                    <img
                      src={piece.imageUrl}
                      alt=""
                      className="w-8 h-10 rounded-md object-cover border border-[#242326]/10 shrink-0"
                    />
                  ) : (
                    <div className="w-8 h-10 rounded-md bg-[#F6F2EC] border border-[#242326]/8 shrink-0" />
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="text-[11px] font-medium text-[#242326] truncate">{piece.name}</p>
                    <p className="text-[10px] text-[#5C585E]">
                      {piece.owned
                        ? 'Already owned'
                        : piece.retailer && piece.retailer !== 'Style suggestion'
                          ? `Shop · ${piece.retailer}`
                          : 'Shop this gap'}
                    </p>
                  </div>
                  {onShopPiece ? (
                    <button
                      type="button"
                      onClick={() => onShopPiece(piece.name, search, piece.owned)}
                      className="shrink-0 text-[10px] font-semibold px-2 py-1 rounded-lg border border-[#242326]/12 text-[#91635a] hover:bg-[#FAF7F2] cursor-pointer"
                    >
                      {piece.owned ? 'Want another' : 'Shop this'}
                    </button>
                  ) : null}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
