import { Component, inject } from '@angular/core';
import { PhysicalCollectionCard, PhysicalCollectionSummary } from './physical-collection.model';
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
  editDraft: Partial<PhysicalCollectionCard> = {};

  constructor() {
    this.refresh();
    void this.currency.refreshIfStale().then(() => this.refresh());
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

  edit(card: PhysicalCollectionCard): void {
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
    if (this.collection.removeCard(card.id)) this.refresh();
  }
}
