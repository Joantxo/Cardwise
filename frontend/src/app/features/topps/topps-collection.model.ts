export interface ToppsCollection {
  id: string;
  name: string;
  category: 'football' | 'nba' | 'disney';
  year: string;
  image?: string;
  productUrl: string;
  cardsUrl: string;
}
export interface ToppsCard {
  id?: string;
  name: string;
  number?: string;
  team?: string;
  subset?: string;
  image?: string;
  variant?: string;
  serialNumber?: string;
  raw: Record<string, unknown>;
}
