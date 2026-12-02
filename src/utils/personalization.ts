/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 
 * Personalization Engine for IStyleU
 * Maps saved user style profile preferences to deterministic, curated editorial content.
 */

import { UserProfile, ShoppingPreferences, BudgetTier } from '../types';

/**
 * Returns a time-of-day greeting (morning, afternoon, evening) with customer name.
 */
export function getTimeGreeting(firstName?: string): { greeting: string; hasName: boolean } {
  const hour = new Date().getHours();
  let timeStr = 'Good morning';

  if (hour >= 12 && hour < 17) {
    timeStr = 'Good afternoon';
  } else if (hour >= 17 || hour < 4) {
    timeStr = 'Good evening';
  }

  const cleanName = firstName?.trim();
  if (cleanName) {
    return { greeting: `${timeStr}, ${cleanName}.`, hasName: true };
  }
  return { greeting: `${timeStr}.`, hasName: false };
}

/**
 * Returns customized shopping messaging based on customer's budget and priorities.
 */
export function getShoppingHeadline(shopping?: ShoppingPreferences): {
  headline: string;
  badge: string;
  budgetText: string;
} {
  const budgetMap: Record<BudgetTier, string> = {
    'under-300': 'Under R300 per item',
    '300-600': 'R300 – R600 per item',
    '600-1000': 'R600 – R1,000 per item',
    '1000-2000': 'R1,000 – R2,000 per item',
    '2000-plus': 'R2,000+ per item',
    flexible: 'Flexible budget',
  };

  const budgetText = shopping?.itemBudget ? budgetMap[shopping.itemBudget] : 'Flexible budget';

  const priorities = shopping?.priorities || [];
  const isBargain =
    priorities.includes('Finding specials and discounts') ||
    priorities.includes('Best value for money') ||
    shopping?.itemBudget === 'under-300' ||
    shopping?.itemBudget === '300-600';

  const isLuxury =
    priorities.includes('Premium brands') ||
    shopping?.itemBudget === '2000-plus';

  if (isBargain) {
    return {
      headline: "Great style doesn't have to cost a fortune.",
      badge: 'Bargain & Value Focus',
      budgetText,
    };
  }

  if (isLuxury) {
    return {
      headline: 'Discover pieces worth investing in.',
      badge: 'Luxury & Investment Focus',
      budgetText,
    };
  }

  return {
    headline: "Find pieces you'll love, at prices that work for you.",
    badge: 'Smart Curation',
    budgetText,
  };
}
