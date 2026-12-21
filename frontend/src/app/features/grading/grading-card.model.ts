export interface GradingHistoryEntry {
  grade: string;
  date: string | null;
  cert: string | null;
}

export interface GradingCard {
  copyId: string;
  name: string;
  setId?: string;
  setName?: string;
  number?: string;
  localId?: string;
  image?: string;
  rarity?: string;
  rarityTier?: string;
  nameEn?: string;
  grade?: string | number | null;
  gradeLabel?: string;
  gradeDate?: string | null;
  gradeCert?: string | null;
  gradingCost?: number;
  gradedValue?: number;
  gradeAttempts?: number;
  gradeHistory?: GradingHistoryEntry[];
}

export interface GradingResult {
  card: GradingCard;
  previousGrade: number | null;
  grade: number;
  improved: boolean;
  unchanged: boolean;
  cost: number;
  gradedValue: number;
}
