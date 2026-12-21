import { Component, OnInit, inject } from '@angular/core';
import { DigitalAlbumService } from '../album/digital-album.service';
import { DigitalEconomyService } from '../../core/services/digital-economy.service';
import { PackCatalogService } from './pack-catalog.service';
import { PackEconomyService } from './pack-economy.service';
import { PackOpeningService } from './pack-opening.service';
import { DailyWheelService, WheelPrize } from './daily-wheel.service';
import { TcgSetSummary } from './pack.model';

@Component({
  selector: 'cw-packs-page',
  standalone: true,
  templateUrl: './packs.page.html',
  styleUrl: './packs.page.css',
})
export class PacksPage implements OnInit {
  private readonly catalog = inject(PackCatalogService);
  private readonly opening = inject(PackOpeningService);
  private readonly packEconomy = inject(PackEconomyService);
  private readonly economy = inject(DigitalEconomyService);
  private readonly album = inject(DigitalAlbumService);
  private readonly wheel = inject(DailyWheelService);

  sets: TcgSetSummary[] = [];
  loading = true;
  openingPack = false;
  errorMessage = '';
  searchTerm = '';
  statusMessage = '';
  openedCards: Array<{ name: string; image?: string; rarity?: string }> = [];
  wheelOpen = false;
  wheelSpinning = false;
  wheelRotation = 0;
  wheelPrize: WheelPrize | null = null;
  wheelMessage = '';

  get visibleSets(): TcgSetSummary[] {
    const query = this.searchTerm.trim().toLocaleLowerCase('es');
    return query ? this.sets.filter(set =>
      set.name.toLocaleLowerCase('es').includes(query) ||
      (set.serie?.name ?? '').toLocaleLowerCase('es').includes(query),
    ) : this.sets;
  }

  get freePacksRemaining(): number { return this.economy.getFreePacksRemaining(); }
  get tickets(): number { return this.economy.getTickets(); }
  get coins(): number { return this.economy.getCoins(); }
  get wheelPrizes(): readonly WheelPrize[] { return this.wheel.getPrizes(); }
  get wheelPackCredits(): number { return this.wheel.getPackCredits(); }
  get wheelAvailable(): boolean { return this.wheel.canSpin(); }

  ngOnInit(): void {
    this.catalog.getSets().subscribe({
      next: sets => {
        this.sets = [...sets].sort((a, b) => (b.releaseDate ?? '').localeCompare(a.releaseDate ?? ''));
        this.loading = false;
      },
      error: () => {
        this.errorMessage = 'No se ha podido cargar el catálogo de expansiones. Inténtalo de nuevo más tarde.';
        this.loading = false;
      },
    });
  }

  updateSearch(event: Event): void {
    this.searchTerm = (event.target as HTMLInputElement).value;
  }

  async openFreePack(): Promise<void> {
    if (this.openingPack || this.freePacksRemaining <= 0) return;
    this.openingPack = true;
    this.statusMessage = '';
    await this.openAndSaveRandomPack('free');
  }

  async openSpecialPack(): Promise<void> {
    if (this.openingPack || this.wheelPackCredits <= 0 || this.freePacksRemaining <= 0) return;
    this.openingPack = true;
    this.statusMessage = '';
    await this.openAndSaveRandomPack('special');
  }

  private async openAndSaveRandomPack(kind: 'free' | 'special'): Promise<void> {
    const current = this.album.getCards();
    try {
      const pulls = await this.opening.openRandom(this.sets);
      if (!this.album.saveCards([...current, ...pulls])) throw new Error('No se pudo guardar el contenido en el álbum.');
      if (!this.economy.registerFreePackOpening()) {
        this.album.saveCards(current);
        throw new Error('No se pudo registrar el sobre gratuito.');
      }
      if (kind === 'special' && !this.wheel.consumePackCredit()) {
        this.album.saveCards(current);
        throw new Error('No se pudo consumir el crédito del sobre especial.');
      }
      this.openedCards = pulls;
      this.statusMessage = kind === 'special'
        ? '¡Sobre especial abierto! Las cinco cartas se han añadido a tu álbum.'
        : '¡Sobre abierto! Las cinco cartas se han añadido a tu álbum.';
    } catch (error) {
      this.statusMessage = error instanceof Error ? error.message : 'No se ha podido abrir el sobre.';
    } finally {
      this.openingPack = false;
    }
  }

  async openPaidPack(set: TcgSetSummary, currency: 'coins' | 'tickets'): Promise<void> {
    if (this.openingPack) return;
    const price = this.packEconomy.getPrice(set);
    const amount = currency === 'coins' ? price.coins : price.tickets;
    const paid = currency === 'coins' ? this.economy.spendCoins(amount) : this.economy.spendTickets(amount);
    if (!paid) {
      this.statusMessage = currency === 'coins' ? 'No tienes monedas suficientes.' : 'No tienes tickets suficientes.';
      return;
    }
    this.openingPack = true;
    this.statusMessage = '';
    try {
      const pulls = await this.opening.openSet(set);
      const current = this.album.getCards();
      if (!this.album.saveCards([...current, ...pulls])) throw new Error('No se pudo guardar el contenido en el álbum.');
      this.openedCards = pulls;
      this.statusMessage = `¡Sobre de ${set.name} abierto! Las cinco cartas se han añadido a tu álbum.`;
    } catch (error) {
      if (currency === 'coins') this.economy.addCoins(amount);
      else this.economy.addTickets(amount);
      this.statusMessage = error instanceof Error ? error.message : 'No se ha podido abrir el sobre. Se ha devuelto el pago.';
    } finally {
      this.openingPack = false;
    }
  }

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
    this.wheelRotation = 360 * 7 - (360 / this.wheelPrizes.length) * draw.index - (360 / this.wheelPrizes.length / 2);
    window.setTimeout(() => {
      if (this.wheel.claim(draw.prize)) {
        this.wheelPrize = draw.prize;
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
