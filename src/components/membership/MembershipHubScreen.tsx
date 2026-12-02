/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import {
  MembershipSubpageTab,
  UserMembership,
  CreditBalance,
  AccountSettings,
  PrivacySettings,
  NotificationSettings,
  SubscriptionPlanId,
  BillingCycle,
} from '../../types/membership';
import {
  getMembership,
  updateSubscriptionPlan,
  cancelSubscription,
  resumeSubscription,
  getCreditBalance,
  purchaseTopUpPack,
  getCreditTransactions,
  getAccountSettings,
  updateAccountSettings,
  getPrivacySettings,
  updatePrivacySettings,
  getNotificationSettings,
  updateNotificationSettings,
} from '../../services/membershipService';
import { MyMembershipView } from './MyMembershipView';
import { ExplorePlansView } from './ExplorePlansView';
import { CreditsOverviewView } from './CreditsOverviewView';
import { CreditHistoryView } from './CreditHistoryView';
import { AccountSettingsView } from './AccountSettingsView';
import { PrivacyDataView } from './PrivacyDataView';
import { NotificationPreferencesView } from './NotificationPreferencesView';
import {
  ArrowLeft,
  Crown,
  Sparkles,
  History,
  User,
  Shield,
  Bell,
  Layers,
  Mail,
  BadgeCheck,
  BadgeAlert,
  Loader2,
  CalendarDays,
  Wallet,
  CheckCircle2,
  Image as ImageIcon,
  MessageSquareText,
  Users,
} from 'lucide-react';
import { accountApi, AccountApiError, type MembershipCreditEntry, type MembershipPlanDefinition } from '../../services/accountApi';
import { cataloguePlanToServerCode, serverCodeToCataloguePlan } from '../../services/membershipPlanMap';
import { DEFAULT_NOTIFICATION_SETTINGS } from '../../data/membershipData';

const FEATURE_COPY: Record<string, { title: string; detail: string; icon: 'account' | 'image' | 'text' | 'family' }> = {
  'account.basic': {
    title: 'Core account',
    detail: 'Profile, wardrobe, shop, and stylist basics',
    icon: 'account',
  },
  'ai.image': {
    title: 'AI image styling',
    detail: 'Virtual try-on and image generation credits',
    icon: 'image',
  },
  'ai.text': {
    title: 'AI text styling',
    detail: 'Personal stylist conversation and outfit advice',
    icon: 'text',
  },
  'family.managed': {
    title: 'Family styling',
    detail: 'Coordinate looks for family occasions',
    icon: 'family',
  },
  'family.dependent': {
    title: 'Family members',
    detail: 'Add dependents to shared styling plans',
    icon: 'family',
  },
};

function featurePresentation(featureKey: string): { title: string; detail: string; icon: 'account' | 'image' | 'text' | 'family' } {
  const known = FEATURE_COPY[featureKey];
  if (known) return known;
  const parts = featureKey.split(/[._]/).filter(Boolean);
  const title = parts.map((part) => part.charAt(0).toUpperCase() + part.slice(1)).join(' ');
  return { title, detail: 'Included with your current plan', icon: 'account' };
}

interface MembershipHubScreenProps {
  initialTab?: MembershipSubpageTab;
  /** When opening Privacy, scroll/highlight this consent purpose. */
  privacyFocusPurpose?: string | null;
  onBack: () => void;
  usesAccount?: boolean;
  onUnauthenticated?: () => void;
}

