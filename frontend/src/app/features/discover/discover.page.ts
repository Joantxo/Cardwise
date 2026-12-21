import { Component, OnDestroy, OnInit, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { PhysicalCollectionService } from '../album/physical-collection.service';
import { PackCatalogService } from '../packs/pack-catalog.service';
import { TcgCardDetail, TcgCardSummary } from '../../core/models/card.model';
import { TcgSetSummary } from '../packs/pack.model';
import { CurrencyRateService } from '../../core/services/currency-rate.service';

type DiscoverSeries = { id: string; name: string; sets: TcgSetSummary[]; coverSet: TcgSetSummary | null };

@Component({
  selector: 'cw-discover-page',
  standalone: true,
  templateUrl: './discover.page.html',
  styleUrl: './discover.page.css',
})
export class DiscoverPage implements OnInit, OnDestroy {
  private readonly catalog = inject(PackCatalogService);
  private readonly collection = inject(PhysicalCollectionService);
  private readonly currency = inject(CurrencyRateService);
  sets: TcgSetSummary[] = [];
  cards: TcgCardDetail[] = [];
  selectedSet: TcgSetSummary | null = null;
  selectedSeriesId: string | null = null;
  detailCard: TcgCardDetail | null = null;
  selectedCard: TcgCardDetail | null = null;
  selectedLanguage = 'Español';
  searchTerm = '';
  cardSearchTerm = '';
  loading = true;
  loadingCards = false;
  message = '';
  private cardRefs: Array<{ id: string }> = [];
  private cardCursor = 0;
  loadingMoreCards = false;
  searchMode = false;
  searching = false;
  hasMoreCards = false;
  suggestions: TcgCardSummary[] = [];
  loadingSuggestions = false;
  private suggestionTimer: ReturnType<typeof setTimeout> | null = null;

  get seriesGroups(): DiscoverSeries[] {
    const groups = new Map<string, DiscoverSeries>();
    for (const set of this.sets) {
      const id = set.serie?.id || set.serie?.name || 'other';
      const group = groups.get(id) ?? { id, name: set.serie?.name || 'Otras colecciones', sets: [], coverSet: null };
      group.sets.push(set);
      if (!group.coverSet && (set.logo || set.symbol)) group.coverSet = set;
      groups.set(id, group);
    }
    return [...groups.values()].sort((a, b) => a.name.localeCompare(b.name, 'es'));
  }

  get visibleSeries(): DiscoverSeries[] {
    const query = this.searchTerm.trim().toLocaleLowerCase('es');
    return query ? this.seriesGroups.filter(group => group.name.toLocaleLowerCase('es').includes(query) || group.sets.some(set => set.name.toLocaleLowerCase('es').includes(query))) : this.seriesGroups;
  }

  get seriesSets(): TcgSetSummary[] {
    return this.visibleSets.filter(set => (set.serie?.id || set.serie?.name || 'other') === this.selectedSeriesId);
  }

  get selectedSeriesName(): string {
    return this.seriesGroups.find(group => group.id === this.selectedSeriesId)?.name ?? 'Colección';
  }

  setArtworkCandidates(set: TcgSetSummary): string[] {
    const candidates: string[] = [];
    for (const value of [set.logo, set.symbol]) {
      if (!value) continue;
      const match = value.match(/\.(png|webp|jpe?g)(?=([?#]|$))/i);
      if (!match) candidates.push(...['.png', '.webp', '.jpg'].map(ext => value + ext));
      else {
        const base = value.slice(0, match.index);
        const tail = value.slice(match.index! + match[0].length);
        candidates.push(value, ...['.png', '.webp', '.jpg'].filter(ext => ext !== match[0].toLowerCase()).map(ext => base + ext + tail));
      }
    }
    return [...new Set(candidates)];
  }

  fallbackSetArtwork(event: Event, set: TcgSetSummary): void {
    const image = event.target as HTMLImageElement | null;
    if (!image) return;
    const candidates = this.setArtworkCandidates(set);
    const next = Number(image.dataset['try'] ?? 0) + 1;
    if (candidates[next]) { image.dataset['try'] = String(next); image.src = candidates[next]; }
    else image.remove();
  }

  openSeries(id: string): void {
    this.selectedSeriesId = id;
    this.selectedSet = null;
    this.searchTerm = '';
    this.message = '';
  }

  backToSeries(): void {
    this.searchMode = false;
    this.selectedSeriesId = null;
    this.selectedSet = null;
    this.cards = [];
    this.searchTerm = '';
    this.message = '';
  }

  get visibleSets(): TcgSetSummary[] {
    const query = this.searchTerm.trim().toLocaleLowerCase('es');
    return query ? this.sets.filter(set =>
      set.name.toLocaleLowerCase('es').includes(query) ||
      (set.serie?.name ?? '').toLocaleLowerCase('es').includes(query),
    ) : this.sets;
  }

  get visibleCards(): TcgCardDetail[] {
    const query = this.cardSearchTerm.trim().toLocaleLowerCase('es');
    return query ? this.cards.filter(card =>
      [card.name, card.localId, card.category, ...(card.types ?? [])].join(' ').toLocaleLowerCase('es').includes(query),
    ) : this.cards;
  }

  ngOnInit(): void {
    this.catalog.getSets().subscribe({
      next: sets => {
        this.sets = [...sets].sort((a, b) => (b.releaseDate ?? '').localeCompare(a.releaseDate ?? ''));
        this.loading = false;
      },
      error: () => { this.message = 'No se ha podido cargar el catálogo TCGdex.'; this.loading = false; },
    });
  }

  onSearchInput(value: string): void {
    this.searchTerm = value;
    this.searchMode = false;
    this.selectedSeriesId = null;
    this.selectedSet = null;
    this.detailCard = null;
    this.suggestions = [];
    if (this.suggestionTimer !== null) clearTimeout(this.suggestionTimer);
    const query = value.trim();
    if (query.length < 2) return;
    this.suggestionTimer = setTimeout(() => { void this.loadSuggestions(query); }, 280);
  }

  private async loadSuggestions(query: string): Promise<void> {
    this.loadingSuggestions = true;
    try {
      const refs = await firstValueFrom(this.catalog.searchCards(query, 6));
      if (this.searchTerm.trim() === query) this.suggestions = refs.slice(0, 6);
    } catch { this.suggestions = []; }
    finally { this.loadingSuggestions = false; }
  }

  async selectSuggestion(card: TcgCardSummary): Promise<void> {
    this.suggestions = [];
    this.searchMode = false;
    this.selectedSet = null;
    this.selectedSeriesId = null;
    try {
      this.detailCard = await firstValueFrom(this.catalog.getCard(card.id));
      this.searchTerm = card.name;
    } catch { this.message = 'No se ha podido abrir la ficha de esta carta.'; }
  }

  async searchCatalog(): Promise<void> {
    const rawQuery = this.searchTerm.trim();
    const years = [...rawQuery.matchAll(/\b(19|20)\d{2}\b/g)].map(match => match[0]);
    const query = rawQuery.replace(/\b(19|20)\d{2}\b/g, ' ').replace(/\s+/g, ' ').trim() || rawQuery;
    if (!rawQuery || this.searching) return;
    if (this.suggestionTimer !== null) clearTimeout(this.suggestionTimer);
    this.suggestions = [];
    this.searching = true;
    this.message = '';
    this.selectedSeriesId = null;
    this.selectedSet = null;
    this.selectedCard = null;
    this.detailCard = null;
    try {
      const refs = await firstValueFrom(this.catalog.searchCards(query, 100));
      const details = await Promise.all(refs.slice(0, 100).map(async ref => {
        try { return await firstValueFrom(this.catalog.getCard(ref.id)); }
        catch { return null; }
      }));
      const loaded = details.filter((card): card is TcgCardDetail => Boolean(card?.id && card.name));
      this.cards = loaded.map((card, index) => ({ card, index, yearMatch: years.some(year => {
        const release = card.set?.releaseDate || this.sets.find(set => set.id === card.set?.id)?.releaseDate || '';
        return release.startsWith(year);
      }) })).sort((a, b) => Number(b.yearMatch) - Number(a.yearMatch) || a.index - b.index).slice(0, 60).map(item => item.card);
      this.searchMode = true;
      this.cardSearchTerm = '';
      this.hasMoreCards = false;
      if (!this.cards.length) this.message = 'No se han encontrado cartas con ese nombre.';
    } catch {
      this.message = 'No se ha podido buscar en el catálogo. Inténtalo de nuevo.';
    } finally { this.searching = false; }
  }

  async openSet(set: TcgSetSummary): Promise<void> {
    this.selectedSet = set;
    this.selectedCard = null;
    this.cardSearchTerm = '';
    this.cards = [];
    this.loadingCards = true;
    this.message = '';
    try {
      const detail = await firstValueFrom(this.catalog.getSet(set.id));
      this.cardRefs = (detail.cards ?? []).map(ref => ({ id: ref.id }));
      this.cardCursor = 0;
      this.cards = [];
      await this.loadNextCards();
    } catch {
      this.message = 'No se han podido cargar las cartas de esta expansión.';
    } finally {
      this.loadingCards = false;
    }
  }

  async loadNextCards(): Promise<void> {
    if (this.loadingMoreCards || !this.cardRefs.length) return;
    this.loadingMoreCards = true;
    const batch = this.cardRefs.slice(this.cardCursor, this.cardCursor + 30);
    this.cardCursor += batch.length;
    try {
      const loaded = await Promise.all(batch.map(async ref => {
        try { return await firstValueFrom(this.catalog.getCard(ref.id)); }
        catch { return null; }
      }));
      this.cards = [...this.cards, ...loaded.filter((card): card is TcgCardDetail => Boolean(card?.id && card.name))];
      this.hasMoreCards = this.cardCursor < this.cardRefs.length;
    } finally {
      this.loadingMoreCards = false;
    }
  }

  backToSets(): void {
    this.searchMode = false;
    this.selectedSet = null;
    this.detailCard = null;
    this.selectedCard = null;
    this.cards = [];
    this.cardRefs = [];
    this.cardCursor = 0;
    this.hasMoreCards = false;
    this.message = '';
  }

  openCardDetail(card: TcgCardDetail): void {
    this.detailCard = card;
  }

  addDetailCardToAlbum(): void {
    if (!this.detailCard) return;
    const card = this.detailCard;
    this.detailCard = null;
    this.addToAlbum(card);
  }

  addToAlbum(card: TcgCardDetail): void {
    this.selectedCard = card;
    this.selectedLanguage = 'Español';
    this.message = '';
  }

  private priceData(card: TcgCardDetail): { value: number; currency: string; source: string; updated: string } | null {
    const pricing = (card as unknown as Record<string, unknown>)['pricing'] as Record<string, unknown> | undefined;
    if (!pricing) return null;
    const cardmarket = pricing['cardmarket'] as Record<string, unknown> | undefined;
    const cardmarketPrices = (cardmarket?.['prices'] ?? cardmarket) as Record<string, unknown> | undefined;
    for (const key of ['trend', 'avg', 'low', 'avg30', 'avg7', 'avg1']) {
      const value = Number(cardmarketPrices?.[key]);
      if (Number.isFinite(value) && value > 0) return { value, currency: String(cardmarket?.['unit'] ?? 'EUR').toUpperCase(), source: 'Cardmarket', updated: String(cardmarket?.['updated'] ?? '') };
    }
    const tcgplayer = pricing['tcgplayer'] as Record<string, unknown> | undefined;
    for (const key of ['normal', 'holofoil', 'reverse-holofoil']) {
      const row = tcgplayer?.[key] as Record<string, unknown> | undefined;
      const value = Number(row?.['marketPrice'] ?? row?.['midPrice'] ?? row?.['lowPrice']);
      if (Number.isFinite(value) && value > 0) return { value, currency: 'USD', source: 'TCGplayer', updated: String(tcgplayer?.['updated'] ?? '') };
    }
    const priceCharting = (pricing['pricecharting'] ?? pricing['priceCharting']) as Record<string, unknown> | undefined;
    const chartValue = Number(priceCharting?.['ungraded'] ?? priceCharting?.['loose'] ?? priceCharting?.['price']);
    return Number.isFinite(chartValue) && chartValue > 0
      ? { value: chartValue, currency: 'USD', source: 'PriceCharting', updated: String(priceCharting?.['updated'] ?? '') }
      : null;
  }

  private languagePriceData(card: TcgCardDetail, language: string): { value: number; currency: string; source: string; updated: string } | null {
    const raw = card as unknown as Record<string, unknown>;
    const pricing = raw['pricing'] as Record<string, unknown> | undefined;
    const languageCode: Record<string, string> = {
      Español: 'es', Inglés: 'en', Japonés: 'ja', Francés: 'fr', Alemán: 'de',
      Italiano: 'it', Portugués: 'pt', Chino: 'zh', Coreano: 'ko',
    };
    const code = languageCode[language] ?? '';
    const variants = raw['variants_detailed'];
    const explicit = (pricing?.['byLanguage'] as Record<string, unknown> | undefined)?.[language]
      ?? (pricing?.['byLanguage'] as Record<string, unknown> | undefined)?.[code]
      ?? (raw['languagePricing'] as Record<string, unknown> | undefined)?.[language]
      ?? (raw['languagePricing'] as Record<string, unknown> | undefined)?.[code]
      ?? (Array.isArray(variants) ? variants.find(item => {
        if (!item || typeof item !== 'object') return false;
        const variant = item as Record<string, unknown>;
        const value = String(variant['language'] ?? variant['lang'] ?? variant['languageCode'] ?? '').toLowerCase();
        return value === language.toLowerCase() || (!!code && value === code);
      }) : undefined);
    if (explicit && typeof explicit === 'object') {
      const row = explicit as Record<string, unknown>;
      const nested = row['pricing'] as Record<string, unknown> | undefined;
      const cm = (nested?.['cardmarket'] ?? row['cardmarket']) as Record<string, unknown> | undefined;
      const cmPrices = (cm?.['prices'] ?? cm) as Record<string, unknown> | undefined;
      for (const key of ['trend', 'avg', 'low', 'avg30', 'avg7', 'avg1']) {
        const value = Number(cmPrices?.[key]);
        if (Number.isFinite(value) && value > 0) return { value, currency: String(cm?.['unit'] ?? 'EUR').toUpperCase(), source: 'Cardmarket', updated: String(cm?.['updated'] ?? '') };
      }
      const tcg = (nested?.['tcgplayer'] ?? row['tcgplayer']) as Record<string, unknown> | undefined;
      for (const key of ['normal', 'holofoil', 'reverse-holofoil']) {
        const variant = tcg?.[key] as Record<string, unknown> | undefined;
        const value = Number(variant?.['marketPrice'] ?? variant?.['midPrice'] ?? variant?.['lowPrice']);
        if (Number.isFinite(value) && value > 0) return { value, currency: 'USD', source: 'TCGplayer', updated: String(tcg?.['updated'] ?? '') };
      }
    }
    if (language === 'Inglés' && pricing?.['tcgplayer']) {
      const tcg = pricing['tcgplayer'] as Record<string, unknown>;
      for (const key of ['normal', 'holofoil', 'reverse-holofoil']) {
        const variant = tcg[key] as Record<string, unknown> | undefined;
        const value = Number(variant?.['marketPrice'] ?? variant?.['midPrice'] ?? variant?.['lowPrice']);
        if (Number.isFinite(value) && value > 0) return { value, currency: 'USD', source: 'TCGplayer', updated: String(tcg['updated'] ?? '') };
      }
    }
    return null;
  }

  private formatReferencePrice(value: number, currency: string): string {
    const code = currency.toUpperCase();
    const rate = this.currency.getRate();
    if (code === 'USD' && rate > 0) return new Intl.NumberFormat('es-ES', { style: 'currency', currency: 'EUR' }).format(value * rate);
    try { return new Intl.NumberFormat('es-ES', { style: 'currency', currency: code }).format(value); }
    catch { return value.toFixed(2) + ' ' + code; }
  }

  languagePriceLabel(card: TcgCardDetail, language: string): string {
    const price = this.languagePriceData(card, language);
    if (!price) return 'Sin cotización específica para ' + language;
    return this.formatReferencePrice(price.value, price.currency) + ' · ' + price.source;
  }

  rarityLabel(card: TcgCardDetail): string {
    const rarity = (card as unknown as Record<string, unknown>)['rarity'];
    return String(rarity ?? 'No indicada');
  }

  weaknessLabel(card: TcgCardDetail): string {
    return (card.weaknesses ?? []).map(item => item.type + (item.value ? ' ' + item.value : '')).join(' · ') || '—';
  }

  resistanceLabel(card: TcgCardDetail): string {
    return (card.resistances ?? []).map(item => item.type + (item.value ? ' ' + item.value : '')).join(' · ') || '—';
  }

  cardPrice(card: TcgCardDetail): string {
    const price = this.priceData(card);
    if (!price) return 'Precio no disponible';
    return this.formatReferencePrice(price.value, price.currency) + ' · ' + price.source;
  }

  confirmAddToAlbum(): void {
    if (!this.selectedCard) return;
    const targetSet = this.selectedSet ?? this.sets.find(set => set.id === this.selectedCard?.set?.id) ?? {
      id: this.selectedCard.set?.id || 'unknown',
      name: this.selectedCard.set?.name || 'Pokémon TCG',
    };
    const raw = this.selectedCard as unknown as Record<string, unknown>;
    const price = this.languagePriceData(this.selectedCard, this.selectedLanguage);
    const added = this.collection.addFromCatalog({
      id: this.selectedCard.id,
      name: this.selectedCard.name,
      localId: this.selectedCard.localId,
      image: this.selectedCard.image,
      category: this.selectedCard.category,
      rarity: String(raw['rarity'] ?? ''),
      marketPrice: price?.value,
      marketCurrency: price?.currency,
      marketSource: price?.source,
      marketUpdated: price?.updated,
    }, targetSet, this.selectedLanguage);
    if (added) {
      this.message = `${this.selectedCard.name} añadida a Mi álbum en ${this.selectedLanguage}.`;
      this.selectedCard = null;
    } else {
      this.message = 'No se ha podido añadir la carta a tu colección.';
    }
  }

  cancelAddToAlbum(): void {
    this.selectedCard = null;
  }

  ngOnDestroy(): void {
    if (this.suggestionTimer !== null) clearTimeout(this.suggestionTimer);
  }

  summaryImageUrl(value?: string): string {
    if (!value) return '';
    return /\.(png|jpe?g|webp)(?:[?#]|$)/i.test(value) ? value : value.replace(/\/$/, '') + '/low.png';
  }

  imageUrl(card: TcgCardDetail): string {
    if (!card.image) return '';
    return /\.(png|jpe?g|webp)(?:[?#]|$)/i.test(card.image)
      ? card.image
      : card.image.replace(/\/$/, '') + '/high.png';
  }
}
