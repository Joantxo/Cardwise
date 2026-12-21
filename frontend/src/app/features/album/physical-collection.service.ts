import { Injectable, inject } from '@angular/core';
import { CardwiseStorageService } from '../../core/services/cardwise-storage.service';
import { PhysicalCollectionCard, PhysicalCollectionSummary, PhysicalCollectionTransaction } from './physical-collection.model';

@Injectable({ providedIn: 'root' })
export class PhysicalCollectionService {
  private readonly storage = inject(CardwiseStorageService);
  private readonly key = 'cw_album';
  private readonly transactionsKey = 'cw_transactions';

  getCards(): PhysicalCollectionCard[] {
    const value = this.storage.get<unknown>(this.key, []);
    return Array.isArray(value) ? value as PhysicalCollectionCard[] : [];
  }

  saveCards(cards: PhysicalCollectionCard[]): boolean {
    return this.storage.set(this.key, cards);
  }

  getTransactions(cardId?: string): PhysicalCollectionTransaction[] {
    const value = this.storage.get<unknown>(this.transactionsKey, []);
    if (!Array.isArray(value)) return [];
    const transactions = value as PhysicalCollectionTransaction[];
    return cardId ? transactions.filter(item => item.cardId === cardId) : transactions;
  }

  recordTransaction(cardId: string, type: 'purchase' | 'sale', amount: number, quantity: number, date: string): boolean {
    if (!Number.isFinite(amount) || amount <= 0 || !Number.isInteger(quantity) || quantity < 1 || !/^\\d{4}-\\d{2}-\\d{2}$/.test(date)) return false;
    const cards = this.getCards();
    const index = cards.findIndex(item => item.id === cardId);
    if (index < 0) return false;
    const card = cards[index];
    const oldQuantity = Math.max(1, Number(card.quantity) || 1);
    const oldUnitCost = Math.max(0, Number(card.purchasePrice) || 0);
    if (type === 'sale' && quantity > oldQuantity) return false;
    const transaction: PhysicalCollectionTransaction = {
      id: `tx_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
      cardId, cardName: card.name, type, amount, quantity, date,
      costBasis: type === 'sale' ? oldUnitCost * quantity : 0,
    };
    if (type === 'purchase') {
      const nextQuantity = oldQuantity + quantity;
      card.purchasePrice = ((oldUnitCost * oldQuantity + amount) / nextQuantity).toFixed(2);
      card.quantity = nextQuantity;
      card.purchaseDate = date;
    } else {
      card.quantity = oldQuantity - quantity;
      if (card.quantity === 0) cards.splice(index, 1);
    }
    const previousTransactions = this.getTransactions();
    if (!this.storage.set(this.transactionsKey, [transaction, ...previousTransactions])) return false;
    if (this.saveCards(cards)) return true;
    this.storage.set(this.transactionsKey, previousTransactions);
    return false;
  }

  addFromCatalog(card: { id: string; name: string; localId?: string; image?: string; category?: string; rarity?: string; marketPrice?: number | string; marketCurrency?: string; marketSource?: string; marketUpdated?: string }, set: { id: string; name: string }, language = 'Español'): boolean {
    if (!card.id || !card.name) return false;
    const languageCode = language.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '_');
    const id = 'tcgdex_' + card.id + '_' + languageCode;
    const cards = this.getCards();
    const existing = cards.find(item => item.id === id);
    if (existing) {
      existing.quantity = Math.max(1, Number(existing.quantity) || 1) + 1;
      if (card.marketPrice !== undefined && card.marketPrice !== null && Number(card.marketPrice) > 0) {
        existing.marketPrice = card.marketPrice;
        existing.marketCurrency = card.marketCurrency ?? 'EUR';
        existing.marketLanguage = language;
        existing.marketSource = card.marketSource ?? 'Catálogo';
        existing.marketUpdated = card.marketUpdated ?? new Date().toISOString();
      }
      return this.saveCards(cards);
    }
    const image = card.image
      ? /\.(png|jpe?g|webp)(?:[?#]|$)/i.test(card.image) ? card.image : card.image.replace(/\/$/, '') + '/high.png'
      : '';
    cards.unshift({
      id, name: card.name, number: card.localId ?? '', set: set.name, rarity: card.rarity ?? '', image,
      game: 'Pokémon TCG', added: new Date().toISOString(), quantity: 1,
      language, variant: 'Normal', condition: 'Sin revisar',
      purchasePrice: '', estimatedValue: '', purchaseDate: '', location: '',
      referencePrice: '', referenceSource: '', referenceCurrency: 'EUR', referenceLanguage: '', referenceUpdated: '',
      priceCharting: '', priceCurrency: 'EUR',
      marketPrice: card.marketPrice ?? '', marketCurrency: card.marketCurrency ?? 'EUR',
      marketLanguage: card.marketPrice !== undefined && card.marketPrice !== null && Number(card.marketPrice) > 0 ? language : '',
      marketSource: card.marketSource ?? 'Sin cotización', marketUpdated: card.marketUpdated ?? '',
      notes: 'Añadida desde el catálogo TCGdex.',
    });
    return this.saveCards(cards);
  }

  addToppsCard(card: { id?: string; name: string; number?: string; team?: string; subset?: string; image?: string; variant?: string; serialNumber?: string }, collection: { id: string; name: string }, category: string): boolean {
    const sourceId = card.id || card.number || card.name;
    const id = `topps_${collection.id}_${sourceId}`;
    const cards = this.getCards();
    const existing = cards.find(item => item.id === id);
    if (existing) {
      existing.quantity = Math.max(1, Number(existing.quantity) || 1) + 1;
      return this.saveCards(cards);
    }
    cards.unshift({
      id,
      name: card.name,
      number: card.number ?? '',
      set: collection.name,
      rarity: card.subset ?? '',
      image: card.image ?? '',
      game: category === 'football' ? 'Topps Fútbol' : category === 'nba' ? 'Topps NBA' : 'Topps Disney',
      added: new Date().toISOString(),
      quantity: 1,
      language: 'Por confirmar',
      variant: card.variant ?? 'Normal',
      condition: 'Sin revisar',
      purchasePrice: '', estimatedValue: '', purchaseDate: '', location: '',
      referencePrice: '', referenceSource: '', referenceCurrency: 'EUR', referenceLanguage: '', referenceUpdated: '',
      priceCharting: '', priceCurrency: 'EUR', marketPrice: '', marketCurrency: 'EUR', marketLanguage: '',
      marketSource: 'Sin cotización', marketUpdated: '',
      notes: card.serialNumber ? `Numeración: ${card.serialNumber}` : '',
    });
    return this.saveCards(cards);
  }

  saveIdentifiedCard(best: Record<string, unknown>): boolean {
    const id = 'pi_' + String(best['id'] ?? '');
    if (id === 'pi_') return false;
    const usdRate = this.getUsdEurRate();
    const rawUsd = Number(best['ungraded_usd']);
    const psaUsd = Number(best['psa_10_usd']);
    const record: PhysicalCollectionCard = {
      id,
      name: String(best['name'] ?? 'Carta identificada'),
      number: '',
      set: String(best['set'] ?? 'Pokémon TCG'),
      rarity: '',
      image: String(best['image'] ?? ''),
      game: 'Pokémon TCG',
      added: new Date().toISOString(),
      quantity: 1,
      language: 'Por confirmar',
      variant: 'Por confirmar',
      condition: 'Pendiente de revisión',
      marketPrice: Number.isFinite(rawUsd) && rawUsd > 0 ? (usdRate ? rawUsd * usdRate : rawUsd) : '',
      marketCurrency: usdRate ? 'EUR' : 'USD',
      marketSource: 'PokeInvest',
      marketUpdated: new Date().toISOString(),
      psa10Price: Number.isFinite(psaUsd) && psaUsd > 0 ? (usdRate ? psaUsd * usdRate : psaUsd) : '',
      psa10Currency: usdRate ? 'EUR' : 'USD',
      notes: 'Carta identificada mediante el escáner CARDWISE.',
    };
    const cards = this.getCards();
    const existing = cards.find(card => card.id === id);
    if (existing) {
      existing.quantity = Math.max(1, Number(existing.quantity) || 1) + 1;
      if (!existing.image && record.image) existing.image = record.image;
      if (!Number(existing.marketPrice) && record.marketPrice) {
        existing.marketPrice = record.marketPrice;
        existing.marketCurrency = record.marketCurrency;
        existing.marketSource = record.marketSource;
        existing.marketUpdated = record.marketUpdated;
      }
      if (!Number(existing.psa10Price) && record.psa10Price) {
        existing.psa10Price = record.psa10Price;
        existing.psa10Currency = record.psa10Currency;
      }
    } else cards.unshift(record);
    return this.saveCards(cards);
  }

  updateQuantity(id: string, quantity: number): boolean {
    if (!Number.isInteger(quantity) || quantity < 1) return false;
    const cards = this.getCards();
    const card = cards.find(item => item.id === id);
    if (!card) return false;
    card.quantity = quantity;
    return this.saveCards(cards);
  }

  removeCard(id: string): boolean {
    const cards = this.getCards();
    const next = cards.filter(card => card.id !== id);
    return next.length !== cards.length && this.saveCards(next);
  }

  getPriceEur(card: PhysicalCollectionCard): number | null {
    const language = String(card.language ?? 'Español');
    const references: Array<[unknown, unknown, unknown]> = [
      [card.referencePrice, card.referenceCurrency, card.referenceLanguage || language],
      [card.marketPrice, card.marketCurrency, card.marketLanguage || language],
      [card.priceCharting, card.priceCurrency, card['priceLanguage'] || language],
    ];
    for (const [rawAmount, rawCurrency, rawLanguage] of references) {
      if (String(rawLanguage ?? language) !== language) continue;
      const amount = Number(rawAmount);
      if (!Number.isFinite(amount) || amount <= 0) continue;
      const currency = String(rawCurrency ?? 'EUR').toUpperCase();
      if (currency === 'EUR') return amount;
      if (currency === 'USD') {
        const rate = this.getUsdEurRate();
        if (rate) return amount * rate;
      }
    }
    return null;
  }

  getSummary(cards = this.getCards()): PhysicalCollectionSummary {
    let totalCopies = 0;
    let pricedCopies = 0;
    let missingPriceCopies = 0;
    let estimatedValueEur = 0;
    for (const card of cards) {
      const quantity = Math.max(1, Number(card.quantity) || 1);
      totalCopies += quantity;
      const price = this.getPriceEur(card);
      if (price === null) missingPriceCopies += quantity;
      else {
        pricedCopies += quantity;
        estimatedValueEur += price * quantity;
      }
    }
    return { uniqueCards: cards.length, totalCopies, pricedCopies, missingPriceCopies, estimatedValueEur };
  }

  private getUsdEurRate(): number {
    const saved = this.storage.get<{ rate?: number } | null>('cw_fx_usd_eur', null);
    const rate = Number(saved?.rate);
    return Number.isFinite(rate) && rate > 0 ? rate : 0;
  }
}
