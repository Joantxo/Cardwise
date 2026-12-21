import { Component, inject } from '@angular/core';
import { PhysicalCollectionCard, PhysicalCollectionSummary, PhysicalCollectionTransaction } from './physical-collection.model';
import { PhysicalCollectionService } from './physical-collection.service';
import { CurrencyRateService } from '../../core/services/currency-rate.service';

@Component({
  selector: 'cw-album-page',
  standalone: true,
  templateUrl: './album.page.html',
  styleUrl: './album.page.css',
})
export class AlbumPage {
  private readonly collection = inject(PhysicalCollectionService);
  private readonly currency = inject(CurrencyRateService);
  cards: PhysicalCollectionCard[] = [];
  summary: PhysicalCollectionSummary = this.collection.getSummary([]);
  searchTerm = '';
  editingId: string | null = null;
  selectedId: string | null = null;
  transactionType: 'purchase' | 'sale' | null = null;
  transactionAmount = '';
  transactionQuantity = '1';
  transactionDate = this.today();
  transactionMessage = '';
  editDraft: Partial<PhysicalCollectionCard> = {};

  constructor() {
    this.refresh();
    void this.currency.refreshIfStale().then(() => this.refresh());
  }

  get selectedCard(): PhysicalCollectionCard | null {
    return this.cards.find(card => card.id === this.selectedId) ?? null;
  }

  get selectedTransactions(): PhysicalCollectionTransaction[] {
    return this.selectedId ? this.collection.getTransactions(this.selectedId) : [];
  }

  get visibleCards(): PhysicalCollectionCard[] {
    const query = this.searchTerm.trim().toLocaleLowerCase('es');
    return query ? this.cards.filter(card =>
      [card.name, card.set, card.number, card.language, card.variant, card.game]
        .join(' ').toLocaleLowerCase('es').includes(query),
    ) : this.cards;
  }

  refresh(): void {
    this.cards = this.collection.getCards();
    this.summary = this.collection.getSummary(this.cards);
  }

  formatEuro(value: unknown): string {
    const amount = Number(value);
    return Number.isFinite(amount) && amount > 0
      ? new Intl.NumberFormat('es-ES', { style: 'currency', currency: 'EUR' }).format(amount)
      : 'Sin registrar';
  }

  pregradingLabel(value: unknown): string {
    const grade = Number(value);
    return value !== undefined && value !== null && value !== '' && Number.isFinite(grade)
      ? `${grade.toFixed(1)}/10`
      : 'Sin dato';
  }

  psa10Label(card: PhysicalCollectionCard): string {
    const amount = Number(card.psa10Price);
    return Number.isFinite(amount) && amount > 0
      ? `${amount.toLocaleString('es-ES')} ${card.psa10Currency || 'USD'}`
      : 'Sin dato';
  }

  price(card: PhysicalCollectionCard): string {
    const value = this.collection.getPriceEur(card);
    return value === null
      ? 'Precio no disponible'
      : new Intl.NumberFormat('es-ES', { style: 'currency', currency: 'EUR' }).format(value);
  }

