import { Component, OnDestroy, OnInit, inject } from '@angular/core';
import { DigitalAlbumService } from '../album/digital-album.service';
import { DigitalAlbumCard } from '../album/digital-album.model';
import { DigitalEconomyService } from '../../core/services/digital-economy.service';
import { PackCatalogService } from './pack-catalog.service';
import { PackEconomyService } from './pack-economy.service';
import { PackOpeningService } from './pack-opening.service';
import { DailyWheelService, WheelPrize } from './daily-wheel.service';
import { ArenaRewardService } from '../arena/arena-reward.service';
import { TcgSetSummary } from './pack.model';
import { PackRevealStateService } from '../../core/services/pack-reveal-state.service';
import { CardwiseSoundService } from '../../core/services/cardwise-sound.service';
import { CardwiseStorageService } from '../../core/services/cardwise-storage.service';

@Component({
  selector: 'cw-packs-page',
  standalone: true,
  templateUrl: './packs.page.html',
  styleUrl: './packs.page.css',
})
export class PacksPage implements OnInit, OnDestroy {
  private readonly catalog = inject(PackCatalogService);
  private readonly opening = inject(PackOpeningService);
  private readonly packEconomy = inject(PackEconomyService);
  private readonly economy = inject(DigitalEconomyService);
  private readonly album = inject(DigitalAlbumService);
  private readonly wheel = inject(DailyWheelService);
  private readonly arenaReward = inject(ArenaRewardService);
  private readonly revealState = inject(PackRevealStateService);
  private readonly sound = inject(CardwiseSoundService);
  private readonly storage = inject(CardwiseStorageService);

  sets: TcgSetSummary[] = [];
  loading = true;
  validationProgress = 0;
  validationTotal = 0;
  openingPack = false;
  errorMessage = '';
  searchTerm = '';
  selectedSetId = 'all';
  sortMode: 'popular' | 'newest' | 'oldest' | 'name' = 'popular';
  page = 1;
  readonly pageSize = 18;
  statusMessage = '';
  openedCards: DigitalAlbumCard[] = [];
  openedSetName = 'CARDWISE';
  openedPackArtwork = '';
  openedSet: TcgSetSummary | null = null;
  packTearPending = false;
  revealIndex = 0;
  revealFlipped = false;
  revealComplete = false;
  wheelOpen = false;
  wheelSpinning = false;
  private wheelTimer: number | null = null;
  private wheelTickTimer: number | null = null;
  wheelRotation = 0;
  wheelPrize: WheelPrize | null = null;
  wheelMessage = '';
  pendingPurchase: TcgSetSummary | null = null;
  failedPurchase: { set: TcgSetSummary; currency: 'coins' | 'tickets' } | null = null;

  get filteredSets(): TcgSetSummary[] {
    const query = this.searchTerm.trim().toLocaleLowerCase('es');
    let result = this.sets.filter(set =>
      (!query || set.name.toLocaleLowerCase('es').includes(query) ||
        (set.serie?.name ?? '').toLocaleLowerCase('es').includes(query)) &&
      (this.selectedSetId === 'all' || set.id === this.selectedSetId),
    );
    if (this.sortMode === 'name') result = [...result].sort((a, b) => a.name.localeCompare(b.name, 'es'));
    else if (this.sortMode === 'oldest') result = [...result].sort((a, b) => (a.releaseDate ?? '').localeCompare(b.releaseDate ?? ''));
    else if (this.sortMode === 'newest') result = [...result].sort((a, b) => (b.releaseDate ?? '').localeCompare(a.releaseDate ?? ''));
    else {
      const popularOrder = [
        /prismatic evolutions/i, /151/i, /base set/i, /evolving skies/i, /crown zenith/i,
        /mega evolution/i, /celebrations/i, /destined rivals/i, /surging sparks/i,
        /paldean fates/i, /hidden fates/i, /shining fates/i, /team rocket/i,
        /jungle/i, /fossil/i, /evolutions/i, /lost origin/i, /fusion strike/i,
      ];
      const rank = (set: TcgSetSummary) => {
        const index = popularOrder.findIndex(pattern => pattern.test(set.name));
        return index < 0 ? 999 : index;
      };
      result = [...result].sort((a, b) => rank(a) - rank(b) ||
        (b.releaseDate ?? '').localeCompare(a.releaseDate ?? ''));
    }
    return result;
  }

