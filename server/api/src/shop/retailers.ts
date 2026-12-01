/**
 * Server-side SA retailer registry (mirrors src/data/saRetailers.ts).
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
  /** Optional brand filter for shared-platform search (Bash/Woolworths). */
  brandFilter?: string;
  searchPath?: string;
}

export const SA_RETAILER_REGISTRY: SaRetailerDefinition[] = [
  { id: 'woolworths', name: 'Woolworths', storefrontUrl: 'https://www.woolworths.co.za', family: 'woolworths', searchPath: '/cat?Ntt=' },
  { id: 'mr-price', name: 'Mr Price', storefrontUrl: 'https://www.mrp.com', family: 'independent', searchPath: '/za/en/search?q=' },
  { id: 'superbalist', name: 'Superbalist', storefrontUrl: 'https://superbalist.com', family: 'independent', searchPath: '/shop?q=' },
  { id: 'bash', name: 'Bash', storefrontUrl: 'https://bash.com', family: 'bash', searchPath: '/search?q=' },
  { id: 'cotton-on', name: 'Cotton On', storefrontUrl: 'https://cottonon.com/ZA', family: 'independent', searchPath: '/search?q=' },
  { id: 'hm', name: 'H&M', storefrontUrl: 'https://www2.hm.com/en_za', family: 'independent', searchPath: '/search-results.html?q=' },
  { id: 'zara', name: 'Zara', storefrontUrl: 'https://www.zara.com/za', family: 'independent', searchPath: '/en/search?searchTerm=' },
  { id: 'takealot', name: 'Takealot', storefrontUrl: 'https://www.takealot.com', family: 'independent' },
  {
    id: 'country-road',
    name: 'Country Road',
    storefrontUrl: 'https://www.woolworths.co.za',
    family: 'woolworths',
    brandFilter: 'Country Road',
    searchPath: '/cat?Ntt=',
  },
  { id: 'poetry', name: 'Poetry', storefrontUrl: 'https://www.poetrystores.co.za', family: 'independent', searchPath: '/search?q=' },
  { id: 'pnp-clothing', name: 'PnP Clothing', storefrontUrl: 'https://www.pnp.co.za', family: 'independent', searchPath: '/pnpstorefront/pnp/en/search/?text=' },
  { id: 'pep', name: 'PEP', storefrontUrl: 'https://www.pepstores.com', family: 'independent', searchPath: '/search?q=' },
  { id: 'ackermans', name: 'Ackermans', storefrontUrl: 'https://www.ackermans.co.za', family: 'independent', searchPath: '/search?q=' },
  { id: 'jet', name: 'Jet', storefrontUrl: 'https://jetonline.co.za', family: 'bash', brandFilter: 'Jet', searchPath: '/search?q=' },
  { id: 'exact', name: 'Exact', storefrontUrl: 'https://exact.co.za', family: 'bash', brandFilter: 'Exact', searchPath: '/search?q=' },
  { id: 'foschini', name: 'Foschini', storefrontUrl: 'https://foschini.co.za', family: 'bash', brandFilter: 'Foschini', searchPath: '/search?q=' },
  { id: 'truworths', name: 'Truworths', storefrontUrl: 'https://www.truworths.co.za', family: 'independent', searchPath: '/search?q=' },
  { id: 'edgars', name: 'Edgars', storefrontUrl: 'https://www.edgars.co.za', family: 'independent', searchPath: '/search?q=' },
  { id: 'identity', name: 'Identity', storefrontUrl: 'https://www.identity.co.za', family: 'independent', searchPath: '/search?q=' },
  { id: 'miladys', name: 'Miladys', storefrontUrl: 'https://www.miladys.com', family: 'independent', searchPath: '/search?q=' },
  { id: 'queenspark', name: 'Queenspark', storefrontUrl: 'https://www.queenspark.com', family: 'independent', searchPath: '/search?q=' },
  { id: 'markham', name: 'Markham', storefrontUrl: 'https://markham.co.za', family: 'bash', brandFilter: 'Markham', searchPath: '/search?q=' },
  { id: 'the-fix', name: 'The Fix', storefrontUrl: 'https://thefix.co.za', family: 'bash', brandFilter: 'The Fix', searchPath: '/search?q=' },
  { id: 'yde', name: 'YDE', storefrontUrl: 'https://www.yde.co.za', family: 'independent', searchPath: '/search?q=' },
  { id: 'factorie', name: 'Factorie', storefrontUrl: 'https://factorie.com/ZA', family: 'independent', searchPath: '/search?q=' },
  { id: 'old-khaki', name: 'Old Khaki', storefrontUrl: 'https://www.oldkhaki.co.za', family: 'independent', searchPath: '/search?q=' },
  { id: 'cape-union-mart', name: 'Cape Union Mart', storefrontUrl: 'https://www.capeunionmart.co.za', family: 'independent', searchPath: '/search?q=' },
  { id: 'sportscene', name: 'Sportscene', storefrontUrl: 'https://sportscene.co.za', family: 'bash', brandFilter: 'Sportscene', searchPath: '/search?q=' },
  { id: 'totalsports', name: 'Totalsports', storefrontUrl: 'https://totalsports.co.za', family: 'bash', brandFilter: 'Totalsports', searchPath: '/search?q=' },
  { id: 'fabiani', name: 'Fabiani', storefrontUrl: 'https://fabiani.co.za', family: 'bash', brandFilter: 'Fabiani', searchPath: '/search?q=' },
  {
    id: 'trenery',
    name: 'Trenery',
    storefrontUrl: 'https://www.woolworths.co.za',
    family: 'woolworths',
    brandFilter: 'Trenery',
    searchPath: '/cat?Ntt=',
  },
  { id: 'sheet-street', name: 'Sheet Street', storefrontUrl: 'https://www.sheetstreet.com', family: 'independent', searchPath: '/search?q=' },
  { id: 'shein', name: 'SHEIN', storefrontUrl: 'https://za.shein.com', family: 'independent', searchPath: '/pdsearch/' },
];

const BY_ID = new Map(SA_RETAILER_REGISTRY.map((row) => [row.id, row]));
const BY_NAME = new Map(SA_RETAILER_REGISTRY.map((row) => [row.name.toLowerCase(), row]));

export function retailerById(id: string): SaRetailerDefinition | undefined {
  return BY_ID.get(id as SaRetailerId);
}

export function retailerByName(name: string): SaRetailerDefinition | undefined {
  return BY_NAME.get(name.trim().toLowerCase());
}

export function resolveRetailerIds(namesOrIds: string[]): SaRetailerId[] {
  const out: SaRetailerId[] = [];
  for (const raw of namesOrIds) {
    const byId = retailerById(raw);
    if (byId) {
      out.push(byId.id);
      continue;
    }
    const byName = retailerByName(raw);
    if (byName) out.push(byName.id);
  }
  return [...new Set(out)];
}
