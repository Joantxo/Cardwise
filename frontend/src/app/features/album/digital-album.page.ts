import { Component, inject } from '@angular/core';
import { DigitalAlbumCard, DigitalAlbumSummary } from './digital-album.model';
import { DigitalAlbumService } from './digital-album.service';

type AlbumMode = 'sets' | 'repeats' | 'graded';
type AlbumMilestone = 25 | 50 | 75 | 100;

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
  mode: AlbumMode = 'sets';
  selectedSetId = 'all';
  searchTerm = '';
  sortMode: 'default' | 'price-desc' | 'price-asc' | 'name' = 'default';
  page = 1;
  readonly pageSize = 12;
  message = '';

  constructor() { this.refresh(); }

  get uniqueCards(): DigitalAlbumCard[] {
    const seen = new Set<string>();
    return this.cards.filter(card => {
      if (!card.image) return false;
      const key = card.cardId || card.copyId;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  }

  selectedCopyId: string | null = null;

  get selectedCard(): DigitalAlbumCard | null {
    return this.cards.find(card => card.copyId === this.selectedCopyId) ?? null;
  }

  get selectedCopies(): number {
    return this.selectedCard ? this.getCopies(this.selectedCard).length : 0;
  }

  get selectedTypeLabel(): string {
    const raw = this.selectedCard?.['types'];
    if (Array.isArray(raw)) return raw.map(value => String(value)).join(', ');
    return String(this.selectedCard?.['type'] ?? 'No disponible');
  }

  openCardDetail(card: DigitalAlbumCard): void {
    this.selectedCopyId = card.copyId;
    if (card['isNew']) {
      card['isNew'] = false;
      this.album.saveCards(this.cards);
    }
  }

  closeCardDetail(): void {
    this.selectedCopyId = null;
  }

  sellSelectedDuplicate(): void {
    if (!this.selectedCard) return;
    const copyId = this.selectedCard.copyId;
    this.sellDuplicate(this.selectedCard);
    if (!this.cards.some(card => card.copyId === copyId)) this.closeCardDetail();
  }

  sellSelectedGraded(): void {
    if (!this.selectedCard) return;
    const copyId = this.selectedCard.copyId;
    this.sellGraded(this.selectedCard);
    if (!this.cards.some(card => card.copyId === copyId)) this.closeCardDetail();
  }

  get selectedGradeDate(): string {
    const value = this.selectedCard?.gradeDate;
    if (!value) return 'No disponible';
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? 'No disponible' : new Intl.DateTimeFormat('es-ES', { dateStyle: 'medium' }).format(date);
  }

  get selectedSet() {
    return this.summary.sets.find(set => set.id === this.selectedSetId) ?? null;
  }

  get duplicateCards(): DigitalAlbumCard[] {
    const groups = new Map<string, DigitalAlbumCard[]>();
    for (const card of this.cards.filter(item => Boolean(item.image))) {
      const key = card.cardId || card.copyId;
      const copies = groups.get(key) ?? [];
      copies.push(card);
      groups.set(key, copies);
    }
    return [...groups.values()].flatMap(copies => {
      if (copies.length < 2) return [];
      const keep = [...copies].sort((a, b) =>
        Number(b['gradedValue'] ?? 0) - Number(a['gradedValue'] ?? 0) ||
        Number(b.grade ?? 0) - Number(a.grade ?? 0),
      )[0];
      return copies.filter(card => card.copyId !== keep.copyId);
    });
  }

  get gradedCards(): DigitalAlbumCard[] {
    return this.cards.filter(card => Boolean(card.grade));
  }

  get cardsForMode(): DigitalAlbumCard[] {
    if (this.mode === 'repeats') return this.duplicateCards;
    if (this.mode === 'graded') return this.gradedCards;
    const cards = this.uniqueCards;
    return this.selectedSetId === 'all' ? cards : cards.filter(card => card.setId === this.selectedSetId);
  }

  get filteredCards(): DigitalAlbumCard[] {
    const query = this.searchTerm.trim().toLocaleLowerCase('es');
    let cards = this.cardsForMode.filter(card =>
      !query || [card.name, card.setName, card.number, card.rarity].join(' ').toLocaleLowerCase('es').includes(query),
    );
    if (this.sortMode === 'name') cards = [...cards].sort((a, b) => a.name.localeCompare(b.name, 'es'));
    else if (this.sortMode === 'price-desc') cards = [...cards].sort((a, b) => Number(b.gradedValue ?? 0) - Number(a.gradedValue ?? 0));
    else if (this.sortMode === 'price-asc') cards = [...cards].sort((a, b) => Number(a.gradedValue ?? 0) - Number(b.gradedValue ?? 0));
    return cards;
  }

  get visibleCards(): DigitalAlbumCard[] {
    const start = (this.page - 1) * this.pageSize;
    return this.filteredCards.slice(start, start + this.pageSize);
  }

  get pageCount(): number {
    return Math.max(1, Math.ceil(this.filteredCards.length / this.pageSize));
  }

  get totalDuplicateValue(): number {
    return this.duplicateCards.reduce((sum, card) => sum + this.album.getDuplicateSalePrice(card), 0);
  }

  refresh(): void {
    this.cards = this.album.getCards();
    this.summary = this.album.getSummary(this.cards);
    this.page = Math.min(this.page, this.pageCount);
  }

  setMode(mode: AlbumMode): void {
    this.mode = mode;
    this.selectedSetId = 'all';
    this.searchTerm = '';
    this.page = 1;
    this.message = '';
  }

  selectSet(setId: string): void {
    this.mode = 'sets';
    this.selectedSetId = setId;
    this.searchTerm = '';
    this.page = 1;
  }

  backToSets(): void {
    this.selectedSetId = 'all';
    this.page = 1;
    this.searchTerm = '';
  }

  updateSearch(event: Event): void {
    this.searchTerm = (event.target as HTMLInputElement).value;
    this.page = 1;
  }

  updateSort(event: Event): void {
    this.sortMode = (event.target as HTMLSelectElement).value as typeof this.sortMode;
    this.page = 1;
  }

  previousPage(): void { this.page = Math.max(1, this.page - 1); }
  nextPage(): void { this.page = Math.min(this.pageCount, this.page + 1); }

  claimableMilestones(setId: string): AlbumMilestone[] {
    const set = this.summary.sets.find(item => item.id === setId);
    if (!set) return [];
    return ([25, 50, 75, 100] as AlbumMilestone[])
      .filter(milestone => set.percentage >= milestone && !this.album.isMilestoneClaimed(setId, milestone));
  }

  milestoneReward(milestone: AlbumMilestone): number {
    return ({ 25: 250, 50: 500, 75: 1_000, 100: 2_500 } as const)[milestone];
  }

  claimMilestone(setId: string, milestone: AlbumMilestone): void {
    const earned = this.album.claimSetMilestone(setId, milestone);
    this.message = earned
      ? `¡Recompensa de colección! Has conseguido ${earned.toLocaleString('es-ES')} tickets.`
      : 'No se ha podido canjear esta recompensa.';
    this.refresh();
  }

  getCopies(card: DigitalAlbumCard): DigitalAlbumCard[] {
    return this.cards.filter(item => item.cardId === card.cardId);
  }

  sellAllDuplicates(): void {
    if (!this.duplicateCards.length) return;
    if (!window.confirm(`Vas a vender ${this.duplicateCards.length} cartas repetidas y conservarás una copia de cada carta. ¿Continuar?`)) return;
    const result = this.album.sellAllDuplicates();
    this.message = result.success
      ? `Venta completada: ${result.earned.toLocaleString('es-ES')} tickets.`
      : 'No se ha podido completar la venta de repetidas.';
    this.refresh();
  }

  sellDuplicate(card: DigitalAlbumCard): void {
    if (!window.confirm(`Vender «${card.name}» por ${this.album.getDuplicateSalePrice(card).toLocaleString('es-ES')} tickets? Conservarás al menos una copia.`)) return;
    const result = this.album.sellDuplicate(card.copyId);
    this.message = result.success ? `Copia vendida por ${result.earned.toLocaleString('es-ES')} tickets.` : result.reason === 'last-copy' ? 'No puedes vender la última copia de una carta.' : 'No se ha podido vender esta copia.';
    this.refresh();
  }

  sellGraded(card: DigitalAlbumCard): void {
    if (!window.confirm(`Vender «${card.name}» con CARDWISE ${card.grade} por ${Number(card['gradedValue'] ?? 0).toLocaleString('es-ES')} tickets? Se eliminará su certificado.`)) return;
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
