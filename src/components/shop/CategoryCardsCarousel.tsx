/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { ProductCategory } from '../../types/shop';
import { SHOP_CATEGORIES } from '../../data/shopData';
import {
  Sparkles,
  Shirt,
  Footprints,
  ShoppingBag,
  Gem,
  Dumbbell,
  Layers,
  type LucideIcon,
} from 'lucide-react';

const CATEGORY_ICONS: Partial<Record<ProductCategory, LucideIcon>> = {
  Dresses: Sparkles,
  'Tops & Blouses': Shirt,
  'Jeans & Trousers': Layers,
  'Jackets & Blazers': Layers,
  Shoes: Footprints,
  Bags: ShoppingBag,
  'Jewellery & Accessories': Gem,
  Activewear: Dumbbell,
};

interface CategoryCardsCarouselProps {
  selectedCategory: ProductCategory | 'All';
  onSelectCategory: (category: ProductCategory | 'All') => void;
}

export const CategoryCardsCarousel: React.FC<CategoryCardsCarouselProps> = ({
  selectedCategory,
  onSelectCategory,
}) => {
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Sparkles className="w-3.5 h-3.5 text-[#866a40]" />
          <h2 className="text-xs font-bold uppercase tracking-wider text-[#242326]">
            Curated Categories
          </h2>
        </div>
        {selectedCategory !== 'All' && (
          <button
            onClick={() => onSelectCategory('All')}
            className="text-xs font-medium text-[#91635a] hover:underline cursor-pointer"
          >
            Show All
          </button>
        )}
      </div>

      {/* Horizontal scrolling carousel on mobile, responsive grid on desktop */}
      <div className="flex min-w-0 max-w-full overflow-x-auto pb-2 -mx-3 px-3 sm:mx-0 sm:px-0 sm:grid sm:grid-cols-4 md:grid-cols-4 lg:grid-cols-8 gap-2.5 scrollbar-none">
        {/* 'All' category button */}
        <button
          onClick={() => onSelectCategory('All')}
          className={`flex-shrink-0 w-28 sm:w-auto p-3 rounded-2xl text-left transition-all border cursor-pointer flex flex-col justify-between ${
            selectedCategory === 'All'
              ? 'bg-[#242326] text-white border-[#242326] shadow-sm'
              : 'bg-white text-[#242326] border-[#242326]/10 hover:border-[#9C6A61]/40'
          }`}
        >
          <div className="text-[10px] uppercase font-bold tracking-wider opacity-70">
            Everything
          </div>
          <div className="font-serif text-sm font-semibold mt-2">
            All Styles
          </div>
          <div className="text-[10px] opacity-75 mt-0.5">
            Live SA retailers
          </div>
        </button>

        {SHOP_CATEGORIES.map((cat) => {
          const isSelected = selectedCategory === cat.name;
          const Icon = CATEGORY_ICONS[cat.name] ?? Shirt;
          return (
            <button
              key={cat.name}
              onClick={() => onSelectCategory(isSelected ? 'All' : cat.name)}
              className={`group flex-shrink-0 w-32 sm:w-auto p-3 rounded-2xl text-left transition-all border cursor-pointer flex flex-col justify-between ${
                isSelected
                  ? 'bg-[#242326] text-white border-[#242326] shadow-sm'
                  : 'bg-white text-[#242326] border-[#242326]/10 hover:border-[#9C6A61]/40'
              }`}
            >
              <Icon className={`w-4 h-4 ${isSelected ? 'text-[#E5CDBE]' : 'text-[#9C6A61]'}`} />
              <div className="font-serif text-xs font-semibold leading-tight line-clamp-1 mt-2">
                {cat.name}
              </div>
              <div className="text-[9px] opacity-75 line-clamp-1 mt-0.5">
                {cat.subtitle}
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
};
