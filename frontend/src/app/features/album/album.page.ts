import { Component, inject } from '@angular/core';
import { PhysicalCollectionCard, PhysicalCollectionSummary } from './physical-collection.model';
import { PhysicalCollectionService } from './physical-collection.service';

@Component({
  selector: 'cw-album-page',
  standalone: true,
  templateUrl: './album.page.html',
  styleUrl: './album.page.css',
})
export class AlbumPage {
  private readonly collection = inject(PhysicalCollectionService);
  cards: PhysicalCollectionCard[] = [];
  summary: PhysicalCollectionSummary = this.collection.getSummary([]);
  searchTerm = '';

  constructor() { this.refresh(); }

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

  remove(card: PhysicalCollectionCard): void {
    if (this.collection.removeCard(card.id)) this.refresh();
  }
}