  get visibleSets(): TcgSetSummary[] {
    const start = (this.page - 1) * this.pageSize;
    return this.filteredSets.slice(start, start + this.pageSize);
  }

  get pageCount(): number {
    return Math.max(1, Math.ceil(this.filteredSets.length / this.pageSize));
  }

  get freePacksRemaining(): number { return this.economy.getFreePacksRemaining(); }
  get tickets(): number { return this.economy.getTickets(); }
  get coins(): number { return this.economy.getCoins(); }
  get wheelPrizes(): readonly WheelPrize[] { return this.wheel.getPrizes(); }
  get wheelPackCredits(): number { return this.wheel.getPackCredits(); }
  get wheelAvailable(): boolean { return this.wheel.canSpin(); }

  ngOnInit(): void {
    this.loadCatalog();
  }

  retryCatalog(): void {
    this.opening.clearValidationCache();
    this.errorMessage = '';
    this.sets = [];
    this.loading = true;
    this.validationProgress = 0;
    this.validationTotal = 0;
    this.loadCatalog();
  }

  private loadCatalog(): void {
    this.catalog.getSets().subscribe({
      next: sets => { void this.loadValidatedSets(sets); },
      error: () => {
        this.errorMessage = 'No se ha podido cargar el catálogo de expansiones. Inténtalo de nuevo más tarde.';
        this.loading = false;
      },
    });
  }

  private async loadValidatedSets(sets: TcgSetSummary[]): Promise<void> {
    this.sets = [];
    try {
      const validated = await this.opening.validateCatalog(
        sets,
        (completed, total) => {
          this.validationProgress = completed;
          this.validationTotal = total;
        },
        set => {
          this.sets = [...this.sets, set].sort((a, b) => (b.releaseDate ?? '').localeCompare(a.releaseDate ?? ''));
        },
      );
      this.sets = validated;
      if (!this.sets.length) this.errorMessage = 'No hay expansiones con sobre y cinco cartas con imágenes verificables.';
    } catch {
      this.errorMessage = this.sets.length
        ? ''
        : 'No se ha podido validar el catálogo de sobres.';
    } finally { this.loading = false; }
  }

  packArtworkUrl(set: TcgSetSummary): string {
    return this.opening.getPackArtwork(set);
  }

  clearSearch(): void {
    this.searchTerm = '';
    this.page = 1;
  }

  updateSearch(event: Event): void {
    this.searchTerm = (event.target as HTMLInputElement).value;
    this.page = 1;
  }

  async openFreePack(): Promise<void> {
    if (this.openingPack || this.freePacksRemaining <= 0) return;
    this.openingPack = true;
    this.revealState.setLocked(true);
    this.statusMessage = '';
    await this.openAndSaveRandomPack('free');
  }

  async openSpecialPack(): Promise<void> {
    if (this.openingPack || this.wheelPackCredits <= 0) return;
    if (this.freePacksRemaining <= 0) {
      this.statusMessage = 'Has alcanzado el límite de tres sobres gratuitos de hoy. El sobre especial se conserva para mañana.';
      return;
    }
    this.openingPack = true;
    this.revealState.setLocked(true);
    this.statusMessage = '';
    await this.openAndSaveRandomPack('special');
  }

