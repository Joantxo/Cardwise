import { Injectable, inject } from '@angular/core';
import { CardwiseStorageService } from '../../core/services/cardwise-storage.service';
import { DigitalEconomyService } from '../../core/services/digital-economy.service';
import { DigitalAlbumCard, DigitalAlbumSummary } from './digital-album.model';

export interface AlbumSaleResult {
  success: boolean;
  earned: number;
  reason?: 'not-found' | 'last-copy' | 'storage-failed';
}

@Injectable({ providedIn: 'root' })
export class DigitalAlbumService {
  private readonly storage = inject(CardwiseStorageService);
  private readonly economy = inject(DigitalEconomyService);
  private readonly storageKey = 'cw_digital_album';

  getCards(): DigitalAlbumCard[] {
    const cards = this.storage.get<unknown>(this.storageKey, []);
    return Array.isArray(cards) ? cards as DigitalAlbumCard[] : [];
  }

  saveCards(cards: DigitalAlbumCard[]): boolean {
    return this.storage.set(this.storageKey, cards);
  }

  addCard(card: DigitalAlbumCard): boolean {
    if (!card.copyId || !card.cardId || this.getCards().some(existing => existing.copyId === card.copyId)) return false;
    return this.saveCards([...this.getCards(), card]);
  }

  removeCard(copyId: string): boolean {
    const cards = this.getCards();
    const index = cards.findIndex(card => card.copyId === copyId);
    if (index < 0) return false;
    cards.splice(index, 1);
    return this.saveCards(cards);
  }

  sellDuplicate(copyId: string): AlbumSaleResult {
    const cards = this.getCards();
    const card = cards.find(item => item.copyId === copyId);
    if (!card) return { success: false, earned: 0, reason: 'not-found' };
    if (cards.filter(item => item.cardId === card.cardId).length < 2) {
      return { success: false, earned: 0, reason: 'last-copy' };
    }
    const earned = this.getDuplicateSalePrice(card);
    const updated = cards.filter(item => item.copyId !== copyId);
    if (!this.saveCards(updated)) return { success: false, earned: 0, reason: 'storage-failed' };
    if (!this.economy.addTickets(earned)) {
      this.saveCards(cards);
      return { success: false, earned: 0, reason: 'storage-failed' };
    }
    return { success: true, earned };
  }

  sellAllDuplicates(): AlbumSaleResult {
    const cards = this.getCards();
    const groups = new Map<string, DigitalAlbumCard[]>();
    for (const card of cards) {
      const key = card.cardId || card.copyId;
      const copies = groups.get(key) ?? [];
      copies.push(card);
      groups.set(key, copies);
    }
    const duplicates: DigitalAlbumCard[] = [];
    for (const copies of groups.values()) {
      if (copies.length < 2) continue;
      const keep = [...copies].sort((a, b) =>
        Number(b['gradedValue'] ?? 0) - Number(a['gradedValue'] ?? 0) ||
        Number(b.grade ?? 0) - Number(a.grade ?? 0),
      )[0];
      duplicates.push(...copies.filter(card => card.copyId !== keep.copyId));
    }
    if (!duplicates.length) return { success: false, earned: 0, reason: 'not-found' };
    const earned = duplicates.reduce((sum, card) => sum + this.getDuplicateSalePrice(card), 0);
    const duplicateIds = new Set(duplicates.map(card => card.copyId));
    const updated = cards.filter(card => !duplicateIds.has(card.copyId));
    if (!this.saveCards(updated)) return { success: false, earned: 0, reason: 'storage-failed' };
    if (!this.economy.addTickets(earned)) {
      this.saveCards(cards);
      return { success: false, earned: 0, reason: 'storage-failed' };
    }
    return { success: true, earned };
  }

