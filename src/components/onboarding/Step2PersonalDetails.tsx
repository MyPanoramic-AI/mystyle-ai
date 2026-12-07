/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { onboardingStepLabel } from './onboardingSteps';
import { ClothingGenderId, PersonalDetails } from '../../types';
import { Button } from '../common/Button';
import { HeightField } from '../common/HeightField';
import { WeightField } from '../common/WeightField';
import { CLOTHING_GENDER_OPTIONS, DEFAULT_CLOTHING_GENDER } from '../../data/clothingGender';
import { parseHeightCm, parseWeightKg } from '../../utils/measurements';
import { ArrowLeft, ArrowRight } from 'lucide-react';

interface Step2PersonalDetailsProps {
  initialData: PersonalDetails;
  onContinue: (data: PersonalDetails) => void;
  onBack: () => void;
  onSkip: () => void;
  /** Optional override for profile wizard page labels. */
  stepLabel?: string;
}

const AGE_RANGES = ['18–24', '25–34', '35–44', '45–54', '55+', 'Prefer not to say'];
const COUNTRIES = ['South Africa', 'Namibia', 'Botswana', 'United Kingdom', 'Other'];
const CURRENCIES = ['ZAR (R)', 'USD ($)', 'EUR (€)', 'GBP (£)'];

export const Step2PersonalDetails: React.FC<Step2PersonalDetailsProps> = ({
  initialData,
  onContinue,
  onBack,
  onSkip,
  stepLabel,
}) => {
  const [firstName, setFirstName] = useState(initialData.firstName || '');
  const [ageRange, setAgeRange] = useState(initialData.ageRange || '25–34');
  const [clothingGender, setClothingGender] = useState<ClothingGenderId>(
    initialData.clothingGender || DEFAULT_CLOTHING_GENDER,
  );
  const [heightCm, setHeightCm] = useState<number | undefined>(parseHeightCm(initialData.heightCm));
  const [weightKg, setWeightKg] = useState<number | undefined>(parseWeightKg(initialData.weightKg));
  const [country, setCountry] = useState(initialData.country || 'South Africa');
  const [currency, setCurrency] = useState(initialData.currency || 'ZAR (R)');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onContinue({
      firstName: firstName.trim(),
      ageRange,
      clothingGender,
      heightCm,
      weightKg,
      country,
      currency,
    });
  };

  return (
    <div className="max-w-xl mx-auto py-2 sm:py-6 animate-fadeIn">
      <div className="rounded-3xl bg-white border border-[#242326]/10 shadow-sm p-6 sm:p-10">
        {/* Header */}
        <div className="mb-6">
          <span className="text-xs font-semibold tracking-wider uppercase text-[#B49361] block mb-1">
            {stepLabel ?? onboardingStepLabel(2)}
          </span>
          <h2 className="font-serif text-2xl sm:text-3xl font-semibold text-[#242326]">
            Tell me about yourself
          </h2>
          <p className="mt-1.5 text-xs sm:text-sm text-[#5C585E]">
            We'll tailor your capsule, sizes, and currency for how you dress and where you shop.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5">
          {/* First Name */}
          <div>
            <label className="block text-xs font-semibold text-[#242326] uppercase tracking-wider mb-1.5">
              Preferred First Name *
            </label>
            <div className="relative">
              <input
                type="text"
                required
                value={firstName}
                onChange={(e) => setFirstName(e.target.value)}
                placeholder="e.g. Nandi, Thabo, Sarah"
                className="w-full px-4 py-3 rounded-xl bg-[#F6F2EC]/60 border border-[#242326]/15 text-sm text-[#242326] placeholder:text-[#5C585E]/60 focus:outline-none focus:ring-2 focus:ring-[#9C6A61] focus:bg-white transition-all"
              />
            </div>
          </div>

          {/* Clothing gender */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-xs font-semibold text-[#242326] uppercase tracking-wider">
                Clothing gender
              </label>
              <span className="text-[11px] text-[#5C585E]">Shapes your capsule</span>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {CLOTHING_GENDER_OPTIONS.map((option) => (
                <button
                  type="button"
                  key={option.id}
                  onClick={() => setClothingGender(option.id)}
                  className={`py-2.5 px-3 text-left rounded-xl border transition-all cursor-pointer ${
                    clothingGender === option.id
                      ? 'bg-[#242326] text-white border-[#242326]'
                      : 'bg-[#F6F2EC]/50 text-[#5C585E] border-[#242326]/10 hover:border-[#242326]/30'
                  }`}
                >
                  <span className="block text-xs font-semibold">{option.label}</span>
                  <span className={`block text-[10px] mt-0.5 leading-snug ${clothingGender === option.id ? 'text-white/75' : 'text-[#5C585E]'}`}>
                    {option.hint}
                  </span>
                </button>
              ))}
            </div>
          </div>

          {/* Age Range (Optional) */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-xs font-semibold text-[#242326] uppercase tracking-wider">
                Age Range (Optional)
              </label>
              <span className="text-[11px] text-[#5C585E]">Helps with styling aesthetics</span>
            </div>
            <div className="grid grid-cols-3 gap-2">
              {AGE_RANGES.map((range) => (
                <button
                  type="button"
                  key={range}
                  onClick={() => setAgeRange(range)}
                  className={`py-2 px-2 text-xs font-medium rounded-xl border transition-all cursor-pointer text-center ${
                    ageRange === range
                      ? 'bg-[#242326] text-white border-[#242326]'
                      : 'bg-[#F6F2EC]/50 text-[#5C585E] border-[#242326]/10 hover:border-[#242326]/30'
                  }`}
                >
                  {range}
                </button>
              ))}
            </div>
          </div>

          {/* Height & weight (Optional) */}
          <div className="space-y-4">
            <p className="text-[11px] text-[#5C585E]">
              Optional · height helps with dress and trouser length; weight helps with overall proportion guidance.
            </p>
            <HeightField valueCm={heightCm} onChangeCm={setHeightCm} />
            <WeightField valueKg={weightKg} onChangeKg={setWeightKg} />
          </div>

          {/* Country & Currency */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
            <div>
              <label className="block text-xs font-semibold text-[#242326] uppercase tracking-wider mb-1.5">
                Country
              </label>
              <select
                value={country}
                onChange={(e) => setCountry(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#F6F2EC]/60 border border-[#242326]/15 text-xs sm:text-sm text-[#242326] focus:outline-none focus:ring-2 focus:ring-[#9C6A61] focus:bg-white transition-all cursor-pointer"
              >
                {COUNTRIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#242326] uppercase tracking-wider mb-1.5">
                Preferred Currency
              </label>
              <select
                value={currency}
                onChange={(e) => setCurrency(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#F6F2EC]/60 border border-[#242326]/15 text-xs sm:text-sm text-[#242326] focus:outline-none focus:ring-2 focus:ring-[#9C6A61] focus:bg-white transition-all cursor-pointer"
              >
                {CURRENCIES.map((cur) => (
                  <option key={cur} value={cur}>
                    {cur}
                  </option>
                ))}
              </select>
            </div>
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
                type="submit"
                variant="primary"
                size="md"
                icon={<ArrowRight className="w-4 h-4" />}
              >
                Continue
              </Button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
