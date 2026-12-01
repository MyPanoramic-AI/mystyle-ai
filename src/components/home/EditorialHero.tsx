/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { Button } from '../common/Button';
import { Sparkles, ArrowRight, Compass } from 'lucide-react';

interface EditorialHeroProps {
  userStyles?: string[];
  onAskStylist: (initialPrompt?: string) => void;
  onDiscoverStyles?: () => void;
}

const STYLE_PROMPTS: Record<string, string[]> = {
  'Classic & Elegant': [
    'Classic trench with tailored trousers',
    'Silk shirt and pleated midi skirt',
    'Timeless dinner jacket ensemble',
  ],
  'Casual & Comfortable': [
    'Weekend brunch knit and raw denim',
    'Effortless market stroll layers',
    'Cozy travel lounge coordinate',
  ],
  'Trendy & Bold': [
    'Metallic statement jacket with wide trousers',
    'High-contrast streetwear ensemble',
    'Sculptural evening cocktail silhouette',
  ],
  'Smart & Professional': [
    'Boardroom camel suit with silk blouse',
    'Sharp blazer and fluid trousers',
    'Client-meeting polished separates',
  ],
  'Modern & Minimal': [
    'Sculptural cream wrap and palazzo trousers',
    'Monochrome gallery preview look',
    'Clean asymmetric day-to-evening set',
  ],
  'Romantic & Feminine': [
    'Soft floral midi for a garden wedding',
    'Bias slip dress with light layers',
    'Dinner look with delicate jewellery',
  ],
  'Sporty & Active': [
    'Elevated athleisure for travel days',
    'Studio-to-street performance layers',
    'Neutral runners with cashmere wrap',
  ],
};

function promptsFor(styles?: string[]): string[] {
  for (const style of styles ?? []) {
    if (STYLE_PROMPTS[style]) return STYLE_PROMPTS[style];
  }
  return [
    'Style an outfit from my wardrobe',
    'What should I wear this weekend?',
    'Help me finish a look with shoes and a bag',
  ];
}

export const EditorialHero: React.FC<EditorialHeroProps> = ({
  userStyles,
  onAskStylist,
  onDiscoverStyles,
}) => {
  const quickPrompts = promptsFor(userStyles);
  const styleLabel = userStyles?.filter(Boolean)[0] || 'your style';

  return (
    <section className="mb-8 sm:mb-10">
      <div className="relative overflow-hidden rounded-3xl border border-[#242326]/10 bg-gradient-to-br from-[#FAF7F2] via-white to-[#F0E6DC] shadow-sm">
        <div className="p-5 sm:p-7 lg:p-9 flex flex-col justify-between min-h-[220px]">
          <div>
            <div className="flex items-center gap-2 mb-2 sm:mb-2.5">
              <span className="w-1.5 h-1.5 rounded-full bg-[#B49361]" />
              <span className="text-[11px] sm:text-xs font-semibold tracking-wider uppercase text-[#866a40]">
                Personal styling
              </span>
            </div>

            <h2 className="font-serif text-2xl sm:text-3xl lg:text-4xl font-semibold tracking-tight text-[#242326] leading-tight">
              Style real pieces you own or can buy
            </h2>

            <p className="mt-2 text-xs sm:text-sm text-[#5C585E] leading-relaxed max-w-2xl">
              Ask the stylist using your wardrobe and live South African storefront search.
              No sample model outfits — only your clothes and verified retailer listings.
            </p>

            <div className="mt-4 sm:mt-5 flex flex-col sm:flex-row gap-2.5">
              <Button
                variant="primary"
                size="md"
                onClick={() => onAskStylist(quickPrompts[0])}
                icon={<Sparkles className="w-4 h-4" />}
                className="flex-1 justify-between px-5 sm:px-6 shadow-sm hover:shadow"
              >
                <span className="font-medium">Style My Look</span>
                <ArrowRight className="w-4 h-4 ml-1.5" />
              </Button>
              {onDiscoverStyles && (
                <Button
                  variant="secondary"
                  size="md"
                  onClick={onDiscoverStyles}
                  icon={<Compass className="w-4 h-4 text-[#91635a]" />}
                  className="justify-center px-4"
                >
                  <span>Open Discover</span>
                </Button>
              )}
            </div>

            <div className="mt-4 sm:mt-5 pt-3.5 sm:pt-4 border-t border-[#242326]/8">
              <p className="text-[11px] sm:text-xs font-medium text-[#242326]/70 mb-2">
                Ideas for {styleLabel}:
              </p>
              <div className="flex flex-wrap gap-1.5 sm:gap-2">
                {quickPrompts.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    onClick={() => onAskStylist(prompt)}
                    className="text-[11px] sm:text-xs px-2.5 py-1.5 rounded-lg bg-white/80 hover:bg-[#E5CDBE]/50 text-[#242326] transition-colors cursor-pointer border border-[#242326]/8 active:scale-95 text-left"
                  >
                    “{prompt}”
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
