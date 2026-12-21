export interface PhysicalCollectionCard {
  id: string;
  name: string;
  number?: string;
  set?: string;
  rarity?: string;
  image?: string;
  game?: string;
  added?: string;
  quantity?: number;
  language?: string;
  variant?: string;
  condition?: string;
  marketPrice?: number | string;
  marketCurrency?: string;
  marketSource?: string;
  marketUpdated?: string;
  psa10Price?: number | string;
  psa10Currency?: string;
  notes?: string;
  [field: string]: unknown;
}

export interface PhysicalCollectionSummary {
  uniqueCards: number;
  totalCopies: number;
  pricedCopies: number;
  missingPriceCopies: number;
  estimatedValueEur: number;
}
