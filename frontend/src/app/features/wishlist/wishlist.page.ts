import { Component, inject } from '@angular/core';
import { WishlistService } from './wishlist.service';
import { WishlistItem } from './wishlist.model';

@Component({
  selector: 'cw-wishlist-page',
  standalone: true,
  templateUrl: './wishlist.page.html',
  styleUrl: './wishlist.page.css',
})
export class WishlistPage {
  private readonly wishlist = inject(WishlistService);
  items = this.wishlist.getItems();
  name = '';
  game = 'Pokémon TCG';
  set = '';
  note = '';
  message = '';

  add(): void {
    const item = this.wishlist.add({ name: this.name, game: this.game, set: this.set, note: this.note });
    if (!item) {
      this.message = 'No se ha podido guardar el objetivo. Comprueba el nombre e inténtalo de nuevo.';
      return;
    }
    this.items = this.wishlist.getItems();
    this.name = '';
    this.set = '';
    this.note = '';
    this.message = 'Objetivo añadido a tu Wishboard.';
  }

  collectionLabel(item: WishlistItem): string {
    return [item.game, item.set].filter(value => Boolean(value?.trim())).join(' · ') || 'Objetivo personal';
  }

  remove(item: WishlistItem): void {
    if (!this.wishlist.remove(item.id)) {
      this.message = 'No se ha podido eliminar el objetivo.';
      return;
    }
    this.items = this.wishlist.getItems();
    this.message = 'Objetivo eliminado.';
  }
}
