/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 
 * Static app content for IStyleU (occasions, style tags, option lists). No stock photography.
 * Note: Decoupled from production services to allow smooth replacement
 * with live APIs in Phase 2.
 */

import { OccasionShortcut, FeatureCardItem, StyleCategoryItem } from '../types';

export const HERO_DATA = {
  headline: 'What are we styling today?',
  subheadline: "From everyday outfits to unforgettable occasions. Let's create your next look.",
  ctaText: 'Style My Look',
  quickPrompts: [
    'Dinner in Camps Bay tonight',
    'Effortless boardroom tailoring',
    'Garden wedding guest dress',
  ],
};

export const OCCASION_SHORTCUTS: OccasionShortcut[] = [
  {
    id: 'date-night',
    title: 'Date Night',
    subtitle: 'Chic, intimate & effortless',
    recommendedTone: 'Emerald slip dress with tailored drape',
    promptSuggestion: 'Help me style an alluring yet sophisticated date night look for an evening dinner.',
  },
  {
    id: 'wedding-guest',
    title: 'Wedding Guest',
    subtitle: 'Refined celebration elegance',
    recommendedTone: 'Champagne floral jacquard with soft gold',
    promptSuggestion: 'I need an elegant wedding guest outfit that is respectful, timeless, and photogenic.',
  },
  {
    id: 'work-office',
    title: 'Work & Office',
    subtitle: 'Smart tailoring & composure',
    recommendedTone: 'Camel monochrome with silk blouse',
    promptSuggestion: 'Curate a modern executive office look that balances authority and modern elegance.',
  },
  {
    id: 'weekend-casual',
    title: 'Weekend Casual',
    subtitle: 'Elevated off-duty comfort',
    recommendedTone: 'Cashmere knit & wide-leg relaxed denim',
    promptSuggestion: 'Recommend a polished weekend outfit for brunch and gallery walking.',
  },
  {
    id: 'special-occasion',
    title: 'Special Occasion',
    subtitle: 'High-glamour gala & black tie',
    recommendedTone: 'Sculptural architectural black & gold gown',
    promptSuggestion: 'Style an unforgettable black-tie gala gown with understated luxury jewelry.',
  },
  {
    id: 'holiday-looks',
    title: 'Holiday Looks',
    subtitle: 'Sun-drenched getaway resort',
    recommendedTone: 'Terracotta linen halter & woven straw',
    promptSuggestion: 'Create a breathable resort wardrobe capsule for a coastal summer escape.',
  },
  {
    id: 'family-outing',
    title: 'Family Outing',
    subtitle: 'Elevated relaxed togetherness',
    recommendedTone: 'Linen separates with breathable drape',
    promptSuggestion: 'Curate a comfortable and photogenic outfit for a family day out in the Cape Winelands.',
  },
  {
    id: 'dinner-friends',
    title: 'Dinner With Friends',
    subtitle: 'Lively cocktail evening',
    recommendedTone: 'Contemporary cocktail midi with statement earrings',
    promptSuggestion: 'Help me pick a vibrant, chic dinner look for catch-up drinks with close friends.',
  },
];

export const FEATURE_CARDS: FeatureCardItem[] = [
  {
    id: 'virtual-try-on',
    title: 'Fitting Room',
    description: 'Upload your photo and preview how outfits drape before ordering.',
    targetTab: 'try-on',
    accent: 'rose',
    isUpcoming: true,
    upcomingPhase: 'Phase 2 Camera & Neural Fitting',
  },
  {
    id: 'shop-the-look',
    title: 'Shop the Look',
    description: 'Find matching garments across South African retailers with price checks.',
    targetTab: 'shop',
    accent: 'gold',
    isUpcoming: true,
    upcomingPhase: 'Phase 2 SA Retail Catalog Sync',
  },
  {
    id: 'beauty-studio',
    title: 'Beauty Studio',
    description: 'Complementary hairstyle, makeup palettes, and nail tones for every fit.',
    accent: 'rose',
    isUpcoming: true,
    upcomingPhase: 'Phase 3 Personalized Glam Engine',
  },
  {
    id: 'my-wardrobe',
    title: 'My Wardrobe',
    description: 'Digitize your closet to remix existing favorites with smart new staples.',
    accent: 'charcoal',
    isUpcoming: true,
    upcomingPhase: 'Phase 3 Closet Digitizer',
  },
];

