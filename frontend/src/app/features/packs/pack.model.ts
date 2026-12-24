export interface TcgSetSummary {
  id: string;
  name: string;
  /** English name retained for booster-art matching when the visible name is Spanish. */
  nameEn?: string;
  logo?: string;
  symbol?: string;
  cardCount?: {
    total?: number;
    official?: number;
  };
  releaseDate?: string;
  serie?: {
    id?: string;
    name?: string;
  };
}

export interface TcgSetDetail extends TcgSetSummary {
  cards?: Array<{
    id: string;
    localId?: string;
    name?: string;
    image?: string;
  }>;
}
