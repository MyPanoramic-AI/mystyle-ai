/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { onboardingStepLabel } from './onboardingSteps';
import { STYLE_CATEGORIES } from '../../data/mockData';
import { Button } from '../common/Button';
import { ArrowLeft, ArrowRight, Check } from 'lucide-react';

interface Step4PersonalStyleProps {
  initialStyles: string[];
  onContinue: (styles: string[]) => void;
  onBack: () => void;
  onSkip: () => void;
  /** Optional override for profile wizard page labels. */
  stepLabel?: string;
}

export const Step4PersonalStyle: React.FC<Step4PersonalStyleProps> = ({
  initialStyles,
  onContinue,
  onBack,
  onSkip,
  stepLabel,
}) => {
  const [selectedStyles, setSelectedStyles] = useState<string[]>(initialStyles || []);

  const toggleStyle = (title: string) => {
    setSelectedStyles((prev) =>
      prev.includes(title) ? prev.filter((s) => s !== title) : [...prev, title]
    );
  };

  const handleNext = () => {
    onContinue(selectedStyles);
  };

  return (
    <div className="max-w-2xl mx-auto py-2 sm:py-6 animate-fadeIn">
      <div className="rounded-3xl bg-white border border-[#242326]/10 shadow-sm p-6 sm:p-10">
        {/* Header */}
        <div className="mb-6">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold tracking-wider uppercase text-[#B49361] block mb-1">
              {stepLabel ?? onboardingStepLabel(4)}
            </span>
            <span className="text-xs text-[#5C585E]">
              {selectedStyles.length} selected
            </span>
          </div>
          <h2 className="font-serif text-2xl sm:text-3xl font-semibold text-[#242326]">
            Discover Your Personal Style
          </h2>
          <p className="mt-1.5 text-xs sm:text-sm text-[#5C585E]">
            Select the aesthetics that resonate with you most. You can pick multiple styles or skip.
          </p>
        </div>

        {/* Style tags: text only, no photography */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-8">
          {STYLE_CATEGORIES.map((cat) => {
            const isSelected = selectedStyles.includes(cat.title);

            return (
              <button
                type="button"
                key={cat.id}
                onClick={() => toggleStyle(cat.title)}
                aria-pressed={isSelected}
                className={`group relative rounded-2xl border text-left cursor-pointer transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#9C6A61] p-4 ${
                  isSelected
                    ? 'border-[#9C6A61] ring-2 ring-[#9C6A61]/30 bg-[#FAF7F2] shadow-sm'
                    : 'border-[#242326]/10 bg-white hover:border-[#242326]/30'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h3 className="font-serif text-sm sm:text-base font-semibold leading-tight text-[#242326]">
                      {cat.title}
                    </h3>
                    <p className="mt-1 text-[11px] sm:text-xs text-[#5C585E] leading-snug">
                      {cat.description}
                    </p>
                  </div>
                  <span
                    className={`shrink-0 w-6 h-6 rounded-full flex items-center justify-center border transition-colors ${
                      isSelected
                        ? 'bg-[#9C6A61] border-[#9C6A61] text-white'
                        : 'border-[#242326]/15 text-transparent'
                    }`}
                    aria-hidden
                  >
                    <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                  </span>
                </div>
              </button>
            );
          })}
        </div>
        {/* Action Controls */}
        <div className="pt-6 border-t border-[#242326]/8 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-medium text-[#5C585E] hover:text-[#242326] transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back</span>
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onSkip}
              className="px-3.5 py-2 text-xs font-medium text-[#5C585E] hover:text-[#242326] transition-colors cursor-pointer"
            >
              Skip
            </button>
            <Button
              type="button"
              variant="primary"
              size="md"
              onClick={handleNext}
              icon={<ArrowRight className="w-4 h-4" />}
            >
              Continue
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
};