  sellGradedCard(copyId: string): AlbumSaleResult {
    const cards = this.getCards();
    const card = cards.find(item => item.copyId === copyId);
    if (!card) return { success: false, earned: 0, reason: 'not-found' };
    if (!card.grade) return { success: false, earned: 0, reason: 'not-found' };
    const earned = Number(card['gradedValue']) || 0;
    if (earned <= 0) return { success: false, earned: 0, reason: 'storage-failed' };
    const updated = cards.filter(item => item.copyId !== copyId);
    if (!this.saveCards(updated)) return { success: false, earned: 0, reason: 'storage-failed' };
    if (!this.economy.addTickets(earned)) {
      this.saveCards(cards);
      return { success: false, earned: 0, reason: 'storage-failed' };
    }
    return { success: true, earned };
  }

  getDuplicateSalePrice(card: DigitalAlbumCard): number {
    const rarity = String(card.rarity ?? '').toLowerCase();
    let value = /illustration|hyper|special|secret|ultra|double rare/.test(rarity)
      ? 45
      : /rare|holo/.test(rarity) ? 25 : 12;
    if (card.grade) value *= 3;
    return value;
  }

  claimSetMilestone(setId: string, milestone: 25 | 50 | 75 | 100): number | null {
    const rewards: Record<number, number> = { 25: 250, 50: 500, 75: 1_000, 100: 2_500 };
    const summary = this.getSummary();
    const set = summary.sets.find(item => item.id === setId);
    if (!set || set.percentage < milestone) return null;
    const legacyKey = `cw_album_reward_${setId}`;
    if (this.storage.get<unknown>(legacyKey, '') === 'claimed') {
      for (const point of [25, 50, 75, 100]) this.storage.set(`cw_album_reward_${setId}_${point}`, 'claimed');
      return null;
    }
    const key = `${legacyKey}_${milestone}`;
    if (this.storage.get<unknown>(key, '') === 'claimed') return null;
    const reward = rewards[milestone];
    if (!this.economy.addTickets(reward)) return null;
    if (!this.storage.set(key, 'claimed')) {
      this.economy.spendTickets(reward);
      return null;
    }
    return reward;
  }

  isMilestoneClaimed(setId: string, milestone: 25 | 50 | 75 | 100): boolean {
    const legacy = this.storage.get<unknown>(`cw_album_reward_${setId}`, '');
    const current = this.storage.get<unknown>(`cw_album_reward_${setId}_${milestone}`, '');
    return legacy === 'claimed' || current === 'claimed';
  }

  getSummary(cards = this.getCards()): DigitalAlbumSummary {
    const illustratedCards = cards.filter(card =>
      typeof card.image === 'string' && card.image.trim().length > 0,
    );
    const byCard = new Map<string, DigitalAlbumCard[]>();
    for (const card of illustratedCards) {
      const key = card.cardId || card.copyId;
      const copies = byCard.get(key) ?? [];
      copies.push(card);
      byCard.set(key, copies);
    }

    const bySet = new Map<string, { name: string; total: number; unique: number }>();
    for (const copies of byCard.values()) {
      const card = copies[0];
      const id = card.setId || 'unknown';
      const group = bySet.get(id) ?? {
        name: card.setName || 'Expansión',
        total: 0,
        unique: 0,
      };
      group.total = Math.max(group.total, Number(card.setTotal) || 0);
      group.unique += 1;
      bySet.set(id, group);
    }

    const sets = [...bySet.entries()]
      .map(([id, group]) => ({
        id,
        name: group.name,
        total: group.total,
        uniqueCards: group.unique,
        percentage: group.total
          ? Math.min(100, Math.round(group.unique / group.total * 100))
          : 0,
      }))
      .sort((a, b) => a.name.localeCompare(b.name));

    const totalSetCards = sets.reduce((sum, set) => sum + set.total, 0);
    const uniqueCards = byCard.size;
    return {
      totalCopies: cards.length,
      uniqueCards,
      duplicates: [...byCard.values()].reduce((sum, copies) => sum + Math.max(0, copies.length - 1), 0),
      graded: cards.filter(card => Boolean(card.grade)).length,
      setCount: sets.length,
      completionPercentage: totalSetCards
        ? Math.min(100, Math.round(uniqueCards / totalSetCards * 100))
        : 0,
      sets,
    };
  }
}
