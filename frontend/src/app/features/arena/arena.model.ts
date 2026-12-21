export type ArenaElement =
  | 'fire' | 'water' | 'grass' | 'electric' | 'psychic'
  | 'fighting' | 'dark' | 'metal' | 'dragon' | 'normal' | 'ice';

export interface ArenaMove {
  name: string;
  damage: number;
  effect?: string;
}

export interface ArenaCard {
  copyId?: string;
  cardId?: string;
  id?: string;
  name: string;
  category?: string;
  types?: string[];
  hp?: string | number;
  hitPoints?: string | number;
  health?: string | number;
  rarityTier?: string;
  grade?: string | number | null;
  attacks?: Array<{
    name?: string;
    attackName?: string;
    title?: string;
    damage?: string | number;
    power?: string | number;
    effect?: string;
    text?: string;
    description?: string;
  }>;
  image?: string;
  [field: string]: unknown;
}

export interface ArenaBattleState {
  phase: 'home' | 'team' | 'battle' | 'result';
  round: number;
  playerWins: number;
  enemyWins: number;
  playerHp: number;
  enemyHp: number;
  playerActiveIndex: number;
  team: ArenaCard[];
  opponents: ArenaCard[];
  playerDefeated: number[];
  turn: number;
  busy: boolean;
}

export interface ArenaDamageResult {
  damage: number;
  effectiveness: number;
  critical: boolean;
}
