import { Component, inject } from '@angular/core';
import { DigitalAlbumCard, DigitalAlbumSummary } from './digital-album.model';
import { DigitalAlbumService } from './digital-album.service';
import { PokemonTypeResolverService } from './pokemon-type-resolver.service';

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
  private readonly typeResolver = inject(PokemonTypeResolverService);
  cards: DigitalAlbumCard[] = [];
  summary: DigitalAlbumSummary = this.album.getSummary([]);
  mode: AlbumMode = 'sets';
  selectedSetId = 'all';
  searchTerm = '';
  sortMode: 'default' | 'type' | 'rarity' | 'price-desc' | 'price-asc' | 'name' = 'default';
  page = 1;
  readonly pageSize = 12;
  message = '';
  rewardOpen = false;
  rewardTitle = '';
  rewardMessage = '';

  constructor() {
    this.refresh();
    void this.typeResolver.hydrateAlbum().then(() => this.refresh());
  }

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
  slabDragging = false;
  slabPointerX = 0;
  slabPointerY = 0;
  slabRotationY = 0;
  slabRotationX = 0;

  get selectedCard(): DigitalAlbumCard | null {
    return this.cards.find(card => card.copyId === this.selectedCopyId) ?? null;
  }

  get selectedCopies(): number {
    return this.selectedCard ? this.getCopies(this.selectedCard).length : 0;
  }

  get selectedTypeLabel(): string {
    return this.selectedCard ? this.typeNames(this.selectedCard).join(', ') : 'No disponible';
  }

  openCardDetail(card: DigitalAlbumCard): void {
    this.selectedCopyId = card.copyId;
    this.slabDragging = false;
    this.slabRotationY = 0;
    this.slabRotationX = 0;
    if (card['isNew']) {
      card['isNew'] = false;
      this.album.saveCards(this.cards);
    }
  }

  closeCardDetail(): void {
    this.selectedCopyId = null;
    this.slabDragging = false;
  }

  startSlabDrag(event: PointerEvent): void {
    if (!this.selectedCard?.grade) return;
    event.preventDefault();
    this.slabDragging = true;
    this.slabPointerX = event.clientX;
    this.slabPointerY = event.clientY;
    (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
  }

  moveSlabDrag(event: PointerEvent): void {
    if (!this.slabDragging) return;
    this.slabRotationY += (event.clientX - this.slabPointerX) * 0.85;
    this.slabRotationX = Math.max(-18, Math.min(18, this.slabRotationX - (event.clientY - this.slabPointerY) * 0.55));
    this.slabPointerX = event.clientX;
    this.slabPointerY = event.clientY;
  }

  endSlabDrag(): void {
    if (!this.slabDragging) return;
    this.slabDragging = false;
    this.slabRotationY = Math.round(this.slabRotationY / 180) * 180;
    this.slabRotationX = 0;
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
    else if (this.sortMode === 'type') cards = [...cards].sort((a, b) => this.typeRank(a) - this.typeRank(b) || a.name.localeCompare(b.name, 'es'));
    else if (this.sortMode === 'rarity') cards = [...cards].sort((a, b) => this.rarityRank(b) - this.rarityRank(a) || a.name.localeCompare(b.name, 'es'));
    else cards = [...cards].sort((a, b) => this.typeRank(a) - this.typeRank(b) || this.rarityRank(b) - this.rarityRank(a) || a.name.localeCompare(b.name, 'es'));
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

  typeNames(card: DigitalAlbumCard): string[] {
    if (card['typeSource'] === 'tcg-fallback' || card['typeSource'] === 'unresolved') return ['Tipo pendiente'];
    const aliases: Record<string, string> = {
      grass: 'Planta', plant: 'Planta', planta: 'Planta', water: 'Agua', agua: 'Agua', fire: 'Fuego', fuego: 'Fuego',
      lightning: 'Rayo', electric: 'Rayo', electricity: 'Rayo', rayo: 'Rayo', electrico: 'Rayo', psychic: 'Psíquico', psíquico: 'Psíquico',
      fighting: 'Lucha', fight: 'Lucha', lucha: 'Lucha', poison: 'Veneno', veneno: 'Veneno', rock: 'Roca', roca: 'Roca',
      ground: 'Tierra', earth: 'Tierra', tierra: 'Tierra', flying: 'Volador', volador: 'Volador', bug: 'Bicho', insect: 'Bicho', bicho: 'Bicho',
      ghost: 'Fantasma', fantasma: 'Fantasma', dragon: 'Dragón', dark: 'Siniestro', darkness: 'Siniestro', siniestro: 'Siniestro',
      steel: 'Acero', metal: 'Acero', acero: 'Acero', fairy: 'Hada', hada: 'Hada', ice: 'Hielo', hielo: 'Hielo', normal: 'Normal', colorless: 'Incoloro', incoloro: 'Incoloro',
    };
    const raw = Array.isArray(card['types']) ? card['types'] : card['types'] ? [card['types']] : card['type'] ? [card['type']] : [];
    const names = [...new Set(raw.map(value => {
      const name = typeof value === 'string' ? value : String((value as Record<string, unknown>)['name'] ?? (value as Record<string, unknown>)['type'] ?? '');
      const key = name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
      return aliases[key] ?? '';
    }).filter(Boolean))];
    return names.length ? names : ['Tipo pendiente'];
  }

  typeRank(card: DigitalAlbumCard): number {
    const order = ['Planta','Agua','Fuego','Rayo','Veneno','Psíquico','Lucha','Roca','Tierra','Volador','Bicho','Fantasma','Dragón','Siniestro','Acero','Hada','Hielo','Normal','Incoloro','Entrenador','Energía','Tipo pendiente'];
    return Math.min(...this.typeNames(card).map(name => { const index = order.indexOf(name); return index < 0 ? order.length : index; }));
  }

  rarityRank(card: DigitalAlbumCard): number {
    const rarity = String(card.rarity ?? '').toLowerCase();
    if (/common|com[uú]n/.test(rarity)) return 0;
    if (/uncommon|infrecuente|poco com[uú]n/.test(rarity)) return 1;
    if (/special illustration|rara ilustraci[oó]n especial/.test(rarity)) return 6;
    if (/hyper|hiper|secret|secreta|gold|oro|rainbow|arco[ií]ris|ace spec/.test(rarity)) return 7;
    if (/ultra rare|ultra rara|illustration rare|rara ilustraci[oó]n|amazing rare|shiny|radiant|brillante/.test(rarity)) return 5;
    if (/double rare|doble rara/.test(rarity)) return 4;
    if (/rare|rara|holo|hologr[aá]fica/.test(rarity)) return 3;
    return 2;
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
    if (result.success) this.showReward('¡Venta completada!', `Has conseguido ${result.earned.toLocaleString('es-ES')} tickets.`);
    this.refresh();
  }

  sellDuplicate(card: DigitalAlbumCard): void {
    if (!window.confirm(`Vender «${card.name}» por ${this.album.getDuplicateSalePrice(card).toLocaleString('es-ES')} tickets? Conservarás al menos una copia.`)) return;
    const result = this.album.sellDuplicate(card.copyId);
    this.message = result.success ? `Copia vendida por ${result.earned.toLocaleString('es-ES')} tickets.` : result.reason === 'last-copy' ? 'No puedes vender la última copia de una carta.' : 'No se ha podido vender esta copia.';
    if (result.success) this.showReward('¡Carta vendida!', `Has conseguido ${result.earned.toLocaleString('es-ES')} tickets.`);
    this.refresh();
  }

  sellGraded(card: DigitalAlbumCard): void {
    if (!window.confirm(`Vender «${card.name}» con CARDWISE ${card.grade} por ${Number(card['gradedValue'] ?? 0).toLocaleString('es-ES')} tickets? Se eliminará su certificado.`)) return;
    const result = this.album.sellGradedCard(card.copyId);
    this.message = result.success ? `Carta gradeada vendida por ${result.earned.toLocaleString('es-ES')} tickets.` : 'No se ha podido vender la carta gradeada.';
    if (result.success) this.showReward('¡Carta vendida!', `Has conseguido ${result.earned.toLocaleString('es-ES')} tickets.`);
    this.refresh();
  }

  private showReward(title: string, message: string): void {
    this.rewardTitle = title;
    this.rewardMessage = message;
    this.rewardOpen = true;
  }

  closeReward(): void { this.rewardOpen = false; }

  duplicatePrice(card: DigitalAlbumCard): number { return this.album.getDuplicateSalePrice(card); }
  gradedValueLabel(card: DigitalAlbumCard): string { return Number(card['gradedValue'] ?? 0).toLocaleString('es-ES'); }

  imageUrl(value?: string): string {
    if (!value) return '';
    return /\.(png|jpe?g|webp)(?:[?#]|$)/i.test(value) ? value : value.replace(/\/$/, '') + '/high.png';
  }
}
