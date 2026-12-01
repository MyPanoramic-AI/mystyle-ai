/**
 * Canonical South African retailer registry (33 fetchable brands).
 * Shared by Shop UI, preferences, and live search wiring.
 */

export const SA_RETAILER_IDS = [
  'woolworths',
  'mr-price',
  'superbalist',
  'bash',
  'cotton-on',
  'hm',
  'zara',
  'takealot',
  'country-road',
  'poetry',
  'pnp-clothing',
  'pep',
  'ackermans',
  'jet',
  'exact',
  'foschini',
  'truworths',
  'edgars',
  'identity',
  'miladys',
  'queenspark',
  'markham',
  'the-fix',
  'yde',
  'factorie',
  'old-khaki',
  'cape-union-mart',
  'sportscene',
  'totalsports',
  'fabiani',
  'trenery',
  'sheet-street',
  'shein',
] as const;

export type SaRetailerId = (typeof SA_RETAILER_IDS)[number];

export type SaRetailerPlatformFamily = 'bash' | 'woolworths' | 'independent';

export interface SaRetailerDefinition {
  id: SaRetailerId;
  name: string;
  storefrontUrl: string;
  family: SaRetailerPlatformFamily;
}

/** Display names used across profile prefs and Shop filters. */
export const SOUTH_AFRICAN_RETAILERS = [
  'Woolworths',
  'Mr Price',
  'Superbalist',
  'Bash',
  'Cotton On',
  'H&M',
  'Zara',
  'Takealot',
  'Country Road',
  'Poetry',
  'PnP Clothing',
  'PEP',
  'Ackermans',
  'Jet',
  'Exact',
  'Foschini',
  'Truworths',
  'Edgars',
  'Identity',
  'Miladys',
  'Queenspark',
  'Markham',
  'The Fix',
  'YDE',
  'Factorie',
  'Old Khaki',
  'Cape Union Mart',
  'Sportscene',
  'Totalsports',
  'Fabiani',
  'Trenery',
  'Sheet Street',
  'SHEIN',
] as const;

export type SouthAfricanRetailerName = (typeof SOUTH_AFRICAN_RETAILERS)[number];

export const SA_RETAILER_REGISTRY: SaRetailerDefinition[] = [
  { id: 'woolworths', name: 'Woolworths', storefrontUrl: 'https://www.woolworths.co.za', family: 'woolworths' },
  { id: 'mr-price', name: 'Mr Price', storefrontUrl: 'https://www.mrp.com', family: 'independent' },
  { id: 'superbalist', name: 'Superbalist', storefrontUrl: 'https://superbalist.com', family: 'independent' },
  { id: 'bash', name: 'Bash', storefrontUrl: 'https://bash.com', family: 'bash' },
  { id: 'cotton-on', name: 'Cotton On', storefrontUrl: 'https://cottonon.com/ZA', family: 'independent' },
  { id: 'hm', name: 'H&M', storefrontUrl: 'https://www2.hm.com/en_za', family: 'independent' },
  { id: 'zara', name: 'Zara', storefrontUrl: 'https://www.zara.com/za', family: 'independent' },
  { id: 'takealot', name: 'Takealot', storefrontUrl: 'https://www.takealot.com', family: 'independent' },
  { id: 'country-road', name: 'Country Road', storefrontUrl: 'https://www.woolworths.co.za/cat/Fashion/Women/Country-Road/_/N-1z13y8y', family: 'woolworths' },
  { id: 'poetry', name: 'Poetry', storefrontUrl: 'https://www.poetrystores.co.za', family: 'independent' },
  { id: 'pnp-clothing', name: 'PnP Clothing', storefrontUrl: 'https://www.pnp.co.za/pnpstorefront/pnp/en/All-Products/Clothing/c/clothing-food', family: 'independent' },
  { id: 'pep', name: 'PEP', storefrontUrl: 'https://www.pepstores.com', family: 'independent' },
  { id: 'ackermans', name: 'Ackermans', storefrontUrl: 'https://www.ackermans.co.za', family: 'independent' },
  { id: 'jet', name: 'Jet', storefrontUrl: 'https://jetonline.co.za', family: 'bash' },
  { id: 'exact', name: 'Exact', storefrontUrl: 'https://exact.co.za', family: 'bash' },
  { id: 'foschini', name: 'Foschini', storefrontUrl: 'https://foschini.co.za', family: 'bash' },
  { id: 'truworths', name: 'Truworths', storefrontUrl: 'https://www.truworths.co.za', family: 'independent' },
  { id: 'edgars', name: 'Edgars', storefrontUrl: 'https://www.edgars.co.za', family: 'independent' },
  { id: 'identity', name: 'Identity', storefrontUrl: 'https://www.identity.co.za', family: 'independent' },
  { id: 'miladys', name: 'Miladys', storefrontUrl: 'https://www.miladys.com', family: 'independent' },
  { id: 'queenspark', name: 'Queenspark', storefrontUrl: 'https://www.queenspark.com', family: 'independent' },
  { id: 'markham', name: 'Markham', storefrontUrl: 'https://markham.co.za', family: 'bash' },
  { id: 'the-fix', name: 'The Fix', storefrontUrl: 'https://thefix.co.za', family: 'bash' },
  { id: 'yde', name: 'YDE', storefrontUrl: 'https://www.yde.co.za', family: 'independent' },
  { id: 'factorie', name: 'Factorie', storefrontUrl: 'https://factorie.com/ZA', family: 'independent' },
  { id: 'old-khaki', name: 'Old Khaki', storefrontUrl: 'https://www.oldkhaki.co.za', family: 'independent' },
  { id: 'cape-union-mart', name: 'Cape Union Mart', storefrontUrl: 'https://www.capeunionmart.co.za', family: 'independent' },
  { id: 'sportscene', name: 'Sportscene', storefrontUrl: 'https://sportscene.co.za', family: 'bash' },
  { id: 'totalsports', name: 'Totalsports', storefrontUrl: 'https://totalsports.co.za', family: 'bash' },
  { id: 'fabiani', name: 'Fabiani', storefrontUrl: 'https://fabiani.co.za', family: 'bash' },
  { id: 'trenery', name: 'Trenery', storefrontUrl: 'https://www.woolworths.co.za/cat/Fashion/Women/Trenery/_/N-1z13y90', family: 'woolworths' },
  { id: 'sheet-street', name: 'Sheet Street', storefrontUrl: 'https://www.sheetstreet.com', family: 'independent' },
  { id: 'shein', name: 'SHEIN', storefrontUrl: 'https://za.shein.com', family: 'independent' },
];

const BY_NAME = new Map(SA_RETAILER_REGISTRY.map((row) => [row.name.toLowerCase(), row]));
const BY_ID = new Map(SA_RETAILER_REGISTRY.map((row) => [row.id, row]));

export function retailerByName(name: string): SaRetailerDefinition | undefined {
  return BY_NAME.get(name.trim().toLowerCase());
}

export function retailerById(id: string): SaRetailerDefinition | undefined {
  return BY_ID.get(id as SaRetailerId);
}

export function isSouthAfricanRetailerName(value: string): value is SouthAfricanRetailerName {
  return SOUTH_AFRICAN_RETAILERS.includes(value as SouthAfricanRetailerName);
}
