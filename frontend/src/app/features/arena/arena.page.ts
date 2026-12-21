import { Component, inject } from '@angular/core';
import { DigitalAlbumService } from '../album/digital-album.service';
import { CardwiseStorageService } from '../../core/services/cardwise-storage.service';
import { DigitalAlbumCard } from '../album/digital-album.model';
import { ArenaBattleService, ArenaMatch, ArenaSettlement } from './arena-battle.service';
import { ArenaCard } from './arena.model';
import { ArenaOpponentService } from './arena-opponent.service';
import { ArenaRulesService } from './arena-rules.service';

@Component({
  selector: 'cw-arena-page',
  standalone: true,
  templateUrl: './arena.page.html',
  styleUrl: './arena.page.css',
})
export class ArenaPage {
  private readonly album = inject(DigitalAlbumService);
  private readonly storage = inject(CardwiseStorageService);
  private readonly battle = inject(ArenaBattleService);
  private readonly opponents = inject(ArenaOpponentService);
  readonly rules = inject(ArenaRulesService);

  availableCards: ArenaCard[] = [];
  selectedIds: string[] = this.storage.get<string[]>('cw_arena_team', []);
  match: ArenaMatch | null = null;
  settlement: ArenaSettlement | null = null;
  loading = false;
  message = '';

  constructor() {
    this.refresh();
  }

  get leagueProgress() {
    return this.battle.getLeagueProgress();
  }

  get totalWins(): number {
    return this.battle.getTotalWins();
  }

  get totalLosses(): number {
    return this.battle.getTotalLosses();
  }

  get dailyRewardsRemaining(): number {
    return this.battle.getDailyRewardsRemaining();
  }

  get selectedCards(): ArenaCard[] {
    return this.selectedIds
      .map(id => this.availableCards.find(card => card.copyId === id))
      .filter((card): card is ArenaCard => Boolean(card));
  }

  get playerCard(): ArenaCard | null {
    if (!this.match) return null;
    return this.match.team[this.match.playerActiveIndex] ?? null;
  }

  get enemyCard(): ArenaCard | null {
    if (!this.match) return null;
    return this.match.opponents[this.match.round] ?? null;
  }

  get moves() {
    return this.match ? this.battle.getPlayerMoves() : [];
  }

  refresh(): void {
    this.availableCards = this.album.getCards()
      .filter(card => !card.grade)
      .map(card => card as DigitalAlbumCard & ArenaCard)
      .filter(card => this.rules.isPokemon(card));
    this.selectedIds = this.selectedIds.filter(id => this.availableCards.some(card => card.copyId === id));
    this.storage.set('cw_arena_team', this.selectedIds);
  }

  toggleCard(card: ArenaCard): void {
    if (this.selectedIds.includes(card.copyId ?? '')) {
      this.selectedIds = this.selectedIds.filter(id => id !== card.copyId);
    } else if (this.selectedIds.length < 3 && card.copyId) {
      this.selectedIds = [...this.selectedIds, card.copyId];
    }
    this.storage.set('cw_arena_team', this.selectedIds);
  }

  async start(): Promise<void> {
    if (this.selectedCards.length !== 3 || this.loading) return;
    this.loading = true;
    this.message = '';
    this.settlement = null;
    try {
      const leagueIndex = this.battle.getLeagueIndex();
      const rivalCards = await this.opponents.generate(leagueIndex);
      this.match = this.battle.start(this.selectedCards, rivalCards);
    } catch (error) {
      this.message = error instanceof Error ? error.message : 'No se ha podido iniciar el combate.';
    } finally {
      this.loading = false;
    }
  }

  tactic(action: 'guard' | 'focus'): void {
    if (!this.match || this.match.phase !== 'battle') return;
    this.match = this.battle.performTactic(action);
    if (this.match.phase === 'result') this.settlement = this.battle.settle();
  }

  attack(index: number): void {
    if (!this.match || this.match.phase !== 'battle') return;
    this.match = this.battle.attack(index);
    this.finishTurnIfNeeded();
  }

  guard(): void {
    if (!this.match || this.match.phase !== 'battle') return;
    this.match = this.battle.guard();
    this.finishTurnIfNeeded();
  }

  focus(): void {
    if (!this.match || this.match.phase !== 'battle') return;
    this.match = this.battle.focus();
    this.finishTurnIfNeeded();
  }

  private finishTurnIfNeeded(): void {
    if (this.match?.phase === 'result') this.settlement = this.battle.settle();
  }

  closeMatch(): void {
    this.battle.clear();
    this.match = null;
    this.settlement = null;
    this.refresh();
  }
}
