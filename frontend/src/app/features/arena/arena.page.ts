import { Component, OnDestroy, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { DigitalAlbumService } from '../album/digital-album.service';
import { CardwiseStorageService } from '../../core/services/cardwise-storage.service';
import { DigitalAlbumCard } from '../album/digital-album.model';
import { ArenaBattleService, ArenaMatch, ArenaSettlement } from './arena-battle.service';
import { ArenaCard } from './arena.model';
import { ArenaOpponentService } from './arena-opponent.service';
import { ArenaRulesService } from './arena-rules.service';
import { ArenaRewardService } from './arena-reward.service';
import { PackCatalogService } from '../packs/pack-catalog.service';
import { PackOpeningService } from '../packs/pack-opening.service';
import { CardwiseSoundService } from '../../core/services/cardwise-sound.service';
import { PokemonTypeResolverService } from '../album/pokemon-type-resolver.service';

@Component({
  selector: 'cw-arena-page',
  standalone: true,
  templateUrl: './arena.page.html',
  styleUrl: './arena.page.css',
})
export class ArenaPage implements OnDestroy {
  private readonly album = inject(DigitalAlbumService);
  private readonly storage = inject(CardwiseStorageService);
  private readonly battle = inject(ArenaBattleService);
  private readonly opponents = inject(ArenaOpponentService);
  private readonly catalog = inject(PackCatalogService);
  private readonly opening = inject(PackOpeningService);
  private readonly sound = inject(CardwiseSoundService);
  private readonly typeResolver = inject(PokemonTypeResolverService);
  private readonly reward = inject(ArenaRewardService);
  readonly rules = inject(ArenaRulesService);

  availableCards: ArenaCard[] = [];
  selectedIds: string[] = this.storage.get<string[]>('cw_arena_team', []);
  match: ArenaMatch | null = null;
  settlement: ArenaSettlement | null = null;
  loading = false;
  message = '';
  searchTerm = '';
  rewardSetName = '';
  rewardDisplayName = '';
  rewardRolling = false;
  switchPickerOpen = false;
  private rewardAssignmentStarted = false;
  private rewardTimer: number | null = null;
  private rewardInterval: number | null = null;

  constructor() {
    this.refresh();
    void this.typeResolver.hydrateAlbum().then(() => this.refresh());
    const pendingRank = Number(this.storage.get<unknown>('cw_arena_bonus_pack_pending_rank', 0)) || 0;
    if (pendingRank > 0 && !this.reward.getPendingSet()) void this.assignPromotionReward();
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

  get visibleCards(): ArenaCard[] {
    const query = this.searchTerm.trim().toLocaleLowerCase('es');
    return query ? this.availableCards.filter(card => [card.name, card['setName'], card['rarity'], ...(card.types ?? [])].join(' ').toLocaleLowerCase('es').includes(query)) : this.availableCards;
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

  get enemyMoves() {
    return this.enemyCard ? this.rules.getMoves(this.enemyCard) : [];
  }

  get enemyStrongestMove() {
    return [...this.enemyMoves].sort((a, b) => b.damage - a.damage)[0] ?? null;
  }

  get availableSwitchCards(): Array<{ card: ArenaCard; index: number; hp: number }> {
    if (!this.match) return [];
    return this.match.team.map((card, index) => ({
      card, index, hp: this.match?.playerHpByIndex[index] ?? this.rules.getHp(card),
    })).filter(item => item.index !== this.match?.playerActiveIndex &&
      !this.match?.defeatedPlayerIndices.includes(item.index));
  }

  toggleSwitchPicker(): void {
    if (this.availableSwitchCards.length) this.switchPickerOpen = !this.switchPickerOpen;
  }

  switchTo(index: number): void {
    if (!this.match) return;
    this.match = this.battle.switchPlayer(index);
    this.switchPickerOpen = false;
    this.finishTurnIfNeeded();
  }

  refresh(): void {
    this.availableCards = this.album.getCards()
      .filter(card => !card.grade)
      .map(card => card as DigitalAlbumCard & ArenaCard)
      .filter(card => this.rules.isPokemon(card) && this.rules.getMoves(card).length > 0);
    this.selectedIds = this.selectedIds.filter(id => this.availableCards.some(card => card.copyId === id));
    this.storage.set('cw_arena_team', this.selectedIds);
  }

  toggleCard(card: ArenaCard): void {
    if (this.loading) return;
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
    this.rewardSetName = '';
    this.rewardDisplayName = '';
    this.rewardRolling = false;
    this.switchPickerOpen = false;
    this.searchTerm = '';
    this.rewardAssignmentStarted = false;
    try {
      await this.typeResolver.hydrateAlbum();
      this.refresh();
      const leagueIndex = this.battle.getLeagueIndex();
      const [team, generatedRivals] = await Promise.all([
        Promise.all(this.selectedCards.map(async card => {
          const resolved = await this.typeResolver.resolveCard(card as unknown as Record<string, unknown>);
          return { ...card, name: card.name || resolved.name || 'Pokémon', image: card.image || resolved.image || '', hp: card.hp ?? resolved.hp, attacks: Array.isArray(card.attacks) && card.attacks.length ? card.attacks : resolved.attacks, types: resolved.types, typeSource: resolved.typeSource, nameEn: resolved.nameEn, category: card.category || resolved.category };
        })),
        this.opponents.generate(leagueIndex),
      ]);
      const rivalCards = await Promise.all(generatedRivals.map(async card => {
        const resolved = await this.typeResolver.resolveCard(card as unknown as Record<string, unknown>);
        return { ...card, name: String(card.name ?? resolved.name ?? 'Pokémon rival'), image: card.image || resolved.image, hp: card.hp ?? resolved.hp, attacks: Array.isArray(card.attacks) && card.attacks.length ? card.attacks : resolved.attacks, types: resolved.types, typeSource: resolved.typeSource, nameEn: resolved.nameEn, category: card.category || resolved.category };
      }));
      this.match = this.battle.start(team, rivalCards);
    } catch (error) {
      this.message = error instanceof Error ? error.message : 'No se ha podido iniciar el combate.';
    } finally {
      this.loading = false;
    }
  }

  tactic(action: 'guard' | 'focus'): void {
    if (!this.match || this.match.phase !== 'battle') return;
    const updated = this.battle.performTactic(action);
    this.match = updated;
    this.finishTurnIfNeeded();
  }

  attack(index: number): void {
    if (!this.match || this.match.phase !== 'battle') return;
    this.sound.play('hit');
    this.match = this.battle.attack(index);
    this.finishTurnIfNeeded();
  }

  private finishTurnIfNeeded(): void {
    if (this.match?.phase !== 'result') return;
    this.settlement = this.battle.settle();
    if (this.settlement.packReward && !this.rewardAssignmentStarted) void this.assignPromotionReward();
  }

  get hasPendingPromotionReward(): boolean {
    return (Number(this.storage.get<unknown>('cw_arena_bonus_pack_pending_rank', 0)) || 0) > 0 && !this.reward.getPendingSet();
  }

  async assignPromotionReward(): Promise<void> {
    this.rewardAssignmentStarted = true;
    this.clearRewardTimers();
    this.rewardRolling = true;
    this.rewardDisplayName = 'Comprobando sobres disponibles…';
    try {
      const allSets = await firstValueFrom(this.catalog.getSets());
      const sets = await this.opening.validateCatalog(allSets);
      const chosen = this.reward.chooseSet(sets);
      if (!chosen || !this.reward.savePendingSet(chosen)) {
        this.rewardAssignmentStarted = false;
        this.rewardRolling = false;
        this.rewardDisplayName = '';
        this.message = 'La recompensa de ascenso se conserva, pero el catálogo todavía no ha validado una expansión disponible. Vuelve a intentarlo más tarde.';
        return;
      }
      this.storage.remove('cw_arena_bonus_pack_pending_rank');
      const candidates = sets.filter(set => Math.max(Number(set.cardCount?.official ?? 0), Number(set.cardCount?.total ?? 0)) >= 5);
      if (!candidates.length) { this.rewardSetName = chosen.name; return; }
      let index = 0;
      this.rewardDisplayName = candidates[0].name;
      this.rewardInterval = window.setInterval(() => {
        this.rewardDisplayName = candidates[index % candidates.length].name;
        index += 1;
      }, 180);
      this.rewardTimer = window.setTimeout(() => {
        this.clearRewardTimers();
        this.rewardRolling = false;
        this.rewardSetName = chosen.name;
        this.rewardDisplayName = chosen.name;
      }, 3200);
    } catch {
      this.clearRewardTimers();
      this.rewardAssignmentStarted = false;
      this.rewardRolling = false;
      this.rewardSetName = '';
      this.rewardDisplayName = '';
      this.message = 'No se ha podido validar la recompensa de ascenso. Se conserva para volver a intentarlo.';
    }
  }

  private clearRewardTimers(): void {
    if (this.rewardTimer !== null) window.clearTimeout(this.rewardTimer);
    if (this.rewardInterval !== null) window.clearInterval(this.rewardInterval);
    this.rewardTimer = null;
    this.rewardInterval = null;
  }

  ngOnDestroy(): void { this.clearRewardTimers(); }

  closeMatch(): void {
    this.clearRewardTimers();
    this.battle.clear();
    this.match = null;
    this.settlement = null;
    this.rewardSetName = '';
    this.rewardDisplayName = '';
    this.rewardRolling = false;
    this.switchPickerOpen = false;
    this.rewardAssignmentStarted = false;
    this.refresh();
  }
}
