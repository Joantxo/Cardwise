import { Injectable, inject } from '@angular/core';
import { CardwiseStorageService } from '../../core/services/cardwise-storage.service';
import { DigitalEconomyService } from '../../core/services/digital-economy.service';
import { ArenaCard, ArenaMove } from './arena.model';
import { ArenaRulesService } from './arena-rules.service';

export interface ArenaLeague {
  name: string;
  wins: number;
  foe: string;
  reward: number;
}

export interface ArenaMatch {
  phase: 'battle' | 'result';
  team: ArenaCard[];
  opponents: ArenaCard[];
  playerActiveIndex: number;
  round: number;
  playerWins: number;
  enemyWins: number;
  playerHp: number;
  playerHpByIndex: number[];
  enemyHp: number;
  log: string;
  focused: boolean;
  turn: number;
  playerHpByIndex: number[];
  defeatedPlayerIndices: number[];
}

export interface ArenaSettlement {
  won: boolean;
  reward: number;
  league: ArenaLeague;
  promoted: boolean;
  packReward: boolean;
  newLeague: ArenaLeague;
}

const LEAGUES: readonly ArenaLeague[] = [
  { name: 'Novato', wins: 0, foe: 'Aprendiz', reward: 45 },
  { name: 'Poké', wins: 3, foe: 'Entrenador', reward: 55 },
  { name: 'Super', wins: 8, foe: 'Veterano', reward: 65 },
  { name: 'Ultra', wins: 15, foe: 'Experto', reward: 75 },
  { name: 'Élite', wins: 25, foe: 'Maestro', reward: 90 },
  { name: 'Campeón', wins: 40, foe: 'Campeón', reward: 110 },
  { name: 'Leyenda', wins: 60, foe: 'Leyenda', reward: 125 },
];

@Injectable({ providedIn: 'root' })
export class ArenaBattleService {
  private readonly storage = inject(CardwiseStorageService);
  private readonly economy = inject(DigitalEconomyService);
  private readonly rules = inject(ArenaRulesService);
  private match: ArenaMatch | null = null;
  private settlement: ArenaSettlement | null = null;

  getTotalWins(): number {
    return Math.max(0, Number(this.storage.get<unknown>('cw_arena_total_wins', 0)) || 0);
  }

  getTotalLosses(): number {
    return Math.max(0, Number(this.storage.get<unknown>('cw_arena_total_losses', 0)) || 0);
  }

  getLeagueIndex(): number {
    const wins = this.getTotalWins();
    let index = 0;
    for (let i = 0; i < LEAGUES.length; i++) if (wins >= LEAGUES[i].wins) index = i;
    return index;
  }

  getLeague(): ArenaLeague {
    const wins = this.getTotalWins();
    return [...LEAGUES].reverse().find(league => wins >= league.wins) ?? LEAGUES[0];
  }

  getLeagueProgress(): { current: ArenaLeague; next: ArenaLeague | null; remaining: number } {
    const wins = this.getTotalWins();
    const index = LEAGUES.findIndex(league => league.name === this.getLeague().name);
    const next = LEAGUES[index + 1] ?? null;
    return { current: LEAGUES[index], next, remaining: next ? Math.max(0, next.wins - wins) : 0 };
  }

  getDailyRewardsRemaining(now = new Date()): number {
    const day = this.localDay(now);
    const savedDay = this.storage.get<unknown>('cw_arena_reward_day', '');
    const count = savedDay === day ? Number(this.storage.get<unknown>('cw_arena_reward_count', 0)) || 0 : 0;
    return Math.max(0, 3 - count);
  }

  start(team: ArenaCard[], opponents: ArenaCard[]): ArenaMatch {
    if (team.length !== 3 || opponents.length !== 3) throw new Error('El combate necesita tres Pokémon por equipo.');
    this.settlement = null;
    this.match = {
      phase: 'battle', team: [...team], opponents: [...opponents],
      playerActiveIndex: 0, round: 0, playerWins: 0, enemyWins: 0,
      playerHp: this.rules.getHp(team[0]), playerHpByIndex: team.map(card => this.rules.getHp(card)), enemyHp: this.rules.getHp(opponents[0]),
      log: '¡Comienza el combate! Elige uno de los movimientos de tu Pokémon.',
      focused: false,
      turn: 0,
      playerHpByIndex: team.map(card => this.rules.getHp(card)),
      defeatedPlayerIndices: [],
    };
    return this.getMatch();
  }

