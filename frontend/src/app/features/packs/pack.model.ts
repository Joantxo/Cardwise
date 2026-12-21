export interface TcgSetSummary {
  id: string;
  name: string;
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
