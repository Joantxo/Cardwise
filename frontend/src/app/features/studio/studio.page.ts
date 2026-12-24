import { Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { PhysicalCollectionService } from '../album/physical-collection.service';
import { DigitalAlbumService } from '../album/digital-album.service';
import { WishlistService } from '../wishlist/wishlist.service';

@Component({
  selector: 'cw-studio-page',
  standalone: true,
  imports: [RouterLink],
  templateUrl: './studio.page.html',
  styleUrl: './studio.page.css',
})
export class StudioPage {
  private readonly physical = inject(PhysicalCollectionService);
  private readonly digital = inject(DigitalAlbumService);
  private readonly wishlist = inject(WishlistService);

  get cards() { return this.physical.getCards(); }
  get summary() { return this.physical.getSummary(this.cards); }
  get digitalSummary() { return this.digital.getSummary(); }
  get wishlistCount() { return this.wishlist.getItems().length; }
  get gameCount() { return new Set(this.cards.map(card => card.game || 'Pokémon TCG')).size; }
  get duplicateCopies() { return Math.max(0, this.summary.totalCopies - this.summary.uniqueCards); }
  get missingPurchaseCost() { return this.cards.filter(card => !Number(card['purchasePrice'])).length; }
  get unreviewed() { return this.cards.filter(card => !card.condition || card.condition === 'Sin revisar' || card.condition === 'Pendiente de revisión').length; }
  get topGroup(): { label: string; count: number } | null {
    const groups = new Map<string, number>();
    for (const card of this.cards) {
      const key = (card.game || 'Pokémon TCG') + ' · ' + (card.set || 'Sin colección identificada');
      groups.set(key, (groups.get(key) ?? 0) + Math.max(1, Number(card.quantity) || 1));
    }
    const top = [...groups.entries()].sort((a, b) => b[1] - a[1])[0];
    return top ? { label: top[0], count: top[1] } : null;
  }
  get topLanguage(): { label: string; count: number } | null {
    const languages = new Map<string, number>();
    for (const card of this.cards) {
      const key = card.language || 'Sin indicar';
      languages.set(key, (languages.get(key) ?? 0) + 1);
    }
    const top = [...languages.entries()].sort((a, b) => b[1] - a[1])[0];
    return top ? { label: top[0], count: top[1] } : null;
  }
  get valueLabel(): string {
    return this.summary.pricedCopies
      ? this.summary.estimatedValueEur.toLocaleString('es-ES', { style: 'currency', currency: 'EUR' })
      : '—';
  }
}
