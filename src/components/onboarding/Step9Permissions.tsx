/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useState } from 'react';
import { onboardingStepLabel } from './onboardingSteps';
import { Button } from '../common/Button';
import { accountApi, type ConsentStateResponse } from '../../services/accountApi';
import { ArrowLeft, ArrowRight, ShieldCheck } from 'lucide-react';

export const PERMISSION_ITEMS = [
  {
    purpose: 'private_photo_storage',
    label: 'Private photograph storage',
    detail: 'Store your adult styling photographs privately on this account. Required to keep portrait and full-body slots for try-on and silhouette tools.',
    recommended: true,
  },
  {
    purpose: 'external_photo_ai',
    label: 'External AI photograph consent',
    detail: 'Allow try-on and the stylist to send photographs you choose to an external AI provider for analysis or virtual fitting. Separate from private storage.',
    recommended: true,
  },
  {
    purpose: 'ai_personalisation',
    label: 'AI personalisation',
    detail: 'Let the stylist and shop use your saved style preferences, sizes, and palette when building recommendations.',
    recommended: true,
  },
  {
    purpose: 'marketing',
    label: 'Marketing communications',
    detail: 'Optional product news and offers. Separate from styling. Defaults off.',
    recommended: false,
  },
  {
    purpose: 'browser_profile_import',
    label: 'Import previous browser profile data',
    detail: 'Optional. Allows importing style data saved earlier in this browser into your signed-in account. Does not import family or child profiles.',
    recommended: false,
  },
] as const;

export type PermissionDraft = Record<(typeof PERMISSION_ITEMS)[number]['purpose'], boolean>;

export function emptyPermissionDraft(overrides?: Partial<PermissionDraft>): PermissionDraft {
  return {
    private_photo_storage: false,
    external_photo_ai: false,
    ai_personalisation: true,
    marketing: false,
    browser_profile_import: false,
    ...overrides,
  };
}

interface Step9PermissionsProps {
  usesAccount?: boolean;
  initialDraft?: Partial<PermissionDraft>;
  onContinue: (draft: PermissionDraft) => void | Promise<void>;
  onBack: () => void;
  onSkip: () => void;
  /** When true, Continue label becomes Save & finish (profile wizard). */
  finishLabel?: string;
  stepLabel?: string;
}

export const Step9Permissions: React.FC<Step9PermissionsProps> = ({
  usesAccount = false,
  initialDraft,
  onContinue,
  onBack,
  onSkip,
  finishLabel,
  stepLabel,
}) => {
  const [draft, setDraft] = useState<PermissionDraft>(() => emptyPermissionDraft(initialDraft));
  const [loading, setLoading] = useState(usesAccount);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!usesAccount) {
      setLoading(false);
      return;
    }
    let cancelled = false;
    void accountApi.privacyConsent()
      .then((state: ConsentStateResponse) => {
        if (cancelled) return;
        const next = emptyPermissionDraft(initialDraft);
        for (const item of state.current) {
          if (item.purpose in next) {
            next[item.purpose as keyof PermissionDraft] = item.granted;
          }
        }
        setDraft(next);
      })
      .catch(() => {
        if (!cancelled) setError('Could not load your current consent settings. You can still choose permissions below.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [usesAccount, initialDraft]);

  const toggle = (purpose: keyof PermissionDraft) => {
    setDraft((prev) => ({ ...prev, [purpose]: !prev[purpose] }));
  };

  const handleContinue = async () => {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      await onContinue(draft);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Permissions could not be saved.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="max-w-xl mx-auto py-2 sm:py-4 animate-fadeIn space-y-5">
      <div className="text-center space-y-2">
        <div className="w-12 h-12 rounded-2xl bg-[#E5CDBE]/50 text-[#9C6A61] flex items-center justify-center mx-auto">
          <ShieldCheck className="w-6 h-6" />
        </div>
        <p className="text-[11px] font-semibold tracking-wider uppercase text-[#B49361]">
          {stepLabel ?? onboardingStepLabel(9)}
        </p>
        <h1 className="font-serif text-2xl sm:text-3xl font-semibold text-[#242326]">
          Permissions & privacy
        </h1>
        <p className="text-xs sm:text-sm text-[#5C585E] leading-relaxed max-w-md mx-auto">
          Choose what IStyleU may store and use for your styling. You can change these later under Privacy & Data.
          Recommended toggles are marked — they unlock try-on, photo slots, and personalised recommendations.
        </p>
      </div>

      <div className="rounded-3xl bg-white border border-[#242326]/10 shadow-xs divide-y divide-[#242326]/8 overflow-hidden">
        {loading ? (
          <p className="p-5 text-xs text-[#5C585E]">Loading your consent settings…</p>
        ) : (
          PERMISSION_ITEMS.map((item) => (
            <div key={item.purpose} className="p-4 sm:p-5 flex items-start justify-between gap-4">
              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-sm font-semibold text-[#242326]">{item.label}</span>
                  {item.recommended ? (
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-[#9C6A61] bg-[#FAF7F2] px-2 py-0.5 rounded-full">
                      Recommended
                    </span>
                  ) : (
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-[#5C585E] bg-[#F6F2EC] px-2 py-0.5 rounded-full">
                      Optional
                    </span>
                  )}
                </div>
                <p className="text-[11px] sm:text-xs text-[#5C585E] leading-relaxed">{item.detail}</p>
              </div>
              <label className="relative inline-flex items-center cursor-pointer shrink-0 mt-0.5">
                <input
                  type="checkbox"
                  checked={draft[item.purpose]}
                  onChange={() => toggle(item.purpose)}
                  aria-label={item.label}
                  className="sr-only peer"
                />
                <div className="w-11 h-6 bg-gray-200 peer-focus:outline-hidden rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-[#9C6A61]" />
              </label>
            </div>
          ))
        )}
      </div>

      <p className="text-[11px] text-[#5C585E] leading-relaxed px-1">
        Family profiles stay private to your account and are never sent to shopping or AI services.
        Notification preferences (email, push, WhatsApp) can be managed later under Account → Notifications.
      </p>

      {error ? <p className="text-xs text-[#9C6A61]" role="alert">{error}</p> : null}

      <div className="flex flex-col sm:flex-row gap-2 sm:gap-3 pt-1">
        <Button type="button" variant="secondary" onClick={onBack} className="sm:flex-none" icon={<ArrowLeft className="w-4 h-4" />}>
          Back
        </Button>
        <Button type="button" variant="ghost" onClick={onSkip} className="sm:flex-none">
          Skip for now
        </Button>
        <Button
          type="button"
          variant="primary"
          fullWidth
          disabled={busy || loading}
          onClick={() => void handleContinue()}
          icon={<ArrowRight className="w-4 h-4" />}
        >
          {busy ? 'Saving…' : (finishLabel || 'Continue')}
        </Button>
      </div>
    </div>
  );
};

export async function persistPermissionDraft(
  draft: PermissionDraft,
  usesAccount: boolean,
): Promise<void> {
  if (!usesAccount) return;
  for (const item of PERMISSION_ITEMS) {
    await accountApi.setPrivacyConsent({
      purpose: item.purpose,
      granted: draft[item.purpose],
      captureMethod: 'settings_toggle',
    });
  }
}
