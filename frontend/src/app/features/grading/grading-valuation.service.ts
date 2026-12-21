import { Injectable, inject } from '@angular/core';
import { GradingCard } from './grading-card.model';
import { CardwiseStorageService } from '../../core/services/cardwise-storage.service';

@Injectable({ providedIn: 'root' })
export class GradingValuationService {
  private readonly storage = inject(CardwiseStorageService);
  getBaseValue(card: GradingCard): number {
    const setId = String(card.setId ?? '').toLowerCase();
    const number = String(card.number ?? card.localId ?? '').replace(/^0+/, '');
    const name = this.normalize(card.nameEn || card.name);
    if (setId === 'base1' && number === '4' && name === 'charizard') return 30_000;
    if (/umbreon/.test(name) && /vmax/.test(name)) {
      if (/swsh7|evolving skies|cielos evolutivos/.test(setId + ' ' + this.normalize(card.setName ?? '')) &&
          /215|alternate|alt art/.test(number + ' ' + this.normalize(card.rarity ?? ''))) return 45_000;
      return 18_000;
    }
    const market = this.marketValueEur(card);
    if (market !== null) return Math.max(100, Math.round(market * 100));
    const rarity = this.rarityRank(card.rarity);
    const tier = String(card.rarityTier ?? this.inferTier(card));
    const tierBase: Record<string, number> = { mythic: 5_000, legendary: 2_400, ultra: 1_800, rare: 550, common: 120 };
    const base = tierBase[tier] ?? 0;
    return Math.max(base, rarity >= 7 ? 5_000 : rarity >= 5 ? 2_600 : rarity >= 4 ? 1_500 : rarity >= 3 ? 850 : rarity >= 2 ? 500 : rarity === 1 ? 250 : 120);
  }
  private marketValueEur(card: GradingCard): number | null {
    const raw = card as GradingCard & Record<string, unknown>;
    const language = String(raw['language'] ?? 'Español');
    const refs: unknown[][] = [
      [raw['referencePrice'], raw['referenceCurrency'], raw['referenceLanguage'] ?? language],
      [raw['marketPrice'], raw['marketCurrency'], raw['marketLanguage'] ?? language],
      [raw['priceCharting'], raw['priceCurrency'], raw['priceLanguage'] ?? language],
    ];
    for (const [value, currency, priceLanguage] of refs) {
      const amount = Number(value);
      if (priceLanguage !== language || !Number.isFinite(amount) || amount <= 0) continue;
      const code = String(currency ?? 'EUR').toUpperCase();
      if (code === 'EUR') return amount;
      const savedRate = this.storage.get<{ rate?: number } | null>('cw_fx_usd_eur', null);
      const rate = Number(raw['usdEurRate'] ?? savedRate?.rate);
      if (code === 'USD' && rate > 0) return amount * rate;
    }
    return null;
  }
  private rarityRank(value: unknown): number {
    const rarity = String(value ?? '').toLowerCase();
    if (/common|com[uú]n/.test(rarity)) return 0;
    if (/uncommon|infrecuente|poco com[uú]n/.test(rarity)) return 1;
    if (/special illustration|rara ilustraci[oó]n especial/.test(rarity)) return 6;
    if (/hyper|hiper|secret|secreta|gold|oro|rainbow|arco[ií]ris|ace spec/.test(rarity)) return 7;
    if (/ultra rare|ultra rara|illustration rare|rara ilustraci[oó]n|amazing rare|shiny|radiant|brillante/.test(rarity)) return 5;
    if (/double rare|doble rara/.test(rarity)) return 4;
    if (/rare|rara|holo|hologr[aá]fica/.test(rarity)) return 3;
    return 2;
  }
  private inferTier(card: GradingCard): string {
    const rarity = this.normalize([card.rarity, (card as any).rarityRaw, (card as any).variant, (card as any).variantName].filter(Boolean).join(' '));
    const name = this.normalize([card.nameEn, card.name].filter(Boolean).join(' '));
    if (/secret|hyper|special illustration|illustration rare|gold|shiny|amazing rare|radiant|ace spec|rainbow|trainer gallery|character rare/.test(rarity + ' ' + name)) return 'legendary';
    if (/vmax|vstar|\bgx\b|\bex\b|alternate art|alt art|full art|double rare|triple rare|illustration|tag team/.test(rarity + ' ' + name)) return 'ultra';
    if (/rare|rara|holo|uncommon|infrecuente/.test(rarity)) return 'rare';
    return 'common';
  }
  private normalize(value: unknown): string {
    return String(value ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  }
}