  imageUrl(value: string): string {
    if (!value) return '';
    const hasExtension = /\.(png|jpe?g|webp)(?:[?#]|$)/i.test(value);
    return hasExtension ? value : value.replace(/\/$/, '') + '/high.png';
  }

  quantity(card: PhysicalCollectionCard): number {
    return Math.max(1, Number(card.quantity) || 1);
  }

  adjustQuantity(card: PhysicalCollectionCard, delta: number): void {
    const next = this.quantity(card) + delta;
    if (next < 1) return;
    if (this.collection.updateQuantity(card.id, next)) this.refresh();
  }

  openDetails(card: PhysicalCollectionCard): void {
    this.selectedId = card.id;
    this.transactionType = null;
    this.transactionMessage = '';
  }

  closeDetails(): void {
    this.selectedId = null;
    this.transactionType = null;
    this.transactionMessage = '';
  }

  edit(card: PhysicalCollectionCard): void {
    this.selectedId = card.id;
    this.editingId = card.id;
    this.editDraft = { ...card };
  }

  cancelEdit(): void {
    this.editingId = null;
    this.editDraft = {};
  }

  setMarketPrice(value: string): void {
    this.editDraft.marketPrice = value.trim() === '' ? '' : Number(value);
  }

  saveEdit(): void {
    if (!this.editingId) return;
    const name = String(this.editDraft.name ?? '').trim();
    if (!name) return;
    const cards = this.collection.getCards();
    const index = cards.findIndex(card => card.id === this.editingId);
    if (index < 0) return;
    const priceValue = this.editDraft.marketPrice;
    const numericPrice = priceValue === '' || priceValue === null || priceValue === undefined
      ? ''
      : Number(priceValue);
    const purchasePrice = this.editDraft.purchasePrice === '' || this.editDraft.purchasePrice === null || this.editDraft.purchasePrice === undefined ? '' : Number(this.editDraft.purchasePrice);
    const estimatedValue = this.editDraft.estimatedValue === '' || this.editDraft.estimatedValue === null || this.editDraft.estimatedValue === undefined ? '' : Number(this.editDraft.estimatedValue);
    const referencePrice = this.editDraft.referencePrice === '' || this.editDraft.referencePrice === null || this.editDraft.referencePrice === undefined ? '' : Number(this.editDraft.referencePrice);
    if ([numericPrice, purchasePrice, estimatedValue, referencePrice].some(value => value !== '' && (!Number.isFinite(Number(value)) || Number(value) < 0))) return;
    cards[index] = {
      ...cards[index],
      name,
      set: String(this.editDraft.set ?? '').trim(),
      number: String(this.editDraft.number ?? '').trim(),
      language: String(this.editDraft.language ?? '').trim(),
      variant: String(this.editDraft.variant ?? '').trim(),
      condition: String(this.editDraft.condition ?? '').trim(),
      notes: String(this.editDraft.notes ?? '').trim(),
      purchasePrice,
      estimatedValue,
      purchaseDate: String(this.editDraft.purchaseDate ?? '').trim(),
      location: String(this.editDraft.location ?? '').trim(),
      referencePrice,
      referenceCurrency: String(this.editDraft.referenceCurrency ?? 'EUR').toUpperCase(),
      referenceSource: String(this.editDraft.referenceSource ?? '').trim(),
      referenceLanguage: String(this.editDraft.referenceLanguage ?? '').trim(),
      marketPrice: numericPrice,
      marketCurrency: String(this.editDraft.marketCurrency ?? 'EUR').toUpperCase(),
      marketLanguage: String(this.editDraft.marketLanguage ?? cards[index].language ?? '').trim(),
      marketSource: numericPrice === '' ? (cards[index].marketSource || 'Sin cotización') : 'Edición manual',
      marketUpdated: numericPrice === '' ? cards[index].marketUpdated : new Date().toISOString(),
    };
    if (this.collection.saveCards(cards)) {
      this.cancelEdit();
      this.refresh();
    }
  }

  remove(card: PhysicalCollectionCard): void {
    if (!window.confirm(`¿Eliminar «${card.name}» de Mi álbum? Esta acción no se puede deshacer.`)) return;
    if (this.collection.removeCard(card.id)) {
      if (this.selectedId === card.id) this.closeDetails();
      this.refresh();
    }
  }

  startTransaction(type: 'purchase' | 'sale'): void {
    this.transactionType = type;
    this.transactionAmount = '';
    this.transactionQuantity = '1';
    this.transactionDate = this.today();
    this.transactionMessage = '';
  }

  saveTransaction(): void {
    if (!this.selectedId || !this.transactionType) return;
    const amount = Number(this.transactionAmount);
    const quantity = Number(this.transactionQuantity);
    if (!Number.isFinite(amount) || amount <= 0 || !Number.isInteger(quantity) || quantity < 1) {
      this.transactionMessage = 'Introduce un importe y una cantidad válidos.';
      return;
    }
    const saved = this.collection.recordTransaction(this.selectedId, this.transactionType, amount, quantity, this.transactionDate);
    if (!saved) {
      this.transactionMessage = this.transactionType === 'sale'
        ? 'No se pudo registrar la venta. Comprueba que no superas las copias disponibles.'
        : 'No se pudo guardar la compra. Revisa los datos e inténtalo de nuevo.';
      return;
    }
    this.transactionMessage = this.transactionType === 'purchase' ? 'Compra registrada.' : 'Venta registrada.';
    this.transactionType = null;
    this.refresh();
    if (!this.selectedCard) this.closeDetails();
  }

  formatTransactionDate(value: string): string {
    const date = new Date(`${value}T12:00:00`);
    return Number.isNaN(date.getTime()) ? value : new Intl.DateTimeFormat('es-ES', { dateStyle: 'medium' }).format(date);
  }

  private today(): string {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  }
}
