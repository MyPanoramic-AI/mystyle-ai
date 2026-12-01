import { SA_RETAILER_REGISTRY, type SaRetailerDefinition } from '../retailers.js';
import type { LiveConnector } from '../types.js';
import { createBashFamilyConnector } from './bash.js';
import { createGenericStorefrontConnector } from './generic.js';
import { createTakealotConnector } from './takealot.js';
import { createWoolworthsFamilyConnector } from './woolworths.js';

export function createLiveConnectors(fetchImpl: typeof fetch = fetch): LiveConnector[] {
  return SA_RETAILER_REGISTRY.map((retailer) => createConnectorFor(retailer, fetchImpl));
}

export function createConnectorFor(
  retailer: SaRetailerDefinition,
  fetchImpl: typeof fetch = fetch,
): LiveConnector {
  if (retailer.id === 'takealot') return createTakealotConnector(fetchImpl);
  if (retailer.family === 'bash') return createBashFamilyConnector(retailer, fetchImpl);
  if (retailer.family === 'woolworths') return createWoolworthsFamilyConnector(retailer, fetchImpl);
  return createGenericStorefrontConnector(retailer, fetchImpl);
}

export function connectorMap(fetchImpl: typeof fetch = fetch): Map<string, LiveConnector> {
  return new Map(createLiveConnectors(fetchImpl).map((c) => [c.id, c]));
}
