/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import {
  SubscriptionPlanId,
  BillingCycle,
  UserMembership,
} from '../../types/membership';
import { SUBSCRIPTION_PLANS } from '../../data/membershipData';
import { cataloguePlanToServerCode, serverCodeToCataloguePlan } from '../../services/membershipPlanMap';
import {
  Check,
  Crown,
  Sparkles,
  Zap,
  ShieldCheck,
  CheckCircle2,
  ArrowRight,
  Info,
  X,
  Gem,
  Compass,
} from 'lucide-react';

interface ExplorePlansViewProps {
  currentMembership: UserMembership;
  accountMode?: boolean;
  accountPlanName?: string | null;
  publishedPlans?: { planCode: string; displayName: string; indicativeMonthlyZar: number | null }[];
  onSelectPlan: (planId: SubscriptionPlanId, billingCycle: BillingCycle) => void;
}

function PlanIcon({ planId }: { planId: SubscriptionPlanId }) {
  if (planId === 'atelier') return <Gem className="w-5 h-5" />;
  if (planId === 'signature') return <Crown className="w-5 h-5" />;
  return <Compass className="w-5 h-5" />;
}

export const ExplorePlansView: React.FC<ExplorePlansViewProps> = ({
  currentMembership,
  accountMode = false,
  accountPlanName,
  publishedPlans = [],
  onSelectPlan,
}) => {
  const [billingCycle, setBillingCycle] = useState<BillingCycle>(currentMembership.billingCycle);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const accountCataloguePlan = accountMode
    ? serverCodeToCataloguePlan(
      publishedPlans.find((plan) => plan.displayName === accountPlanName)?.planCode
        ?? accountPlanName
        ?? 'FREE',
    )
    : currentMembership.planId;

  const handleChoose = (planId: SubscriptionPlanId) => {
    onSelectPlan(planId, billingCycle);
    const plan = SUBSCRIPTION_PLANS.find((p) => p.id === planId);
    const serverCode = cataloguePlanToServerCode(planId);
    setSuccessMessage(
      accountMode
        ? `Activating ${plan?.name ?? planId} (${serverCode}) on your account. Provisional entitlement only — no card charge.`
        : `For display only: ${plan?.name} is shown in this browser. No payment was taken.`,
    );
    setTimeout(() => {
      setSuccessMessage(null);
    }, 4000);
  };

  return (
    <div className="space-y-8 sm:space-y-10">
      <div className="text-center max-w-3xl mx-auto space-y-3">
        <div className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#E5CDBE]/40 text-[#9C6A61] text-xs font-semibold uppercase tracking-wider">
          <Crown className="w-3.5 h-3.5" />
          <span>{accountMode ? 'Provisional plans · not billed' : 'Transparent Membership Tiers'}</span>
        </div>
        <h2 className="font-serif text-3xl sm:text-4xl font-semibold text-[#242326] tracking-tight">
          {accountMode ? 'Choose Your Account Plan' : 'Invest in Effortless Personal Elegance'}
        </h2>
        <p className="text-sm text-[#5C585E] leading-relaxed max-w-2xl mx-auto">
          {accountMode
            ? `You’re on ${accountPlanName ?? '…'}. Pick a package to preview that entitlement on your account — live card billing is not connected.`
            : 'Compare wardrobe limits, AI credits, Fitting Room quality, and family tools. Every figure below is in South African Rand.'}
        </p>

        <div className="pt-4 flex items-center justify-center">
          <div className="inline-flex items-center p-1.5 rounded-2xl bg-[#F6F2EC] border border-[#242326]/8 shadow-inner">
            <button
              type="button"
              onClick={() => setBillingCycle('monthly')}
              className={`px-5 py-2 rounded-xl text-xs font-medium transition-all cursor-pointer ${
                billingCycle === 'monthly'
                  ? 'bg-white text-[#242326] shadow-xs font-semibold'
                  : 'text-[#5C585E] hover:text-[#242326]'
              }`}
            >
              Monthly
            </button>
            <button
              type="button"
              onClick={() => setBillingCycle('yearly')}
              className={`px-5 py-2 rounded-xl text-xs font-medium transition-all flex items-center gap-1.5 cursor-pointer ${
                billingCycle === 'yearly'
                  ? 'bg-[#242326] text-white shadow-xs font-semibold'
                  : 'text-[#5C585E] hover:text-[#242326]'
              }`}
            >
              <span>Yearly</span>
              <span
                className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full ${
                  billingCycle === 'yearly' ? 'bg-[#B49361] text-[#242326]' : 'bg-[#E5CDBE]/60 text-[#866a40]'
                }`}
              >
                Save ~2 months
              </span>
            </button>
          </div>
        </div>
      </div>

      {successMessage && (
        <div className="rounded-2xl bg-emerald-50 border border-emerald-300 p-4 text-xs font-medium text-emerald-800 flex items-center gap-2.5 animate-fadeIn max-w-xl mx-auto shadow-xs">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>{successMessage}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 xl:gap-7 items-stretch">
        {SUBSCRIPTION_PLANS.map((plan) => {
          const isCurrent = accountMode
            ? accountCataloguePlan === plan.id
            : currentMembership.planId === plan.id && currentMembership.billingCycle === billingCycle;
          const isCurrentTierDifferentCycle = currentMembership.planId === plan.id;
          const isFree = plan.id === 'free';
          const annualTotal = plan.yearlyPriceZar;
          const monthlyEquivalent = Math.round(plan.yearlyPriceZar / 12);
          const yearlySavings = plan.monthlyPriceZar * 12 - plan.yearlyPriceZar;
          const headlinePrice =
            billingCycle === 'yearly' ? annualTotal : plan.monthlyPriceZar;
          const headlineUnit = billingCycle === 'yearly' ? '/ year' : '/ month';
          const included = plan.features.filter((feature) => feature.included);
          const excluded = plan.features.filter((feature) => !feature.included);
          const highlights = included.filter((feature) => feature.highlight);

          return (
            <article
              key={plan.id}
              className={`relative flex flex-col rounded-3xl overflow-hidden transition-all ${
                plan.isPopular
                  ? 'bg-white border-2 border-[#9C6A61] shadow-md ring-4 ring-[#9C6A61]/10'
                  : 'bg-white border border-[#242326]/10 shadow-xs hover:border-[#242326]/20 hover:shadow-sm'
              }`}
            >
              <div
                className="h-1.5 w-full"
                style={{ backgroundColor: plan.accentColor }}
                aria-hidden="true"
              />

              {plan.badge && (
                <div className="absolute top-4 right-4 z-10">
                  <span
                    className="px-2.5 py-1 rounded-full text-[10px] font-bold text-white shadow-xs uppercase tracking-wider"
                    style={{ backgroundColor: plan.accentColor }}
                  >
                    {plan.badge}
                  </span>
                </div>
              )}

              <div className="flex flex-col flex-1 p-6 sm:p-7">
                <div className="mb-6 space-y-3.5">
                  <div
                    className="w-11 h-11 rounded-2xl flex items-center justify-center border"
                    style={{
                      backgroundColor: `${plan.accentColor}18`,
                      color: plan.accentColor,
                      borderColor: `${plan.accentColor}33`,
                    }}
                  >
                    <PlanIcon planId={plan.id} />
                  </div>

                  <div className="pr-16">
                    <h3 className="font-serif text-2xl font-semibold text-[#242326] leading-tight">
                      {plan.name}
                    </h3>
                    <p className="text-xs text-[#5C585E] leading-relaxed mt-1.5">
                      {plan.tagline}
                    </p>
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#FAF7F2] border border-[#242326]/8 text-[11px] font-semibold text-[#866a40]">
                      <Sparkles className="w-3 h-3" />
                      {plan.monthlyCredits} AI credits / month
                    </span>
                    {accountMode && (
                      <span className="inline-flex items-center px-2.5 py-1 rounded-full bg-[#F6F2EC] border border-[#242326]/8 text-[11px] font-medium text-[#5C585E]">
                        {cataloguePlanToServerCode(plan.id) === 'FREE'
                          ? 'Free entitlement'
                          : cataloguePlanToServerCode(plan.id) === 'PERSONAL'
                            ? 'Personal entitlement'
                            : 'Family entitlement'}
                      </span>
                    )}
                  </div>
                </div>

                <div className="rounded-2xl bg-[#F6F2EC]/70 border border-[#242326]/8 px-4 py-5 mb-6">
                  <div className="flex items-baseline gap-1.5">
                    <span className="font-serif text-3xl sm:text-4xl font-bold text-[#242326] tracking-tight">
                      {isFree ? 'Free' : `R${headlinePrice.toLocaleString('en-ZA')}`}
                    </span>
                    {!isFree && (
                      <span className="text-xs font-semibold text-[#5C585E]">{headlineUnit}</span>
                    )}
                  </div>
                  {!isFree && billingCycle === 'yearly' && (
                    <p className="text-[11px] text-[#5C585E] mt-1.5 leading-relaxed">
                      Billed once a year · about{' '}
                      <span className="font-semibold text-[#242326]">R{monthlyEquivalent}/month</span>
                      {yearlySavings > 0 && (
                        <>
                          {' '}
                          · save{' '}
                          <span className="font-semibold text-[#866a40]">
                            R{yearlySavings.toLocaleString('en-ZA')}
                          </span>
                        </>
                      )}
                    </p>
                  )}
                  {!isFree && billingCycle === 'monthly' && (
                    <p className="text-[11px] text-[#5C585E] mt-1.5">
                      Billed monthly · cancel anytime
                      {plan.yearlyPriceZar > 0 && (
                        <>
                          {' '}
                          · or{' '}
                          <span className="font-semibold text-[#242326]">
                            R{plan.yearlyPriceZar.toLocaleString('en-ZA')}/year
                          </span>
                        </>
                      )}
                    </p>
                  )}
                  {isFree && (
                    <p className="text-[11px] text-[#5C585E] mt-1.5">
                      Forever free · no card required
                    </p>
                  )}
                </div>

                {highlights.length > 0 && (
                  <div className="mb-4 space-y-2">
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-[#9C6A61]">
                      Signature highlights
                    </p>
                    <div className="space-y-2">
                      {highlights.map((feature) => (
                        <div
                          key={feature.text}
                          className="rounded-xl border border-[#B49361]/30 bg-[#FAF7F2] px-3 py-2.5 flex items-start gap-2.5"
                        >
                          <Zap className="w-3.5 h-3.5 text-[#B49361] shrink-0 mt-0.5" />
                          <p className="text-xs font-medium text-[#242326] leading-snug">{feature.text}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <div className="space-y-4 mb-6 flex-1">
                  <div className="space-y-2">
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-[#866a40]">
                      What you get · {included.length} included
                    </p>
                    <ul className="space-y-2">
                      {included.map((feature) => (
                        <li key={feature.text} className="flex items-start gap-2.5 text-xs leading-snug text-[#242326]">
                          <span
                            className="w-4 h-4 rounded-full flex items-center justify-center shrink-0 mt-0.5"
                            style={{ backgroundColor: `${plan.accentColor}22`, color: plan.accentColor }}
                          >
                            <Check className="w-3 h-3 stroke-[2.5]" />
                          </span>
                          <span className={feature.highlight ? 'font-semibold' : ''}>{feature.text}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  {excluded.length > 0 && (
                    <div className="space-y-2 pt-1 border-t border-[#242326]/8">
                      <p className="text-[10px] font-semibold uppercase tracking-wider text-[#5C585E]">
                        Not on this plan
                      </p>
                      <ul className="space-y-1.5">
                        {excluded.map((feature) => (
                          <li
                            key={feature.text}
                            className="flex items-start gap-2.5 text-xs leading-snug text-[#5C585E]/70"
                          >
                            <span className="w-4 h-4 rounded-full border border-dashed border-[#5C585E]/35 flex items-center justify-center shrink-0 mt-0.5">
                              <X className="w-2.5 h-2.5" />
                            </span>
                            <span>{feature.text}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>

                <div className="pt-1 mt-auto">
                  {isCurrent ? (
                    <div className="w-full py-3 px-4 rounded-xl bg-[#F6F2EC] text-[#242326] text-xs font-semibold text-center border border-[#242326]/10 flex items-center justify-center gap-1.5">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                      <span>Your current plan</span>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => handleChoose(plan.id)}
                      className={`w-full py-3 px-4 rounded-xl text-xs font-semibold transition-all flex items-center justify-center gap-2 cursor-pointer shadow-xs ${
                        plan.isPopular
                          ? 'bg-[#9C6A61] hover:bg-[#85564e] text-white'
                          : plan.id === 'atelier'
                            ? 'bg-[#242326] hover:bg-[#38363a] text-white'
                            : 'bg-[#F6F2EC] hover:bg-[#E5CDBE]/50 text-[#242326] border border-[#242326]/15'
                      }`}
                    >
                      <span>
                        {isCurrentTierDifferentCycle
                          ? `Switch to ${billingCycle === 'monthly' ? 'monthly' : 'yearly'} billing`
                          : plan.id === 'free'
                            ? 'Move to Discovery'
                            : `Choose ${plan.name}`}
                      </span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            </article>
          );
        })}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-5 pt-4 text-xs text-[#5C585E]">
        <div className="p-5 rounded-2xl bg-[#F6F2EC] border border-[#242326]/6 space-y-1.5">
          <span className="font-semibold text-[#242326] flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4 text-[#B49361]" />
            Cancel anytime
          </span>
          <p className="leading-relaxed">Preview controls only for now. Nothing is billed, and you can change the plan again anytime.</p>
        </div>

        <div className="p-5 rounded-2xl bg-[#F6F2EC] border border-[#242326]/6 space-y-1.5">
          <span className="font-semibold text-[#242326] flex items-center gap-1.5">
            <Zap className="w-4 h-4 text-[#9C6A61]" />
            Credits explained
          </span>
          <p className="leading-relaxed">Monthly credits power try-ons and image styling. Paid ledger behaviour stays provisional until billing is live.</p>
        </div>

        <div className="p-5 rounded-2xl bg-[#F6F2EC] border border-[#242326]/6 space-y-1.5">
          <span className="font-semibold text-[#242326] flex items-center gap-1.5">
            <Info className="w-4 h-4 text-[#242326]" />
            Prices in rand
          </span>
          <p className="leading-relaxed">All amounts are indicative ZAR figures for preview — not a VAT invoice and not a live charge.</p>
        </div>
      </div>
    </div>
  );
};
