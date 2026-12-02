/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { NavigationTab } from '../../types';
import { Button } from '../common/Button';
import { Camera, ArrowRight } from 'lucide-react';

interface VirtualTryOnCardProps {
  onNavigate: (tab: NavigationTab) => void;
}

export const VirtualTryOnCard: React.FC<VirtualTryOnCardProps> = ({ onNavigate }) => {
  return (
    <section className="mb-10 sm:mb-12">
      <div className="relative overflow-hidden rounded-3xl bg-white border border-[#242326]/10 shadow-xs">
        <div className="grid grid-cols-1 sm:grid-cols-12 items-center">
          <div className="sm:col-span-7 p-6 sm:p-8 lg:p-9 flex flex-col justify-between">
            <div>
              <div className="flex items-center gap-2 mb-2">
                <span className="w-1.5 h-1.5 rounded-full bg-[#9C6A61]" />
                <span className="text-[11px] font-semibold tracking-wider uppercase text-[#91635a]">
                  Virtual Fitting Room
                </span>
              </div>

              <h3 className="font-serif text-xl sm:text-2xl lg:text-3xl font-semibold text-[#242326] leading-tight">
                Wondering how it would look on you?
              </h3>

              <p className="mt-2 text-xs sm:text-sm text-[#5C585E] leading-relaxed">
                Choose a Shop or Wardrobe garment, confirm your private photograph, and open the fitting room. Live AI generation stays off until explicitly authorised.
              </p>
            </div>

            <div className="mt-6">
              <Button
                variant="primary"
                size="md"
                onClick={() => onNavigate('try-on')}
                icon={<Camera className="w-4 h-4" />}
                className="shadow-sm hover:shadow"
              >
                <span>Open Fitting Room</span>
                <ArrowRight className="w-4 h-4 ml-1" />
              </Button>
            </div>
          </div>

          <div className="sm:col-span-5 relative h-40 sm:h-full min-h-[170px] overflow-hidden bg-linear-to-br from-[#FAF7F2] via-[#F6F2EC] to-[#E5CDBE]/60 flex items-center justify-center">
            <div className="absolute -right-10 -bottom-10 w-44 h-44 rounded-full bg-[#9C6A61]/10" aria-hidden />
            <div className="relative flex flex-col items-center gap-2 text-center px-4">
              <span className="w-14 h-14 rounded-full bg-white shadow-xs border border-[#242326]/8 flex items-center justify-center text-[#9C6A61]">
                <Camera className="w-6 h-6" />
              </span>
              <span className="text-[11px] font-semibold uppercase tracking-wider text-[#5C585E]">Your photo, your fit</span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
