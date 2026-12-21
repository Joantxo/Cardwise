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
  purchasePrice?: number | string;
  estimatedValue?: number | string;
  purchaseDate?: string;
  location?: string;
  referencePrice?: number | string;
  referenceSource?: string;
  referenceCurrency?: string;
  referenceLanguage?: string;
  referenceUpdated?: string;
  priceCharting?: number | string;
  priceCurrency?: string;
  marketLanguage?: string;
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

export interface PhysicalCollectionTransaction {
  id: string;
  cardId: string;
  cardName: string;
  type: 'purchase' | 'sale';
  amount: number;
  costBasis: number;
  quantity: number;
  date: string;
}