  getMatch(): ArenaMatch {
    if (!this.match) throw new Error('No hay ningún combate activo.');
    return this.match;
  }

  getPlayerMoves(): ArenaMove[] {
    const match = this.getMatch();
    return this.rules.getMoves(match.team[match.playerActiveIndex]);
  }

  attack(moveIndex: number): ArenaMatch {
    return this.act('attack', moveIndex);
  }

  guard(): ArenaMatch {
    return this.act('guard');
  }

  performTactic(action: 'guard' | 'focus'): ArenaMatch {
    return action === 'guard' ? this.guard() : this.focus();
  }

  focus(): ArenaMatch {
    return this.act('focus');
  }

  switchPlayer(nextIndex: number): ArenaMatch {
    const match = this.getMatch();
    if (match.phase !== 'battle' || !Number.isInteger(nextIndex) || nextIndex < 0 || nextIndex >= match.team.length ||
        nextIndex === match.playerActiveIndex || match.defeatedPlayerIndices.includes(nextIndex)) return match;
    match.playerHpByIndex[match.playerActiveIndex] = match.playerHp;
    const outgoing = match.team[match.playerActiveIndex];
    const incoming = match.team[nextIndex];
    match.playerActiveIndex = nextIndex;
    match.playerHp = match.playerHpByIndex[nextIndex] ?? this.rules.getHp(incoming);
    match.focused = false;
    match.turn += 1;
    const enemy = match.opponents[match.round];
    const enemyMove = this.strongestMove(enemy);
    const hit = this.rules.calculateDamage(enemy, incoming, enemyMove);
    match.playerHp = Math.max(0, match.playerHp - hit.damage);
    match.playerHpByIndex[nextIndex] = match.playerHp;
    match.log = `Cambio: vuelve ${outgoing.name} y entra ${incoming.name}. ${enemy.name} aprovecha el cambio con ${enemyMove.name} y causa ${hit.damage} de daño.`;
    if (match.playerHp <= 0) this.advancePlayer(match);
    return match;
  }

  private act(action: 'attack' | 'guard' | 'focus', moveIndex = -1): ArenaMatch {
    const match = this.getMatch();
    if (match.phase !== 'battle') return match;
    const player = match.team[match.playerActiveIndex];
    const enemy = match.opponents[match.round];
    const move = action === 'attack' ? this.rules.getMoves(player)[moveIndex] : null;
    if (action === 'attack' && !move) throw new Error('Ese movimiento no está disponible.');

    match.turn += 1;
    let retaliationMultiplier = 1;
    if (action === 'attack' && move) {
      const hit = this.rules.calculateDamage(player, enemy, move);
      const damage = Math.max(1, Math.round(hit.damage * (match.focused ? 1.35 : 1)));
      match.enemyHp = Math.max(0, match.enemyHp - damage);
      match.log = `${player.name} usa ${move.name} y causa ${damage} de daño${hit.critical ? ' (¡golpe crítico!)' : ''}.`;
      match.focused = false;
    } else if (action === 'guard') {
      retaliationMultiplier = 0.32;
      match.log = `${player.name} se protege. El próximo golpe rival será mucho menos eficaz.`;
    } else {
      match.focused = true;
      retaliationMultiplier = 1.08;
      match.log = `${player.name} se concentra y potencia su siguiente ataque.`;
    }

    if (match.enemyHp <= 0) {
      match.playerWins += 1;
      match.round += 1;
      if (match.playerWins >= 2 || match.round >= 3) {
        match.phase = 'result';
        return match;
      }
      const nextEnemy = match.opponents[match.round];
      match.enemyHp = this.rules.getHp(nextEnemy);
      const openingMove = this.strongestMove(nextEnemy);
      const openingHit = this.rules.calculateDamage(nextEnemy, player, openingMove);
      match.playerHp = Math.max(0, match.playerHp - openingHit.damage);
      match.log += ` ${nextEnemy.name} entra y ataca primero con ${openingMove.name}: ${openingHit.damage} de daño.`;
      match.playerHpByIndex[match.playerActiveIndex] = match.playerHp;
      if (match.playerHp <= 0) this.advancePlayer(match);
      return match;
    }

    const enemyMove = this.strongestMove(enemy);
    const enemyHit = this.rules.calculateDamage(enemy, player, enemyMove);
    const retaliation = Math.max(1, Math.round(enemyHit.damage * retaliationMultiplier));
    match.playerHp = Math.max(0, match.playerHp - retaliation);
    match.log += ` ${enemy.name} responde con ${enemyMove.name}: ${retaliation} de daño.`;
    match.playerHpByIndex[match.playerActiveIndex] = match.playerHp;
    if (match.playerHp <= 0) this.advancePlayer(match);
    return match;
  }

