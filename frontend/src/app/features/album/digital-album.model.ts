export interface DigitalAlbumCard {
  copyId: string;
  cardId: string;
  name: string;
  image?: string;
  setId?: string;
  setName?: string;
  setTotal?: number;
  number?: string;
  rarity?: string;
  rarityTier?: string;
  grade?: string | number | null;
  gradeDate?: string | null;
  gradeCert?: string | null;
  gradedValue?: number;
  gradingCost?: number;
  gradeAttempts?: number;
  [field: string]: unknown;
}

export interface DigitalAlbumSetSummary {
  id: string;
  name: string;
  total: number;
  uniqueCards: number;
  percentage: number;
}

export interface DigitalAlbumSummary {
  totalCopies: number;
  uniqueCards: number;
  duplicates: number;
  graded: number;
  setCount: number;
  completionPercentage: number;
  sets: DigitalAlbumSetSummary[];
}
