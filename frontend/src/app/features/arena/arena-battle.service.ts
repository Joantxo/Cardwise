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
  enemyHp: number;
  log: string;
  focused: boolean;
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
      playerHp: this.rules.getHp(team[0]), enemyHp: this.rules.getHp(opponents[0]),
      log: '¡Comienza el combate! Elige uno de los movimientos de tu Pokémon.',
      focused: false,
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
    const match = this.getMatch();
    if (match.phase !== 'battle') return match;
    const player = match.team[match.playerActiveIndex];
    const enemy = match.opponents[match.round];
    const move = this.rules.getMoves(player)[moveIndex];
    if (!move) throw new Error('Ese movimiento no está disponible.');

    const playerHit = this.rules.calculateDamage(player, enemy, move);
    const damage = Math.round(playerHit.damage * (match.focused ? 1.35 : 1));
    match.focused = false;
    match.enemyHp = Math.max(0, match.enemyHp - damage);
    match.log = `${player.name} usa ${move.name} y causa ${damage} de daño${playerHit.effectiveness > 1 ? ' (supereficaz)' : playerHit.effectiveness < 1 ? ' (poco eficaz)' : ''}.`;
    if (match.enemyHp <= 0) {
      match.playerWins += 1;
      match.round += 1;
      if (match.playerWins >= 2 || match.round >= 3) {
        match.phase = 'result';
        return match;
      }
      match.enemyHp = this.rules.getHp(match.opponents[match.round]);
      match.log += ` ${match.opponents[match.round].name} entra en combate.`;
      return match;
    }

    const enemyMoves = this.rules.getMoves(enemy);
    const enemyMove = [...enemyMoves].sort((a, b) => b.damage - a.damage)[0];
    const enemyHit = this.rules.calculateDamage(enemy, player, enemyMove);
    match.playerHp = Math.max(0, match.playerHp - enemyHit.damage);
    match.log += ` ${enemy.name} responde con ${enemyMove.name}: ${enemyHit.damage} de daño.`;
    if (match.playerHp <= 0) {
      match.playerActiveIndex += 1;
      if (match.playerActiveIndex >= match.team.length) {
        match.enemyWins = 1;
        match.phase = 'result';
      } else {
        const incoming = match.team[match.playerActiveIndex];
        match.playerHp = this.rules.getHp(incoming);
        match.log += ` ${incoming.name} entra en combate contra el mismo rival.`;
      }
    }
    return match;
  }

  performTactic(action: 'guard' | 'focus'): ArenaMatch {
    const match = this.getMatch();
    if (match.phase !== 'battle') return match;
    const player = match.team[match.playerActiveIndex];
    const enemy = match.opponents[match.round];
    const enemyMove = [...this.rules.getMoves(enemy)].sort((a, b) => b.damage - a.damage)[0];
    match.focused = action === 'focus';
    const hit = this.rules.calculateDamage(enemy, player, enemyMove);
    const damage = Math.max(1, Math.round(hit.damage * (action === 'guard' ? 0.32 : 1.08)));
    match.playerHp = Math.max(0, match.playerHp - damage);
    match.log = action === 'guard'
      ? `${player.name} se protege. ${enemy.name} usa ${enemyMove.name}, pero solo causa ${damage} de daño.`
      : `${player.name} se concentra para potenciar su siguiente ataque. ${enemy.name} responde con ${enemyMove.name} y causa ${damage} de daño.`;
    if (match.playerHp <= 0) {
      match.playerActiveIndex += 1;
      match.focused = false;
      if (match.playerActiveIndex >= match.team.length) {
        match.enemyWins = 1;
        match.phase = 'result';
      } else {
        const incoming = match.team[match.playerActiveIndex];
        match.playerHp = this.rules.getHp(incoming);
        match.log += ` ${incoming.name} entra en combate contra el mismo rival.`;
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
