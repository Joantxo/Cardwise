import { Injectable, inject } from '@angular/core';
import { CardwiseStorageService } from '../../core/services/cardwise-storage.service';
import { WishlistItem } from './wishlist.model';

@Injectable({ providedIn: 'root' })
export class WishlistService {
  private readonly storage = inject(CardwiseStorageService);
  private readonly key = 'cw_wishlist';

  getItems(): WishlistItem[] {
    const items = this.storage.get<unknown>(this.key, []);
    return Array.isArray(items) ? items as WishlistItem[] : [];
  }

  add(input: Omit<WishlistItem, 'id' | 'added'>): WishlistItem | null {
    const name = input.name.trim();
    if (!name) return null;
    const item: WishlistItem = {
      ...input,
      name,
      id: `wish_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`,
      added: new Date().toISOString(),
    };
    return this.storage.set(this.key, [item, ...this.getItems()]) ? item : null;
  }

  remove(id: string): boolean {
    const items = this.getItems();
    const next = items.filter(item => item.id !== id);
    return next.length !== items.length && this.storage.set(this.key, next);
  }

  update(item: WishlistItem): boolean {
    const items = this.getItems();
    const index = items.findIndex(existing => existing.id === item.id);
    if (index < 0 || !item.name.trim()) return false;
    items[index] = { ...item, name: item.name.trim() };
    return this.storage.set(this.key, items);
  }
}