export const MembershipHubScreen: React.FC<MembershipHubScreenProps> = ({
  initialTab = 'membership',
  privacyFocusPurpose = null,
  onBack,
  usesAccount = false,
  onUnauthenticated,
}) => {
  const [activeTab, setActiveTab] = useState<MembershipSubpageTab>(initialTab);
  const [membership, setMembership] = useState<UserMembership>(() => getMembership());
  const [credits, setCredits] = useState<CreditBalance>(() => getCreditBalance());
  const [accountSettings, setAccountSettings] = useState<AccountSettings>(() => getAccountSettings());
  const [privacySettings, setPrivacySettings] = useState<PrivacySettings>(() => getPrivacySettings());
  const [notificationSettings, setNotificationSettings] = useState<NotificationSettings>(() => getNotificationSettings());
  const [transactions, setTransactions] = useState(() => getCreditTransactions());
  const [accountPlan, setAccountPlan] = useState<string | null>(null);
  const [accountPlanCode, setAccountPlanCode] = useState<string | null>(null);
  const [accountStatus, setAccountStatus] = useState<string | null>(null);
  const [accountFeatures, setAccountFeatures] = useState<string[]>([]);
  const [accountEmail, setAccountEmail] = useState<string | null>(null);
  const [accountDisplayName, setAccountDisplayName] = useState<string | null>(null);
  const [accountEmailVerified, setAccountEmailVerified] = useState<boolean | null>(null);
  const [entitlementSource, setEntitlementSource] = useState<string | null>(null);
  const [entitlementSince, setEntitlementSince] = useState<string | null>(null);
  const [creditUnitLabel, setCreditUnitLabel] = useState<string | null>(null);
  const [paymentsEnabled, setPaymentsEnabled] = useState(false);
  const [testCredits, setTestCredits] = useState<number | null>(null);
  const [testEntries, setTestEntries] = useState<MembershipCreditEntry[]>([]);
  const [publishedPlans, setPublishedPlans] = useState<MembershipPlanDefinition[]>([]);
  const [accountError, setAccountError] = useState<string | null>(null);
  const [previewPlanCode, setPreviewPlanCode] = useState<string | null>(null);
  const [previewNotice, setPreviewNotice] = useState<string | null>(null);

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  const applyAccountEntitlement = (
    entitlement: Awaited<ReturnType<typeof accountApi.membershipEntitlement>>,
    creditState: Awaited<ReturnType<typeof accountApi.membershipCredits>>,
    plans: Awaited<ReturnType<typeof accountApi.membershipPlans>>,
    identity?: {
      email: string;
      emailVerified: boolean;
      displayName: string | null;
      country?: string | null;
      currency?: string | null;
    },
  ) => {
    const match = plans.plans.find((plan) => plan.planCode === entitlement.current?.planCode);
    const planCode = entitlement.current?.planCode ?? 'FREE';
    const since = entitlement.current?.effectiveFrom ?? null;
    setAccountPlan(match?.displayName ?? planCode);
    setAccountPlanCode(planCode);
    setAccountStatus(entitlement.current?.status ?? 'none');
    setAccountFeatures(entitlement.current?.featureKeys ?? []);
    setEntitlementSource(entitlement.current?.source ?? null);
    setEntitlementSince(since);
    setTestCredits(creditState.balance);
    setTestEntries(creditState.entries);
    setCreditUnitLabel(creditState.label ?? null);
    setPublishedPlans(plans.plans);
    const billingLive = plans.paymentsEnabled === true || entitlement.paymentsEnabled === true;
    setPaymentsEnabled(billingLive);
    if (identity) {
      setAccountEmail(identity.email);
      setAccountEmailVerified(identity.emailVerified);
      setAccountDisplayName(identity.displayName);
      const parts = (identity.displayName || '').trim().split(/\s+/).filter(Boolean);
      setAccountSettings((prev) => ({
        ...prev,
        firstName: parts[0] || prev.firstName,
        lastName: parts.slice(1).join(' ') || '',
        email: identity.email || prev.email,
        country: identity.country || prev.country,
        currency: identity.currency || prev.currency,
      }));
    }
    setMembership({
      planId: serverCodeToCataloguePlan(planCode),
      billingCycle: 'monthly',
      status: entitlement.current?.status === 'active' ? 'active' : 'cancelled',
      renewsOn: billingLive ? 'See billing provider' : 'No paid renewal — payments not connected',
      startedOn: since ? since.slice(0, 10) : '—',
      cancelAtPeriodEnd: false,
      cardLast4: '',
      paymentMethod: 'Payments not connected',
    });
    setAccountError(null);
  };

  const reloadAccountMembership = async () => {
    const [entitlement, creditState, plans, session, profile] = await Promise.all([
      accountApi.membershipEntitlement(),
      accountApi.membershipCredits(),
      accountApi.membershipPlans(),
      accountApi.session(),
      accountApi.getProfile().catch(() => ({} as Record<string, unknown>)),
    ]);
    const displayName = typeof profile.displayName === 'string' ? profile.displayName : null;
    applyAccountEntitlement(entitlement, creditState, plans, {
      email: session.email,
      emailVerified: session.emailVerified === true,
      displayName,
      country: typeof profile.country === 'string' ? profile.country : null,
      currency: typeof profile.currency === 'string' ? profile.currency : null,
    });
  };

  useEffect(() => {
    if (!usesAccount) return;
    let cancelled = false;
    reloadAccountMembership().catch((error: unknown) => {
      if (cancelled) return;
      if (error instanceof AccountApiError && error.status === 401) {
        onUnauthenticated?.();
        setAccountError('Sign in again to load your account membership.');
        return;
      }
      setAccountError('Account membership could not be loaded. No membership has been assumed.');
    });
    void accountApi.getPreferences().then((prefs) => {
      if (cancelled) return;
      const notifications = (prefs.notifications && typeof prefs.notifications === 'object' && !Array.isArray(prefs.notifications))
        ? prefs.notifications as Partial<NotificationSettings>
        : {};
      setNotificationSettings({ ...DEFAULT_NOTIFICATION_SETTINGS, ...notifications });
      const privacy = (prefs.privacy && typeof prefs.privacy === 'object' && !Array.isArray(prefs.privacy))
        ? prefs.privacy as Partial<PrivacySettings>
        : {};
      setPrivacySettings((prev) => ({ ...prev, ...privacy }));
    }).catch(() => {
      // Keep browser defaults if preferences cannot be loaded.
    });
    return () => {
      cancelled = true;
    };
  }, [usesAccount]);

  const refreshAllState = () => {
    setMembership(getMembership());
    setCredits(getCreditBalance());
    setTransactions(getCreditTransactions());
  };

  const handleSelectPlan = (planId: SubscriptionPlanId, billingCycle: BillingCycle) => {
    if (usesAccount) {
      const planCode = cataloguePlanToServerCode(planId);
      setPreviewPlanCode(planId);
      if (planCode !== 'FREE') {
        setPreviewNotice(
          `${planCode === 'PERSONAL' ? 'Personal' : 'Family'} is a preview label only. No payment was taken and your Free entitlement is unchanged.`,
        );
        return;
      }
      setPreviewNotice('Activating FREE…');
      void accountApi.setMembershipEntitlement(planCode).then(async () => {
        await reloadAccountMembership();
        setPreviewNotice('Your account is on the Free entitlement. No payment was taken.');
      }).catch((error: unknown) => {
        setPreviewNotice(
          error instanceof AccountApiError
            ? error.message
            : 'That membership could not be activated.',
        );
      });
      return;
    }
    const updated = updateSubscriptionPlan(planId, billingCycle);
    setMembership(updated);
    refreshAllState();
  };

  const handleCancelSub = () => {
    if (usesAccount) return;
    setMembership(cancelSubscription());
  };

  const handleResumeSub = () => {
    if (usesAccount) return;
    setMembership(resumeSubscription());
  };

  const handlePurchaseTopUp = (packId: string) => {
    if (usesAccount) {
      setPreviewNotice('Credit top-ups are not available. Test credits are operator-managed and not purchased from the browser.');
      return;
    }
    const res = purchaseTopUpPack(packId);
    if (res.success) {
      setCredits(res.newBalance);
      setTransactions(getCreditTransactions());
    }
  };

  const handleSaveAccount = (newSettings: AccountSettings) => {
    setAccountSettings(updateAccountSettings(newSettings));
  };

  const handleSavePrivacy = (newSettings: PrivacySettings) => {
    setPrivacySettings(updatePrivacySettings(newSettings));
  };

  const handleSaveNotifications = (newSettings: NotificationSettings) => {
    setNotificationSettings(newSettings);
    if (!usesAccount) {
      updateNotificationSettings(newSettings);
      return;
    }
    void accountApi.getPreferences().then((current) => (
      accountApi.savePreferences({
        ...current,
        notifications: {
          ...(current.notifications && typeof current.notifications === 'object' && !Array.isArray(current.notifications)
            ? current.notifications
            : {}),
          ...newSettings,
        },
      })
    )).then(() => {
      setPreviewNotice(null);
    }).catch((error: unknown) => {
      setPreviewNotice(
        error instanceof AccountApiError
          ? error.message
          : 'Notification preferences could not be saved to your account.',
      );
    });
  };

  const handleHearMoreFromMeChange = (value: boolean) => {
    handleSaveNotifications({ ...notificationSettings, hearMoreFromMe: value });
  };

  const navTabs: { id: MembershipSubpageTab; label: string; icon: React.ReactNode }[] = [
    { id: 'membership', label: 'My Membership', icon: <Crown className="w-3.5 h-3.5" /> },
    { id: 'plans', label: 'Explore Plans', icon: <Layers className="w-3.5 h-3.5" /> },
    { id: 'credits', label: 'AI Credits', icon: <Sparkles className="w-3.5 h-3.5" /> },
    { id: 'credit-history', label: 'Credit History', icon: <History className="w-3.5 h-3.5" /> },
    { id: 'settings', label: 'Account Settings', icon: <User className="w-3.5 h-3.5" /> },
    { id: 'privacy', label: 'Privacy & Data', icon: <Shield className="w-3.5 h-3.5" /> },
    { id: 'notifications', label: 'Notifications', icon: <Bell className="w-3.5 h-3.5" /> },
  ];

  const accountCreditBalance: CreditBalance = {
    totalMonthlyAllocation: 0,
    remainingCredits: testCredits ?? 0,
    bonusCredits: 0,
    renewsOn: 'No paid renewal — test ledger only',
  };

  const accountTransactions = testEntries.map((entry, index) => ({
    id: `${entry.createdAt}-${entry.entryType}-${index}`,
    date: entry.createdAt.slice(0, 10),
    time: entry.createdAt.slice(11, 16) || '00:00',
    activityName: entry.reason || entry.entryType,
    category: 'subscription' as const,
    creditsChange: entry.delta,
    balanceAfter: testCredits ?? 0,
    details: 'Server test credit ledger entry',
  }));

  const showAccountSummary =
    usesAccount
    && (activeTab === 'membership' || activeTab === 'plans' || activeTab === 'credits' || activeTab === 'credit-history');
  const compactAccountSummary = activeTab === 'plans';

  return (
    <div className="w-full max-w-6xl mx-auto space-y-8 sm:space-y-10 animate-fadeIn pb-16">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-5">
        <div className="flex items-start gap-3.5">
          <button
            onClick={onBack}
            className="w-11 h-11 rounded-2xl bg-white border border-[#242326]/10 hover:bg-[#F6F2EC] text-[#242326] flex items-center justify-center transition-colors cursor-pointer shadow-xs shrink-0 mt-0.5"
            title="Return to My Profile"
            aria-label="Return to My Profile"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-[#9C6A61]">
                Account & Membership Hub
              </span>
              <span className="text-xs text-[#5C585E]">/</span>
              <span className="text-xs font-medium text-[#242326] capitalize">
                {navTabs.find((t) => t.id === activeTab)?.label}
              </span>
            </div>
            <h1 className="font-serif text-3xl sm:text-4xl font-semibold text-[#242326] tracking-tight">
              {activeTab === 'membership' && 'My Membership'}
              {activeTab === 'plans' && 'Explore Subscription Plans'}
              {activeTab === 'credits' && 'AI Image & Styling Credits'}
              {activeTab === 'credit-history' && 'Credit Usage Ledger'}
              {activeTab === 'settings' && 'Account & Security Settings'}
              {activeTab === 'privacy' && 'Privacy & Data Control'}
              {activeTab === 'notifications' && 'Notification Preferences'}
            </h1>
          </div>
        </div>

        <button
          onClick={() => setActiveTab('credits')}
          className="self-start sm:self-auto px-4 py-2 rounded-full bg-white border border-[#B49361]/30 hover:border-[#B49361] text-xs font-semibold text-[#242326] flex items-center gap-2 shadow-xs transition-all cursor-pointer"
        >
          <Sparkles className="w-3.5 h-3.5 text-[#B49361]" />
          <span>
            {usesAccount
              ? (testCredits === null ? 'Test credits unavailable' : `${testCredits} test credits`)
              : `${credits.remainingCredits + credits.bonusCredits} credits`}
          </span>
        </button>
      </div>

      <div className="flex items-center gap-2 overflow-x-auto overscroll-x-contain touch-pan-x pb-3 scrollbar-none border-b border-[#242326]/8 -mx-1 px-1">
        {navTabs.map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`px-3.5 sm:px-4 py-2.5 min-h-11 rounded-2xl text-xs font-medium whitespace-nowrap transition-all flex items-center gap-2 cursor-pointer shrink-0 ${
              activeTab === tab.id
                ? 'bg-[#242326] text-white shadow-xs font-semibold'
                : 'bg-white/70 hover:bg-white text-[#5C585E] hover:text-[#242326] border border-[#242326]/6 hover:border-[#242326]/12'
            }`}
          >
            {tab.icon}
            <span>{tab.label}</span>
          </button>
        ))}
      </div>

      {showAccountSummary && compactAccountSummary && accountPlan !== null && !accountError && (
        <section
          aria-label="Current membership"
          className="rounded-2xl border border-[#242326]/10 bg-white px-4 sm:px-5 py-3.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 shadow-xs"
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-[#242326] text-[#E5CDBE] flex items-center justify-center shrink-0">
              <Crown className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-[#9C6A61]">
                Current plan
              </p>
              <p className="text-sm font-semibold text-[#242326] truncate">
                {accountPlan}
                {accountStatus ? (
                  <span className="ml-2 text-[11px] font-medium text-[#5C585E] capitalize">· {accountStatus}</span>
                ) : null}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-3 text-xs text-[#5C585E]">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#FAF7F2] border border-[#242326]/8 font-semibold text-[#242326]">
              <Sparkles className="w-3 h-3 text-[#B49361]" />
              {testCredits ?? 0} credits
            </span>
            <button
              type="button"
              onClick={() => setActiveTab('membership')}
              className="font-semibold text-[#9C6A61] hover:text-[#794E46] cursor-pointer"
            >
              View details
            </button>
          </div>
        </section>
      )}

      {showAccountSummary && !compactAccountSummary && (
        <section
          aria-label="Current membership"
          className="rounded-3xl border border-[#242326]/10 bg-gradient-to-br from-white via-white to-[#FAF7F2] overflow-hidden shadow-xs"
        >
          {accountError ? (
            <div className="px-5 py-4 text-sm text-[#91635a]">{accountError}</div>
          ) : accountPlan === null ? (
            <div className="px-5 py-8 flex items-center justify-center gap-2 text-sm text-[#5C585E]">
              <Loader2 className="w-4 h-4 animate-spin text-[#9C6A61]" />
              Loading your membership…
            </div>
          ) : (
            <div className="p-5 sm:p-6 space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
                <div className="flex items-start gap-3 min-w-0">
                  <div className="w-11 h-11 rounded-2xl bg-[#242326] text-[#E5CDBE] flex items-center justify-center shrink-0">
                    <Crown className="w-5 h-5" />
                  </div>
                  <div className="min-w-0 space-y-1">
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-[#9C6A61]">
                      Your membership
                    </p>
                    <h2 className="font-serif text-xl sm:text-2xl font-semibold text-[#242326] leading-tight">
                      {accountPlan}
                      {accountPlanCode
                        && accountPlanCode.replace(/[_-]/g, ' ').toLowerCase()
                          !== accountPlan.trim().toLowerCase() ? (
                        <span className="ml-2 align-middle text-[11px] font-sans font-semibold tracking-wide text-[#5C585E] uppercase">
                          {accountPlanCode}
                        </span>
                      ) : null}
                    </h2>
                    {(accountDisplayName || accountEmail) && (
                      <div className="space-y-0.5 pt-0.5">
                        {accountDisplayName && (
                          <p className="text-sm font-medium text-[#242326] truncate">{accountDisplayName}</p>
                        )}
                        {accountEmail && (
                          <p className="text-xs text-[#5C585E] flex items-center gap-1.5 min-w-0">
                            <Mail className="w-3.5 h-3.5 shrink-0" />
                            <span className="truncate">{accountEmail}</span>
                            {accountEmailVerified === true ? (
                              <span className="inline-flex items-center gap-0.5 shrink-0 text-[10px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200/80 px-1.5 py-0.5 rounded-full">
                                <BadgeCheck className="w-3 h-3" />
                                Verified
                              </span>
                            ) : accountEmailVerified === false ? (
                              <span className="inline-flex items-center gap-0.5 shrink-0 text-[10px] font-semibold text-amber-800 bg-amber-50 border border-amber-200/80 px-1.5 py-0.5 rounded-full">
                                <BadgeAlert className="w-3 h-3" />
                                Unverified
                              </span>
                            ) : null}
                          </p>
                        )}
                      </div>
                    )}
                  </div>
                </div>
                <span
                  className={`self-start inline-flex items-center px-2.5 py-1 rounded-full text-[11px] font-semibold capitalize border ${
                    accountStatus === 'active'
                      ? 'bg-emerald-50 text-emerald-800 border-emerald-200/80'
                      : 'bg-[#FAF7F2] text-[#5C585E] border-[#242326]/10'
                  }`}
                >
                  {accountStatus || 'unknown'}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <div className="rounded-2xl bg-[#F6F2EC]/80 border border-[#242326]/8 px-3.5 py-3">
                  <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-[#866a40] mb-1">
                    <Wallet className="w-3.5 h-3.5" />
                    Credits
                  </div>
                  <p className="font-serif text-xl font-semibold text-[#242326]">
                    {testCredits ?? 0}
                  </p>
                  <p className="text-[11px] text-[#5C585E] mt-0.5">
                    {creditUnitLabel || 'Test credits on server ledger'}
                  </p>
                </div>
                <div className="rounded-2xl bg-[#F6F2EC]/80 border border-[#242326]/8 px-3.5 py-3">
                  <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-[#866a40] mb-1">
                    <CalendarDays className="w-3.5 h-3.5" />
                    Member since
                  </div>
                  <p className="text-sm font-semibold text-[#242326]">
                    {entitlementSince
                      ? new Date(entitlementSince).toLocaleDateString(undefined, {
                          year: 'numeric',
                          month: 'short',
                          day: 'numeric',
                        })
                      : '—'}
                  </p>
                  <p className="text-[11px] text-[#5C585E] mt-0.5 capitalize">
                    {entitlementSource ? `Via ${entitlementSource.replace(/_/g, ' ')}` : 'Source unavailable'}
                  </p>
                </div>
                <div className="rounded-2xl bg-[#F6F2EC]/80 border border-[#242326]/8 px-3.5 py-3">
                  <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-[#866a40] mb-1">
                    <Sparkles className="w-3.5 h-3.5" />
                    Billing
                  </div>
                  <p className="text-sm font-semibold text-[#242326]">
                    {paymentsEnabled ? 'Live billing on' : 'No card charges'}
                  </p>
                  <p className="text-[11px] text-[#5C585E] mt-0.5 leading-snug">
                    {paymentsEnabled
                      ? 'Card billing is connected in this environment.'
                      : accountPlanCode && accountPlanCode !== 'FREE'
                        ? 'Provisional paid tier — no payment taken.'
                        : 'Free plan. Paid tiers wait until billing is live.'}
                  </p>
                </div>
              </div>

              {accountFeatures.length > 0 && (
                <div className="space-y-2.5">
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-[#866a40]">
                    Included features
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {accountFeatures.map((feature) => {
                      const copy = featurePresentation(feature);
                      const Icon =
                        copy.icon === 'image'
                          ? ImageIcon
                          : copy.icon === 'text'
                            ? MessageSquareText
                            : copy.icon === 'family'
                              ? Users
                              : CheckCircle2;
                      return (
                        <div
                          key={feature}
                          className="flex items-start gap-3 rounded-2xl bg-[#F6F2EC]/70 border border-[#242326]/8 px-3.5 py-3"
                        >
                          <span className="w-9 h-9 rounded-xl bg-white border border-[#242326]/8 text-[#9C6A61] flex items-center justify-center shrink-0">
                            <Icon className="w-4 h-4" />
                          </span>
                          <div className="min-w-0">
                            <p className="text-sm font-semibold text-[#242326] leading-snug">{copy.title}</p>
                            <p className="text-[11px] text-[#5C585E] mt-0.5 leading-relaxed">{copy.detail}</p>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {publishedPlans.length > 0 && (
                <div className="space-y-2">
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-[#866a40]">
                    Available plans
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {publishedPlans.map((plan) => (
                      <span
                        key={plan.planCode}
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-[11px] border ${
                          plan.planCode === accountPlanCode
                            ? 'bg-[#242326] text-white border-[#242326]'
                            : 'bg-white text-[#242326] border-[#242326]/10'
                        }`}
                      >
                        <span className="font-semibold">{plan.displayName}</span>
                        <span className={plan.planCode === accountPlanCode ? 'text-white/70' : 'text-[#5C585E]'}>
                          R{plan.indicativeMonthlyZar ?? 0}/mo
                        </span>
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {previewPlanCode && (
                <p
                  role="status"
                  className="text-xs text-[#866a40] bg-[#FAF7F2] border border-[#B49361]/25 rounded-xl px-3 py-2"
                >
                  Previewing <span className="font-semibold">{previewPlanCode}</span>
                  {previewNotice ? ` — ${previewNotice}` : ''}
                </p>
              )}

              <div className="pt-1 border-t border-[#242326]/8 space-y-2">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-[#866a40]">
                  Recent credit activity
                </p>
                {testEntries.length > 0 ? (
                  <ul className="space-y-1.5">
                    {testEntries.slice(-5).reverse().map((entry, index) => (
                      <li
                        key={`${entry.createdAt}-${entry.entryType}-${index}`}
                        className="flex items-center justify-between gap-3 text-xs"
                      >
                        <span className="text-[#5C585E] truncate min-w-0">
                          <span className="text-[#242326]/70">{entry.createdAt.slice(0, 10)}</span>
                          {' · '}
                          {entry.reason || entry.entryType}
                        </span>
                        <span
                          className={`shrink-0 font-semibold tabular-nums ${
                            entry.delta > 0 ? 'text-emerald-700' : 'text-[#91635a]'
                          }`}
                        >
                          {entry.delta > 0 ? `+${entry.delta}` : entry.delta}
                        </span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-xs text-[#5C585E]">No credit ledger entries yet for this account.</p>
                )}
              </div>
            </div>
          )}
        </section>
      )}

      {previewNotice && usesAccount && activeTab !== 'membership' && (
        <p role="status" className="text-xs text-[#5C585E]">{previewNotice}</p>
      )}

      <div className="pt-1 sm:pt-2">
        {activeTab === 'membership' && (
          <MyMembershipView
            membership={membership}
            accountMode={usesAccount}
            accountPlanName={accountPlan ?? undefined}
            accountStatus={accountStatus ?? undefined}
            accountTestCredits={testCredits}
            publishedPlans={publishedPlans}
            previewPlanCode={previewPlanCode}
            onExplorePlans={() => setActiveTab('plans')}
            onOpenCredits={() => setActiveTab('credits')}
            onCancelSubscription={handleCancelSub}
            onResumeSubscription={handleResumeSub}
          />
        )}

        {activeTab === 'plans' && (
          <ExplorePlansView
            currentMembership={membership}
            accountMode={usesAccount}
            accountPlanName={accountPlan}
            publishedPlans={publishedPlans}
            onSelectPlan={handleSelectPlan}
          />
        )}

        {activeTab === 'credits' && (
          <CreditsOverviewView
            balance={usesAccount ? accountCreditBalance : credits}
            accountMode={usesAccount}
            onPurchaseTopUp={handlePurchaseTopUp}
            onViewHistory={() => setActiveTab('credit-history')}
          />
        )}

        {activeTab === 'credit-history' && (
          <CreditHistoryView
            transactions={usesAccount ? accountTransactions : transactions}
            onBackToCredits={() => setActiveTab('credits')}
          />
        )}

        {activeTab === 'settings' && (
          <AccountSettingsView
            settings={accountSettings}
            onSaveSettings={handleSaveAccount}
            accountMode={usesAccount}
            onUnauthenticated={onUnauthenticated}
            hearMoreFromMe={notificationSettings.hearMoreFromMe}
            onHearMoreFromMeChange={handleHearMoreFromMeChange}
          />
        )}

        {activeTab === 'privacy' && (
          <PrivacyDataView
            settings={privacySettings}
            onSaveSettings={handleSavePrivacy}
            focusPurpose={privacyFocusPurpose}
          />
        )}

        {activeTab === 'notifications' && (
          <NotificationPreferencesView
            settings={notificationSettings}
            onSaveSettings={handleSaveNotifications}
            accountMode={usesAccount}
          />
        )}
      </div>
    </div>
  );
};