export const STYLE_CATEGORIES: StyleCategoryItem[] = [
  {
    id: 'classic-elegant',
    title: 'Classic & Elegant',
    description: 'Timeless tailoring, iconic trench coats and clean structured lines.',
  },
  {
    id: 'modern-minimal',
    title: 'Modern & Minimal',
    description: 'Architectural cuts, refined monotone palette and quiet luxury.',
  },
  {
    id: 'casual-comfortable',
    title: 'Casual & Comfortable',
    description: 'Elevated knitwear, relaxed denim and effortless weekend ease.',
  },
  {
    id: 'trendy-bold',
    title: 'Trendy & Bold',
    description: 'Runway statement pieces, rich textures and confident street style.',
  },
  {
    id: 'smart-professional',
    title: 'Smart & Professional',
    description: 'Power dressing, contemporary blazers and executive composure.',
  },
  {
    id: 'romantic-feminine',
    title: 'Romantic & Feminine',
    description: 'Graceful silhouettes, delicate florals and celebratory jacquards.',
  },
  {
    id: 'sporty-active',
    title: 'Sporty & Active',
    description: 'Technical athleisure, sleek luxury active sets and mobility.',
  },
  {
    id: 'chic-sophisticated',
    title: 'Chic & Sophisticated',
    description: 'Alluring slip dresses, evening overcoats and polished allure.',
  },
];

export const BEAUTY_INSPIRATIONS = [
  {
    id: 'beauty-hair',
    title: 'Hairstyles',
    subtitle: 'Sculpted updos, loose waves & effortless textures',
    tagline: 'Complements your outfit neckline',
  },
  {
    id: 'beauty-makeup',
    title: 'Makeup Looks',
    subtitle: 'Dewy skin, soft muted rose lips & natural brows',
    tagline: 'Harmonizes with your colour palette',
  },
  {
    id: 'beauty-nails',
    title: 'Nails & Beauty',
    subtitle: 'Glazed nude almond manicures & fine detailing',
    tagline: 'The understated luxury finishing touch',
  },
];

export const SHOPPING_CATEGORIES = [
  { id: 'dresses', name: 'Dresses & Gowns', subtitle: 'Slip dresses, wrap midis & gala gowns' },
  { id: 'tops', name: 'Tops & Blouses', subtitle: 'Tailored shirts, silk blouses & knitwear' },
  { id: 'trousers', name: 'Trousers & Jeans', subtitle: 'Wide-leg trousers, relaxed denim & tailoring' },
  { id: 'shoes', name: 'Shoes & Footwear', subtitle: 'Minimalist heels, leather loafers & runners' },
  { id: 'bags', name: 'Bags & Accessories', subtitle: 'Structured totes, clutches & fine jewelry' },
];

export { SOUTH_AFRICAN_RETAILERS } from './saRetailers';

export { SWATCH_COLORS, AVOID_COLORS_LIST } from './colourFamilies';

export const SIZE_OPTIONS = {
  tops: ['XS (SA 30)', 'S (SA 32)', 'M (SA 34)', 'L (SA 36)', 'XL (SA 38)', 'XXL (SA 40)', 'Not sure'],
  bottoms: ['28 (SA 32)', '30 (SA 32/34)', '32 (SA 34)', '34 (SA 36)', '36 (SA 38)', '38 (SA 40)', '40 (SA 42)', 'Not sure'],
  dresses: ['SA 30 / UK 6', 'SA 32 / UK 8', 'SA 34 / UK 10', 'SA 36 / UK 12', 'SA 38 / UK 14', 'SA 40 / UK 16', 'Not sure'],
  shoes: ['SA/UK 3', 'SA/UK 4', 'SA/UK 5', 'SA/UK 6', 'SA/UK 7', 'SA/UK 8', 'SA/UK 9', 'Not sure'],
};

export const DEMO_USER_PROFILE = {
  name: 'Nandi',
  location: 'Cape Town, South Africa',
  stylePersona: 'Chic Minimalist & Contemporary Tailoring',
  bodyShape: 'Balanced Hourglass',
  favoriteColors: ['Cream / Ivory', 'Green', 'Pink', 'Camel / Tan'],
  budgetTier: 'Smart Premium',
  retailersInterest: ['Woolworths Studio', 'Superbalist Editorial', 'Zara', 'Country Road'],
};
