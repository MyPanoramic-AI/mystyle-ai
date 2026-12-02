/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { Button } from '../common/Button';
import { Sparkles, ArrowRight, ShieldCheck, Clock } from 'lucide-react';

interface Step1WelcomeProps {
  onNext: () => void;
  onSkip: () => void;
}

export const Step1Welcome: React.FC<Step1WelcomeProps> = ({ onNext, onSkip }) => {
  return (
    <div className="max-w-xl mx-auto py-2 sm:py-6 text-center animate-fadeIn">
      {/* Editorial Welcome Card */}
      <div className="relative rounded-3xl overflow-hidden bg-white border border-[#242326]/10 shadow-sm p-6 sm:p-10 mb-6">
        {/* Brand banner: typography and gradient only */}
        <div className="relative w-full rounded-2xl overflow-hidden mb-6 px-5 py-8 sm:py-10 bg-linear-to-br from-[#242326] via-[#3a2f33] to-[#9C6A61] text-left text-white">
          <div className="absolute -right-10 -top-10 w-40 h-40 rounded-full bg-[#B49361]/20 blur-2xl" aria-hidden />
          <Sparkles className="w-6 h-6 text-[#E5CDBE] mb-3" aria-hidden />
          <span className="text-[11px] font-medium tracking-wider uppercase text-[#E5CDBE] block">
            Meet Your Fashion Companion
          </span>
          <span className="font-serif text-lg sm:text-xl font-semibold">
            Curated for your individuality
          </span>
        </div>
        {/* Headlines */}
        <span className="text-xs font-semibold tracking-wider uppercase text-[#B49361] block mb-2">
          Personal Style Profile
        </span>
        <h1 className="font-serif text-3xl sm:text-4xl font-semibold tracking-tight text-[#242326] leading-tight">
          Let's discover your style.
        </h1>
        <p className="mt-3 text-sm sm:text-base text-[#5C585E] max-w-md mx-auto leading-relaxed">
          A few little details will help me find looks you'll love.
        </p>

        {/* Trust & Duration markers */}
        <div className="flex items-center justify-center gap-6 mt-6 pt-5 border-t border-[#242326]/8 text-xs text-[#5C585E]">
          <div className="flex items-center gap-1.5">
            <Clock className="w-3.5 h-3.5 text-[#B49361]" />
            <span>2-minute setup</span>
          </div>
          <div className="flex items-center gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5 text-[#9C6A61]" />
            <span>Private & personalized</span>
          </div>
        </div>

        {/* Main CTA */}
        <div className="mt-8">
          <Button
            variant="primary"
            size="lg"
            fullWidth
            onClick={onNext}
            icon={<ArrowRight className="w-4 h-4" />}
            className="shadow-sm hover:shadow"
          >
            Let's Get Started
          </Button>
        </div>
      </div>

      {/* Skip affordance */}
      <button
        onClick={onSkip}
        className="text-xs font-medium text-[#5C585E] hover:text-[#242326] transition-colors py-2 cursor-pointer focus-visible:outline-none"
      >
        Explore the app first, I'll complete my profile later
      </button>
    </div>
  );
};
