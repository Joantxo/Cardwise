import { Component, OnDestroy, inject } from '@angular/core';
import { DigitalAlbumService } from '../album/digital-album.service';
import { DigitalAlbumCard } from '../album/digital-album.model';
import { DigitalEconomyService } from '../../core/services/digital-economy.service';
import { GradingCard, GradingResult } from './grading-card.model';
import { GradingRulesService } from './grading-rules.service';
import { GradingValuationService } from './grading-valuation.service';

@Component({
  selector: 'cw-grading-page',
  standalone: true,
  templateUrl: './grading.page.html',
  styleUrl: './grading.page.css',
})
export class GradingPage implements OnDestroy {
  readonly gradingRules = inject(GradingRulesService);
  private readonly album = inject(DigitalAlbumService);
  private readonly economy = inject(DigitalEconomyService);
  readonly valuation = inject(GradingValuationService);

  cards: GradingCard[] = [];
  quota = this.gradingRules.getDailyQuota();
  selected: GradingCard | null = null;
  result: GradingResult | null = null;
  message = '';
  slabVisible = false;
  slabBack = false;
  scanning = false;
  paymentChoiceOpen = false;
  scanStage = 0;
  sellConfirmation = false;
  pendingCurrency: 'coins' | 'tickets' | null = null;
  page = 1;
  readonly pageSize = 12;
  private scanTimer: ReturnType<typeof setInterval> | null = null;
  readonly qrRows = [
    '1111111001011111111','1000001011010000001','1011101010010111011',
    '1011101001110111011','1011101011010111011','1000001010110000001',
    '1111111010101111111','0000000011010000000','1101011100101110101',
    '0110110011110011010','1011101110011101011','0010010101110010100',
    '1111111001010110111','1000001011101011001','1011101010111110101',
    '1011101001000011101','1011101011011010111','1000001010010110001',
    '1111111011101101111',
  ];

  constructor() {
    this.refresh();
  }

  get pendingCards(): GradingCard[] {
    return this.cards.filter(card => !card.grade);
  }

  get visiblePendingCards(): GradingCard[] {
    const start = (this.page - 1) * this.pageSize;
    return this.pendingCards.slice(start, start + this.pageSize);
  }

  get pendingPageCount(): number {
    return Math.max(1, Math.ceil(this.pendingCards.length / this.pageSize));
  }

  get gradedCards(): GradingCard[] {
    return this.cards.filter(card => Boolean(card.grade));
  }

  get cost(): number {
    return this.selected
      ? this.gradingRules.getGradingCost(this.valuation.getBaseValue(this.selected))
      : 0;
  }

  get tickets(): number {
    return this.cost * 5;
  }

  refresh(): void {
    this.cards = this.album.getCards() as GradingCard[];
    this.quota = this.gradingRules.getDailyQuota();
  }

  choose(card: GradingCard): void {
    this.selected = card;
    this.result = null;
    this.message = '';
    this.slabVisible = false;
    this.slabBack = false;
    this.sellConfirmation = false;
  }

  openPaymentChoice(): void {
    if (this.selected && !this.scanning) this.paymentChoiceOpen = true;
  }

  cancelPaymentChoice(): void {
    this.paymentChoiceOpen = false;
  }

  choosePayment(currency: 'coins' | 'tickets'): void {
    this.paymentChoiceOpen = false;
    this.grade(currency);
  }

  requestGrade(currency: 'coins' | 'tickets'): void {
    if (!this.selected || this.scanning) return;
    this.pendingCurrency = currency;
  }

  cancelGrade(): void {
    this.pendingCurrency = null;
  }

  confirmGrade(): void {
    const currency = this.pendingCurrency;
    if (!currency) return;
    this.pendingCurrency = null;
    this.grade(currency);
  }

