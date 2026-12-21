import { Component, inject } from '@angular/core';
import { DigitalAlbumService } from './digital-album.service';
import { DigitalAlbumCard, DigitalAlbumSummary } from './digital-album.model';

@Component({
  selector: 'cw-digital-album-page',
  standalone: true,
  templateUrl: './digital-album.page.html',
  styleUrl: './digital-album.page.css',
})
export class DigitalAlbumPage {
  private readonly album = inject(DigitalAlbumService);
  cards: DigitalAlbumCard[] = [];
  summary: DigitalAlbumSummary = this.album.getSummary([]);
  constructor() { this.refresh(); }
  get duplicates(): DigitalAlbumCard[] {
    const counts = new Map<string, number>();
    for (const card of this.cards) counts.set(card.cardId, (counts.get(card.cardId) ?? 0) + 1);
    const kept = new Set<string>();
    return this.cards.filter(card => {
      if ((counts.get(card.cardId) ?? 0) < 2) return false;
      if (!kept.has(card.cardId)) { kept.add(card.cardId); return false; }
      return true;
    });
  }
  refresh(): void { this.cards = this.album.getCards(); this.summary = this.album.getSummary(this.cards); }
  sellDuplicate(copyId: string): void {
    const result = this.album.sellDuplicate(copyId);
    if (result.success) this.refresh();
  }
  sellPrice(card: DigitalAlbumCard): number { return this.album.getDuplicateSalePrice(card); }
  imageUrl(value?: string): string {
    if (!value) return '';
    return /\.(png|jpe?g|webp)(?:[?#]|$)/i.test(value) ? value : value.replace(/\/$/, '') + '/high.png';
  }
}