  private async openAndSaveRandomPack(kind: 'free' | 'special'): Promise<void> {
    const current = this.album.getCards();
    try {
      let pulls: DigitalAlbumCard[];
      if (kind === 'special') {
        const pending = this.arenaReward.getPendingSet();
        const pendingRank = Number(this.storage.get<unknown>('cw_arena_bonus_pack_pending_rank', 0)) || 0;
        if (pendingRank > 0 && !pending) throw new Error('Tu recompensa de ascenso está pendiente de validación. Entra en Arena para completar la selección antes de abrir el sobre.');
        const selected = pending ? this.sets.find(set => set.id === pending.id) : undefined;
        if (pending) {
          if (selected) {
            try {
              pulls = await this.opening.openSet(selected);
            } catch {
              const sameTier = this.arenaReward.getFallbackSets(this.sets, selected.id);
              if (!sameTier.length) throw new Error('El sobre de ascenso todavía no tiene una expansión válida de su misma categoría. Tu recompensa se conserva para volver a intentarlo.');
              pulls = await this.opening.openRandom(sameTier);
            }
          } else {
            const sameTier = this.arenaReward.getFallbackSets(this.sets);
            if (!sameTier.length) throw new Error('No hay expansiones verificadas de la categoría de tu recompensa. El sobre se conserva para volver a intentarlo.');
            pulls = await this.opening.openRandom(sameTier);
          }
        } else {
          pulls = await this.opening.openRandom(this.sets);
        }
      } else {
        pulls = await this.opening.openRandom(this.sets);
      }
      this.markNewCards(pulls, current);
      if (!this.album.saveCards([...current, ...pulls])) throw new Error('No se pudo guardar el contenido en el álbum.');
      if (kind === 'free' && !this.economy.registerFreePackOpening()) {
        this.album.saveCards(current);
        throw new Error('No se pudo registrar el sobre gratuito.');
      }
      if (kind === 'special') {
        if (!this.economy.registerFreePackOpening()) {
          this.album.saveCards(current);
          throw new Error('Has alcanzado el límite de tres sobres gratuitos de hoy. El sobre especial se conserva para mañana.');
        }
        if (!this.wheel.consumePackCredit()) {
          this.economy.rollbackFreePackOpening();
          this.album.saveCards(current);
          throw new Error('No se pudo consumir el crédito del sobre especial.');
        }
      }
      if (kind === 'special') {
        this.arenaReward.clearPendingSet();
        this.storage.remove('cw_arena_bonus_pack_pending_rank');
      }
      this.startReveal(pulls);
      this.statusMessage = kind === 'special'
        ? '¡Sobre especial abierto! Las cinco cartas se han añadido a tu álbum.'
        : '¡Sobre abierto! Las cinco cartas se han añadido a tu álbum.';
    } catch (error) {
      this.revealState.setLocked(false);
      this.statusMessage = error instanceof Error ? error.message : 'No se ha podido abrir el sobre.';
    } finally {
      this.openingPack = false;
    }
  }

  openPaidPack(set: TcgSetSummary): void {
    if (this.openingPack) return;
    this.failedPurchase = null;
    this.pendingPurchase = set;
  }

  cancelPaidPack(): void {
    this.pendingPurchase = null;
  }

  retryFailedPack(): void {
    const failed = this.failedPurchase;
    if (!failed || this.openingPack) return;
    this.failedPurchase = null;
    this.statusMessage = '';
    void this.completePaidPack(failed.set, failed.currency);
  }

  clearStatusMessage(): void {
    this.statusMessage = '';
  }

  async confirmPaidPack(currency: 'coins' | 'tickets'): Promise<void> {
    const set = this.pendingPurchase;
    if (!set || this.openingPack) return;
    this.pendingPurchase = null;
    await this.completePaidPack(set, currency);
  }

  private async completePaidPack(set: TcgSetSummary, currency: 'coins' | 'tickets'): Promise<void> {
    if (this.openingPack) return;
    const price = this.packEconomy.getPrice(set);
    const amount = currency === 'coins' ? price.coins : price.tickets;
    const paid = currency === 'coins' ? this.economy.spendCoins(amount) : this.economy.spendTickets(amount);
    if (!paid) {
      this.statusMessage = currency === 'coins' ? 'No tienes monedas suficientes.' : 'No tienes tickets suficientes.';
      return;
    }
    this.openingPack = true;
    this.revealState.setLocked(true);
    this.statusMessage = '';
    try {
      const pulls = await this.opening.openSet(set);
      const current = this.album.getCards();
      this.markNewCards(pulls, current);
      if (!this.album.saveCards([...current, ...pulls])) throw new Error('No se pudo guardar el contenido en el álbum.');
      this.failedPurchase = null;
      this.startReveal(pulls);
      this.statusMessage = `¡Sobre de ${set.name} abierto! Las cinco cartas se han añadido a tu álbum.`;
    } catch (error) {
      if (currency === 'coins') this.economy.addCoins(amount);
      else this.economy.addTickets(amount);
      this.revealState.setLocked(false);
      this.failedPurchase = { set, currency };
      this.statusMessage = (error instanceof Error ? error.message : 'No se ha podido abrir el sobre.') + ' Se ha devuelto el pago.';
    } finally {
      this.openingPack = false;
    }
  }

  ngOnDestroy(): void {
    if (this.wheelTimer !== null) window.clearTimeout(this.wheelTimer);
    if (this.wheelTickTimer !== null) window.clearInterval(this.wheelTickTimer);
    this.wheelTickTimer = null;
    this.wheelTimer = null;
    this.revealState.setLocked(false);
  }

