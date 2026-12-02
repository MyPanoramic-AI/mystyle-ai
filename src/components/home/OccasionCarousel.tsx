/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useRef } from 'react';
import { OCCASION_SHORTCUTS } from '../../data/mockData';
import { OccasionShortcut } from '../../types';
import {
  ChevronLeft,
  ChevronRight,
  ArrowUpRight,
  Heart,
  Flower2,
  Briefcase,
  Coffee,
  Gem,
  Palmtree,
  Users,
  Wine,
  Sparkles,
  type LucideIcon,
} from 'lucide-react';

const OCCASION_ICONS: Record<string, LucideIcon> = {
  'date-night': Heart,
  'wedding-guest': Flower2,
  'work-office': Briefcase,
  'weekend-casual': Coffee,
  'special-occasion': Gem,
  'holiday-looks': Palmtree,
  'family-outing': Users,
  'dinner-friends': Wine,
};

interface OccasionCarouselProps {
  onSelectOccasion: (occasion: OccasionShortcut) => void;
}

export const OccasionCarousel: React.FC<OccasionCarouselProps> = ({ onSelectOccasion }) => {
  const scrollContainerRef = useRef<HTMLDivElement>(null);

  const scroll = (direction: 'left' | 'right') => {
    const container = scrollContainerRef.current;
    if (!container) return;
    const card = container.querySelector<HTMLElement>(':scope > *');
    if (!card) return;
    const styles = window.getComputedStyle(container);
    const gap = Number.parseFloat(styles.columnGap || styles.gap || '0') || 0;
    const step = card.getBoundingClientRect().width + gap;
    container.scrollBy({ left: direction === 'left' ? -step : step, behavior: 'smooth' });
  };

  return (
    <section className="mb-10 sm:mb-12">
      {/* Header */}
      <div className="flex items-end justify-between mb-4">
        <div>
          <span className="text-xs font-semibold tracking-wider uppercase text-[#91635a] block mb-1">
            Curated Collections
          </span>
          <h2
            data-howto-anchor="occasions"
            className="font-serif text-2xl sm:text-3xl font-semibold tracking-tight text-[#242326]"
          >
            Style for the Occasion
          </h2>
        </div>

        {/* Carousel arrows on desktop */}
        <div className="hidden sm:flex items-center gap-2">
          <button
            onClick={() => scroll('left')}
            aria-label="Scroll left"
            className="w-9 h-9 rounded-full bg-white border border-[#242326]/10 flex items-center justify-center text-[#242326] hover:bg-[#F6F2EC] hover:border-[#242326]/20 transition-all cursor-pointer shadow-2xs active:scale-95"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            onClick={() => scroll('right')}
            aria-label="Scroll right"
            className="w-9 h-9 rounded-full bg-white border border-[#242326]/10 flex items-center justify-center text-[#242326] hover:bg-[#F6F2EC] hover:border-[#242326]/20 transition-all cursor-pointer shadow-2xs active:scale-95"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* 8 Occasion Cards Horizontally Scrollable on Mobile, Responsive Wrap on Large Displays */}
      <div
        ref={scrollContainerRef}
        className="flex gap-4 overflow-x-auto no-scrollbar scroll-smooth snap-x snap-mandatory py-1 -mx-3 px-3 sm:mx-0 sm:px-0"
      >
        {OCCASION_SHORTCUTS.map((occasion) => {
          const Icon = OCCASION_ICONS[occasion.id] ?? Sparkles;
          return (
            <button
              key={occasion.id}
              onClick={() => onSelectOccasion(occasion)}
              className="group relative flex-none w-[min(210px,78vw)] sm:w-[240px] snap-start rounded-2xl overflow-hidden bg-linear-to-br from-[#FAF7F2] via-white to-[#F6F2EC] border border-[#242326]/10 text-left cursor-pointer transition-all duration-300 hover:shadow-lg hover:-translate-y-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#9C6A61] p-4 min-h-[148px] flex flex-col justify-between"
            >
              <div className="flex items-start justify-between">
                <span className="w-10 h-10 rounded-full bg-white border border-[#242326]/8 shadow-2xs flex items-center justify-center text-[#9C6A61]">
                  <Icon className="w-5 h-5" />
                </span>
                <span className="w-8 h-8 rounded-full bg-[#242326]/5 flex items-center justify-center text-[#242326] opacity-0 group-hover:opacity-100 transition-opacity">
                  <ArrowUpRight className="w-4 h-4" />
                </span>
              </div>
              <div className="mt-4">
                <span className="text-[10px] font-medium tracking-wider uppercase text-[#91635a] block mb-0.5">
                  Occasion
                </span>
                <h3 className="font-serif text-base sm:text-lg font-semibold tracking-tight leading-snug text-[#242326]">
                  {occasion.title}
                </h3>
                <p className="text-[11px] text-[#5C585E] line-clamp-1 mt-0.5">
                  {occasion.subtitle}
                </p>
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
};
