import { Component, OnInit, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { PhysicalCollectionService } from '../album/physical-collection.service';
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
  private readonly collection = inject(PhysicalCollectionService);
  sets: TcgSetSummary[] = [];
  cards: TcgCardDetail[] = [];
  selectedSet: TcgSetSummary | null = null;
  selectedCard: TcgCardDetail | null = null;
  selectedLanguage = 'Español';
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
    this.selectedCard = null;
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
    this.selectedCard = null;
    this.cards = [];
    this.cardRefs = [];
    this.hasMoreCards = false;
    this.message = '';
  }

  addToAlbum(card: TcgCardDetail): void {
    if (this.addedIds.has(card.id)) return;
    this.selectedCard = card;
    this.selectedLanguage = 'Español';
    this.message = '';
  }

  confirmAddToAlbum(): void {
    if (!this.selectedCard || !this.selectedSet) return;
    const raw = this.selectedCard as unknown as Record<string, unknown>;
    const added = this.collection.addFromCatalog({
      id: this.selectedCard.id,
      name: this.selectedCard.name,
      localId: this.selectedCard.localId,
      image: this.selectedCard.image,
      category: this.selectedCard.category,
      rarity: String(raw['rarity'] ?? ''),
    }, this.selectedSet, this.selectedLanguage);
    if (added) {
      this.addedIds.add(this.selectedCard.id);
      this.message = `${this.selectedCard.name} añadida a Mi álbum en ${this.selectedLanguage}.`;
      this.selectedCard = null;
    } else {
      this.message = 'No se ha podido añadir la carta a tu colección.';
    }
  }

  cancelAddToAlbum(): void {
    this.selectedCard = null;
  }

  imageUrl(card: TcgCardDetail): string {
    if (!card.image) return '';
    return /\.(png|jpe?g|webp)(?:[?#]|$)/i.test(card.image)
      ? card.image
      : card.image.replace(/\/$/, '') + '/high.png';
  }
}
