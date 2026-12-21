import { Component, OnInit, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { DigitalAlbumService } from '../album/digital-album.service';
import { PackCatalogService } from '../packs/pack-catalog.service';
import { TcgCardDetail } from '../../core/models/card.model';
import { TcgSetSummary } from '../packs/pack.model';

@Component({
  selector: 'cw-discover-page',
  standalone: true,
  templateUrl: './discover.page.html',
  styleUrl: './discover.page.css',
})
export class DiscoverPage implements OnInit {
  private readonly catalog = inject(PackCatalogService);
  private readonly album = inject(DigitalAlbumService);
  sets: TcgSetSummary[] = [];
  cards: TcgCardDetail[] = [];
  selectedSet: TcgSetSummary | null = null;
  searchTerm = '';
  cardSearchTerm = '';
  loading = true;
  loadingCards = false;
  message = '';
  addedIds = new Set<string>();
  private cardRefs: Array<{ id: string }> = [];
  loadingMoreCards = false;
  hasMoreCards = false;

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

  async openSet(set: TcgSetSummary): Promise<void> {
    this.selectedSet = set;
    this.cardSearchTerm = '';
    this.cards = [];
    this.loadingCards = true;
    this.message = '';
    try {
      const detail = await firstValueFrom(this.catalog.getSet(set.id));
      this.cardRefs = (detail.cards ?? []).map(ref => ({ id: ref.id }));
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
    const batch = this.cardRefs.slice(this.cards.length, this.cards.length + 30);
    try {
      const loaded = await Promise.all(batch.map(async ref => {
        try { return await firstValueFrom(this.catalog.getCard(ref.id)); }
        catch { return null; }
      }));
      this.cards = [...this.cards, ...loaded.filter((card): card is TcgCardDetail => Boolean(card?.id && card.name))];
      this.hasMoreCards = this.cards.length < this.cardRefs.length;
    } finally {
      this.loadingMoreCards = false;
    }
  }

  backToSets(): void {
    this.selectedSet = null;
    this.cards = [];
    this.cardRefs = [];
    this.hasMoreCards = false;
    this.message = '';
  }

  addToAlbum(card: TcgCardDetail): void {
    if (!this.selectedSet || !card.id || this.addedIds.has(card.id)) return;
    const image = card.image
      ? /\.(png|jpe?g|webp)(?:[?#]|$)/i.test(card.image) ? card.image : card.image.replace(/\/$/, '') + '/high.png'
      : '';
    const raw = card as unknown as Record<string, unknown>;
    const added = this.album.addCard({
      ...card,
      copyId: `cw-${card.id}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`,
      cardId: card.id,
      name: card.name,
      image,
      setId: this.selectedSet.id,
      setName: this.selectedSet.name,
      setTotal: Number(this.selectedSet.cardCount?.official ?? this.selectedSet.cardCount?.total ?? 0),
      number: card.localId,
      rarity: String(raw['rarity'] ?? ''),
    });
    if (added) {
      this.addedIds.add(card.id);
      this.message = `${card.name} añadida a tu álbum digital.`;
    } else {
      this.message = 'No se ha podido añadir la carta. Puede que ya exista esa copia.';
    }
  }

  imageUrl(card: TcgCardDetail): string {
    if (!card.image) return '';
    return /\.(png|jpe?g|webp)(?:[?#]|$)/i.test(card.image)
      ? card.image
      : card.image.replace(/\/$/, '') + '/high.png';
  }
}