  private markNewCards(cards: DigitalAlbumCard[], existing: DigitalAlbumCard[]): void {
    const seen = new Set(existing.map(card => card.cardId));
    for (const card of cards) {
      card['isNew'] = !seen.has(card.cardId);
      seen.add(card.cardId);
    }
  }

  private startReveal(cards: DigitalAlbumCard[]): void {
    this.sound.play('open');
    this.revealState.setLocked(true);
    this.openedCards = cards;
    const set = this.sets.find(item => item.id === cards[0]?.setId);
    this.openedSetName = cards[0]?.setName || set?.name || 'CARDWISE';
    this.openedPackArtwork = set ? this.opening.getPackArtwork(set) : '';
    this.openedSet = set ?? null;
    this.packTearPending = true;
    this.revealIndex = 0;
    this.revealFlipped = false;
    this.revealComplete = false;
  }

  flipRevealCard(): void {
    if (this.openedCards.length && !this.revealComplete && !this.revealFlipped) {
      this.revealFlipped = true;
      this.sound.play('flip');
    }
  }

  nextRevealCard(): void {
    if (!this.revealFlipped) {
      this.revealFlipped = true;
      this.sound.play('flip');
      return;
    }
    if (this.revealIndex >= this.openedCards.length - 1) {
      this.revealComplete = true;
      return;
    }
    this.revealIndex += 1;
    this.revealFlipped = false;
  }

  tearPack(): void {
    this.packTearPending = false;
  }

  revealAll(): void {
    this.packTearPending = false;
    this.revealComplete = true;
  }

  openAnotherPack(): void {
    const set = this.openedSet;
    this.closeReveal();
    if (set) this.openPaidPack(set);
    else this.statusMessage = 'No se ha podido recuperar la expansión del último sobre.';
  }

  closeReveal(): void {
    this.revealState.setLocked(false);
    this.openedCards = [];
    this.openedPackArtwork = '';
    this.openedSet = null;
    this.openedSetName = 'CARDWISE';
    this.packTearPending = false;
    this.revealComplete = false;
    this.revealFlipped = false;
    this.revealIndex = 0;
  }

  updateSetFilter(event: Event): void {
    this.selectedSetId = (event.target as HTMLSelectElement).value;
    this.page = 1;
  }

  updateSort(event: Event): void {
    this.sortMode = (event.target as HTMLSelectElement).value as typeof this.sortMode;
    this.page = 1;
  }

  previousPage(): void { this.page = Math.max(1, this.page - 1); }
  nextPage(): void { this.page = Math.min(this.pageCount, this.page + 1); }

  openWheel(): void {
    this.wheelOpen = true;
    this.wheelPrize = null;
    this.wheelMessage = this.wheelAvailable ? 'Tu premio te espera.' : 'Ya has girado hoy. Vuelve mañana.';
    this.wheelRotation = 0;
  }

  closeWheel(): void {
    if (!this.wheelSpinning) this.wheelOpen = false;
  }

  spinWheel(): void {
    if (this.wheelSpinning || !this.wheelAvailable) return;
    const draw = this.wheel.draw();
    if (!draw) return;
    this.wheelSpinning = true;
    this.wheelPrize = null;
    if (this.wheelTickTimer !== null) window.clearInterval(this.wheelTickTimer);
    this.wheelTickTimer = window.setInterval(() => this.sound.play('tick'), 220);
    this.wheelRotation = 360 * 7 - (360 / this.wheelPrizes.length) * draw.index - (360 / this.wheelPrizes.length / 2);
    this.wheelTimer = window.setTimeout(() => {
      this.wheelTimer = null;
      if (this.wheelTickTimer !== null) window.clearInterval(this.wheelTickTimer);
      this.wheelTickTimer = null;
      if (this.wheel.claim(draw.prize)) {
        this.wheelPrize = draw.prize;
        this.sound.play('wheel-win');
        this.wheelMessage = draw.prize.packs
          ? 'Has ganado un sobre especial.'
          : `Has conseguido ${draw.prize.tickets?.toLocaleString('es-ES')} tickets.`;
      } else {
        this.wheelMessage = 'No se ha podido guardar el premio.';
      }
      this.wheelSpinning = false;
    }, 5300);
  }

  packPrice(set: TcgSetSummary): string {
    return this.packEconomy.getPrice(set).coins.toLocaleString('es-ES');
  }

  packTicketPrice(set: TcgSetSummary): string {
    return this.packEconomy.getPrice(set).tickets.toLocaleString('es-ES');
  }
}