  private strongestMove(card: ArenaCard): ArenaMove {
    return [...this.rules.getMoves(card)].sort((a, b) => b.damage - a.damage)[0] ?? { name: 'Ataque básico', damage: 12 };
  }

  private advancePlayer(match: ArenaMatch): void {
    const defeatedIndex = match.playerActiveIndex;
    if (!match.defeatedPlayerIndices.includes(defeatedIndex)) match.defeatedPlayerIndices.push(defeatedIndex);
    match.playerHpByIndex[defeatedIndex] = 0;
    const nextIndex = match.team.findIndex((_, index) => !match.defeatedPlayerIndices.includes(index));
    if (nextIndex < 0) {
      match.enemyWins = 1;
      match.phase = 'result';
      return;
    }
    match.playerActiveIndex = nextIndex;
    const incoming = match.team[nextIndex];
    match.playerHp = match.playerHpByIndex[nextIndex] ?? this.rules.getHp(incoming);
    match.focused = false;
    match.log += ` ${incoming.name} entra en combate contra el mismo rival.`;
  }

  switchPokemon(index: number): ArenaMatch {
    const match = this.getMatch();
    if (match.phase !== 'battle' || index < 0 || index >= match.team.length ||
        index === match.playerActiveIndex || match.playerHpByIndex[index] <= 0) return match;
    match.playerActiveIndex = index;
    match.playerHp = match.playerHpByIndex[index];
    const player = match.team[index];
    const enemy = match.opponents[match.round];
    const enemyMove = [...this.rules.getMoves(enemy)].sort((a, b) => b.damage - a.damage)[0];
    const hit = this.rules.calculateDamage(enemy, player, enemyMove);
    match.playerHp = Math.max(0, match.playerHp - hit.damage);
    match.playerHpByIndex[index] = match.playerHp;
    match.focused = false;
    match.log = `Cambias a ${player.name}. ${enemy.name} aprovecha el cambio con ${enemyMove.name} y causa ${hit.damage} de daño.`;
    if (match.playerHp <= 0) {
      const next = match.playerHpByIndex.findIndex((hp, candidate) => candidate !== index && hp > 0);
      if (next < 0) {
        match.enemyWins = 1;
        match.phase = 'result';
      } else {
        match.playerActiveIndex = next;
        match.playerHp = match.playerHpByIndex[next];
        match.log += ` ${match.team[next].name} entra en combate.`;
      }
    }
    return match;
  }

  settle(now = new Date()): ArenaSettlement {
    if (this.settlement) return this.settlement;
    const match = this.getMatch();
    if (match.phase !== 'result') throw new Error('El combate todavía no ha terminado.');
    const won = match.playerWins >= 2;
    const oldLeague = this.getLeague();
    let reward = 0;
    if (won) {
      this.storage.set('cw_arena_total_wins', this.getTotalWins() + 1);
      const day = this.localDay(now);
      const count = this.storage.get<unknown>('cw_arena_reward_day', '') === day
        ? Number(this.storage.get<unknown>('cw_arena_reward_count', 0)) || 0
        : 0;
      if (count < 3) {
        reward = oldLeague.reward;
        this.storage.set('cw_arena_reward_day', day);
        this.storage.set('cw_arena_reward_count', count + 1);
        this.economy.addTickets(reward);
      }
    } else {
      this.storage.set('cw_arena_total_losses', this.getTotalLosses() + 1);
    }
    const newLeague = this.getLeague();
    const promoted = newLeague.wins > oldLeague.wins;
    let packReward = false;
    if (promoted) {
      const rewardedRank = Math.max(0, Number(this.storage.get<unknown>('cw_arena_pack_rewarded_rank', 0)) || 0);
      const nextRank = LEAGUES.findIndex(league => league.name === newLeague.name);
      if (nextRank > rewardedRank) {
        packReward = this.economy.addWheelPackCredits(1);
        if (packReward) this.storage.set('cw_arena_pack_rewarded_rank', nextRank);
      }
    }
    this.settlement = { won, reward, league: oldLeague, promoted, packReward, newLeague };
    return this.settlement;
  }

  clear(): void {
    this.match = null;
    this.settlement = null;
  }

  private localDay(date: Date): string {
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
  }
}