  grade(currency: 'coins' | 'tickets'): void {
    if (!this.selected || this.scanning) return;
    this.refresh();
    if (this.quota.remaining <= 0) {
      this.message = 'Has alcanzado el límite de tres graduaciones de hoy.';
      return;
    }
    const amount = currency === 'coins' ? this.cost : this.tickets;
    const affordable = currency === 'coins' ? this.economy.getCoins() >= amount : this.economy.getTickets() >= amount;
    if (!affordable) {
      this.message = currency === 'coins' ? 'No tienes monedas suficientes.' : 'No tienes tickets suficientes.';
      return;
    }
    this.paymentChoiceOpen = false;
    this.scanning = true;
    this.scanStage = 0;
    this.message = '';
    this.scanTimer = setInterval(() => {
      this.scanStage += 1;
      if (this.scanStage >= 4) {
        this.stopScan();
        this.completeGrade(currency);
      }
    }, 850);
  }

  private completeGrade(currency: 'coins' | 'tickets'): void {
    if (!this.selected) return;
    this.refresh();
    if (this.quota.remaining <= 0) {
      this.message = 'Has alcanzado el límite de tres graduaciones de hoy.';
      return;
    }
    const card = this.cards.find(item => item.copyId === this.selected?.copyId);
    if (!card || Boolean(card.grade) !== Boolean(this.selected.grade)) {
      this.message = 'La carta ha cambiado en el álbum. Actualiza la selección.';
      return;
    }
    const amount = currency === 'coins' ? this.cost : this.tickets;
    const paid = currency === 'coins'
      ? this.economy.spendCoins(amount)
      : this.economy.spendTickets(amount);
    if (!paid) {
      this.message = currency === 'coins'
        ? 'No tienes monedas suficientes.'
        : 'No tienes tickets suficientes.';
      return;
    }
    const graded = this.gradingRules.applyGrade(card, this.valuation.getBaseValue(card));
    const updated = graded
      ? this.cards.map(item => item.copyId === graded.card.copyId ? graded.card : item)
      : this.cards;
    if (!graded || !this.album.saveCards(updated as unknown as import('../album/digital-album.model').DigitalAlbumCard[])) {
      if (graded) this.gradingRules.restoreDailyQuota();
      if (currency === 'coins') this.economy.addCoins(amount);
      else this.economy.addTickets(amount);
      this.message = 'No se pudo completar el grading. No se ha cobrado el servicio.';
      this.refresh();
      return;
    }
    this.result = graded;
    this.selected = graded.card;
    this.slabVisible = true;
    this.slabBack = false;
    this.message = '';
    this.refresh();
  }

  formatDate(value?: string | null): string {
    if (!value) return 'Fecha no disponible';
    const date = new Date(value);
    return Number.isNaN(date.getTime())
      ? 'Fecha no disponible'
      : new Intl.DateTimeFormat('es-ES', { dateStyle: 'medium' }).format(date);
  }

  toggleSlab(): void {
    this.slabVisible = !this.slabVisible;
    this.slabBack = false;
  }

  flipSlab(): void {
    this.slabBack = !this.slabBack;
  }

  cancelSell(): void {
    this.sellConfirmation = false;
  }

  sellSelected(): void {
    if (!this.selected?.grade) return;
    const sold = this.album.sellGradedCard(this.selected.copyId);
    if (!sold.success) {
      this.message = 'No se ha podido vender la carta certificada.';
      return;
    }
    this.message = `Carta vendida: has conseguido ${sold.earned.toLocaleString('es-ES')} tickets.`;
    this.selected = null;
    this.result = null;
    this.sellConfirmation = false;
    this.slabVisible = false;
    this.refresh();
  }

  private stopScan(): void {
    if (this.scanTimer !== null) clearInterval(this.scanTimer);
    this.scanTimer = null;
    this.scanning = false;
  }

  ngOnDestroy(): void {
    this.stopScan();
  }

  closeResult(): void {
    this.paymentChoiceOpen = false;
    this.result = null;
    this.sellConfirmation = false;
    this.selected = null;
    this.slabVisible = false;
    this.slabBack = false;
    this.refresh();
  }
}
