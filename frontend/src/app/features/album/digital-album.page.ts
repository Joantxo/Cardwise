import { Component, inject } from '@angular/core';
import { DigitalAlbumCard, DigitalAlbumSummary } from './digital-album.model';
import { DigitalAlbumService } from './digital-album.service';

@Component({ selector: 'cw-digital-album-page', standalone: true, templateUrl: './digital-album.page.html', styleUrl: './digital-album.page.css' })
export class DigitalAlbumPage {
  private readonly album = inject(DigitalAlbumService);
  cards: DigitalAlbumCard[] = [];
  summary: DigitalAlbumSummary = this.album.getSummary([]);
  searchTerm = '';
  message = '';
  constructor() { this.refresh(); }
  get visibleCards(): DigitalAlbumCard[] {
    const query = this.searchTerm.trim().toLocaleLowerCase('es');
    return query ? this.cards.filter(card => [card.name, card.setName, card.number, card.rarity].join(' ').toLocaleLowerCase('es').includes(query)) : this.cards;
  }
  getCopies(card: DigitalAlbumCard): DigitalAlbumCard[] { return this.cards.filter(item => item.cardId === card.cardId); }
  get duplicateCount(): number { return this.summary.duplicates; }

  sellAllDuplicates(): void {
    if (!this.duplicateCount) return;
    const confirmed = window.confirm(`Vas a vender ${this.duplicateCount} cartas repetidas y conservarás una copia de cada carta. ¿Continuar?`);
    if (!confirmed) return;
    const result = this.album.sellAllDuplicates();
    this.message = result.success
      ? `Venta completada: ${result.earned.toLocaleString('es-ES')} tickets.`
      : 'No se ha podido completar la venta de repetidas.';
    this.refresh();
  }

  refresh(): void { this.cards = this.album.getCards(); this.summary = this.album.getSummary(this.cards); }
  sellDuplicate(card: DigitalAlbumCard): void {
    if (!window.confirm(`Vender «${card.name}» por ${this.album.getDuplicateSalePrice(card).toLocaleString('es-ES')} tickets? Conservarás al menos una copia.`)) return;
    const result = this.album.sellDuplicate(card.copyId);
    this.message = result.success ? `Copia vendida por ${result.earned.toLocaleString('es-ES')} tickets.` : result.reason === 'last-copy' ? 'No puedes vender la última copia de una carta.' : 'No se ha podido vender esta copia.';
    this.refresh();
  }
  sellGraded(card: DigitalAlbumCard): void {
    const result = this.album.sellGradedCard(card.copyId);
    this.message = result.success ? `Carta gradeada vendida por ${result.earned.toLocaleString('es-ES')} tickets.` : 'No se ha podido vender la carta gradeada.';
    this.refresh();
  }
  duplicatePrice(card: DigitalAlbumCard): number { return this.album.getDuplicateSalePrice(card); }
  gradedValueLabel(card: DigitalAlbumCard): string { return Number(card['gradedValue'] ?? 0).toLocaleString('es-ES'); }
  imageUrl(value?: string): string {
    if (!value) return '';
    return /\.(png|jpe?g|webp)(?:[?#]|$)/i.test(value) ? value : value.replace(/\/$/, '') + '/high.png';
  }
}
