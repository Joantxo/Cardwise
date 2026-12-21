import { Component, inject } from '@angular/core';
import { DigitalAlbumService } from './digital-album.service';
import { DigitalAlbumCard, DigitalAlbumSummary } from './digital-album.model';

@Component({
  selector: 'cw-album-page',
  standalone: true,
  templateUrl: './album.page.html',
  styleUrl: './album.page.css',
})
export class AlbumPage {
  private readonly album = inject(DigitalAlbumService);
  cards: DigitalAlbumCard[] = [];
  summary: DigitalAlbumSummary = this.album.getSummary([]);

  constructor() {
    this.refresh();
  }

  get duplicates(): DigitalAlbumCard[] {
    const counts = new Map<string, number>();
    for (const card of this.cards) counts.set(card.cardId, (counts.get(card.cardId) ?? 0) + 1);
    const kept = new Set<string>();
    return this.cards.filter(card => {
      if ((counts.get(card.cardId) ?? 0) < 2) return false;
      if (!kept.has(card.cardId)) {
        kept.add(card.cardId);
        return false;
      }
      return true;
    });
  }

  refresh(): void {
    this.cards = this.album.getCards();
    this.summary = this.album.getSummary(this.cards);
  }

  albumPrice(card: DigitalAlbumCard): number {
    return this.album.getDuplicateSalePrice(card);
  }

  sellDuplicate(copyId: string): void {
    const result = this.album.sellDuplicate(copyId);
    if (result.success) this.refresh();
  }

  trackByCopy(_index: number, card: DigitalAlbumCard): string {
    return card.copyId;
  }
}
