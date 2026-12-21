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
    return query
      ? this.sets.filter(set =>
          set.name.toLocaleLowerCase('es').includes(query) ||
          (set.serie?.name ?? '').toLocaleLowerCase('es').includes(query),
        )
      : this.sets;
  }

  get freePacksRemaining(): number {
    return this.economy.getFreePacksRemaining();
  }

  get tickets(): number {
    return this.economy.getTickets();
  }

  get coins(): number {
    return this.economy.getCoins();
  }

  ngOnInit(): void {
    this.catalog.getSets().subscribe({
      next: sets => {
        this.sets = [...sets].sort((a, b) =>
          (b.releaseDate ?? '').localeCompare(a.releaseDate ?? ''),
        );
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
    try {
      const pulls = await this.opening.openRandom(this.sets);
      const current = this.album.getCards();
      if (!this.album.saveCards([...current, ...pulls])) throw new Error('No se pudo guardar el contenido en el álbum.');
      if (!this.economy.registerFreePackOpening()) {
        this.album.saveCards(current);
        throw new Error('No se pudo registrar el sobre gratuito. Inténtalo de nuevo.');
      }
      this.openedCards = pulls;
      this.statusMessage = '¡Sobre abierto! Las cinco cartas se han añadido a tu álbum.';
    } catch (error) {
      this.statusMessage = error instanceof Error ? error.message : 'No se ha podido abrir el sobre.';
    } finally {
      this.openingPack = false;
    }
  }

  async openSpecialPack(): Promise<void> {\n    if (this.openingPack || this.specialPackCredits <= 0) return;\n    this.openingPack = true;\n    this.statusMessage = '';\n    try {\n      const pulls = await this.opening.openRandom(this.sets);\n      const current = this.album.getCards();\n      if (!this.album.saveCards([...current, ...pulls])) throw new Error('No se pudo guardar el contenido en el álbum.');\n      if (!this.economy.consumeWheelPackCredit()) {\n        this.album.saveCards(current);\n        throw new Error('No se pudo consumir el crédito del sobre especial.');\n      }\n      this.openedCards = pulls;\n      this.statusMessage = '¡Sobre especial abierto! Las cinco cartas se han añadido a tu álbum.';\n    } catch (error) {\n      this.statusMessage = error instanceof Error ? error.message : 'No se ha podido abrir el sobre especial.';\n    } finally {\n      this.openingPack = false;\n    }\n  }\n\n  async openPaidPack(set: TcgSetSummary, currency: 'coins' | 'tickets'): Promise<void> {
    if (this.openingPack) return;
    const price = this.packEconomy.getPrice(set);
    const amount = currency === 'coins' ? price.coins : price.tickets;
    const paid = currency === 'coins'
      ? this.economy.spendCoins(amount)
      : this.economy.spendTickets(amount);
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

  openWheel(): void {\n    this.wheelOpen = true;\n    this.wheelPrize = null;\n    this.wheelMessage = this.wheelAvailable ? 'Tu premio te espera.' : 'Ya has girado hoy. Vuelve mañana.';\n    this.wheelRotation = 0;\n  }\n\n  closeWheel(): void {\n    if (!this.wheelSpinning) this.wheelOpen = false;\n  }\n\n  spinWheel(): void {\n    if (this.wheelSpinning || !this.wheelAvailable) return;\n    const draw = this.wheel.draw();\n    if (!draw) return;\n    this.wheelSpinning = true;\n    this.wheelPrize = null;\n    this.wheelRotation = 360 * 7 - (360 / this.wheelPrizes.length) * draw.index - (360 / this.wheelPrizes.length / 2);\n    window.setTimeout(() => {\n      if (this.wheel.claim(draw.prize)) {\n        this.wheelPrize = draw.prize;\n        this.wheelMessage = draw.prize.packs ? 'Has ganado un sobre especial.' : `Has conseguido ${draw.prize.tickets?.toLocaleString('es-ES')} tickets.`;\n      } else {\n        this.wheelMessage = 'No se ha podido guardar el premio. Inténtalo de nuevo.';\n      }\n      this.wheelSpinning = false;\n    }, 5300);\n  }\n\n  async openWheelPack(): Promise<void> {\n    if (this.openingPack || this.wheelPackCredits <= 0 || this.freePacksRemaining <= 0) return;\n    this.openingPack = true;\n    this.statusMessage = '';\n    const current = this.album.getCards();\n    try {\n      const pulls = await this.opening.openRandom(this.sets);\n      if (!this.album.saveCards([...current, ...pulls])) throw new Error('No se pudo guardar el contenido en el álbum.');\n      if (!this.economy.registerFreePackOpening()) { this.album.saveCards(current); throw new Error('No se pudo registrar el sobre de premio.'); }\n      if (!this.wheel.consumePackCredit()) { this.album.saveCards(current); throw new Error('No se pudo consumir el crédito de sobre.'); }\n      this.openedCards = pulls;\n      this.statusMessage = '¡Sobre de la ruleta abierto! Las cinco cartas se han añadido a tu álbum.';\n    } catch (error) {\n      this.statusMessage = error instanceof Error ? error.message : 'No se ha podido abrir el sobre de premio.';\n    } finally { this.openingPack = false; }\n  }\n\n  packPrice(set: TcgSetSummary): string {
    return this.packEconomy.getPrice(set).coins.toLocaleString('es-ES');
  }

  packTicketPrice(set: TcgSetSummary): string {
    return this.packEconomy.getPrice(set).tickets.toLocaleString('es-ES');
  }

  trackBySet(_index: number, set: TcgSetSummary): string {
    return set.id;
  }
}
