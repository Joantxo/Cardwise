import { Component, inject } from '@angular/core';
import { PhysicalCollectionService } from '../album/physical-collection.service';
import { ToppsCatalogService } from './topps-catalog.service';
import { ToppsCard, ToppsCollection } from './topps-collection.model';

const TOPPS_COLLECTIONS: ToppsCollection[] = [
  { id: 'football-chrome-ucc-2526', name: 'Topps Chrome UEFA Club Competitions 2025/26', category: 'football', year: '2025/26', image: 'https://cdn.starwebserver.se/shops/coolcard/files/cache/fgc007042-20_dup0boo61_grande.jpg?_=1778096605', productUrl: 'https://www.topps.com/pages/checklists', cardsUrl: 'https://www.topps.com/pages/checklists' },
  { id: 'merlin-uefa-2526', name: 'Topps Merlin UEFA Club Competitions 2025/26', category: 'football', year: '2025/26', productUrl: 'https://es-next.topps.com/products/topps-merlin-uefa-club-competitions-2025-26-hobby-box', cardsUrl: 'https://www.topps.com/pages/topps-ucc-merlin' },
  { id: 'barcelona-teamset-2526', name: 'Topps FC Barcelona Team Set 2025/26', category: 'football', year: '2025/26', image: 'https://cdn.shopify.com/s/files/1/0739/2015/1805/files/1c8d40170a45f277c026a82995fb9bf1f43134af_Barcelona_Product_Shot_Front_Facing_copy.png?v=1764177331', productUrl: 'https://es-next.topps.com/products/topps%C2%AE-fc-barcelona-2025-26-team-set', cardsUrl: 'https://www.soccr.cloud/en/sets/topps-fc-barcelona-official-team-set-2025-26' },
  { id: 'man-utd-teamset-2526', name: 'Topps Manchester United Team Set 2025/26', category: 'football', year: '2025/26', image: 'https://www.sportscardsdirect.co.uk/cdn/shop/files/18.png?v=1770907351', productUrl: 'https://in.topps.com/products/topps-manchester-united-2025-26-team-set', cardsUrl: 'https://www.soccr.cloud/en/sets/topps-manchester-united-official-team-set-2025-26' },
  { id: 'finest-pl-2026', name: 'Topps Finest Premier League 2026', category: 'football', year: '2026', image: 'https://parabox.co.uk/cdn/shop/files/9b3b8ef7659bbbf9119434831ac3f9f441686c0f_ECOM_26FPML_HOBBY_BOX_PRODUCT_SHOT_png.png?v=1778591783', productUrl: 'https://www.topps.com/pages/checklists', cardsUrl: 'https://www.topps.com/pages/checklists' },
  { id: 'nba-chrome-2526', name: 'Topps Chrome Basketball 2025/26', category: 'nba', year: '2025/26', image: 'https://cdn11.bigcommerce.com/s-a0ebd/images/stencil/1280x1280/products/8794/22887/2025-26-topps-chrome-basketball-hobby-box__54507.1765230777.jpg?c=2', productUrl: 'https://es-next.topps.com/products/2025-26-topps-chrome%C2%AE-basketball-hobby-box', cardsUrl: 'https://www.topps.com/pages/topps-chrome-basketball' },
  { id: 'nba-sapphire-2526', name: 'Topps Chrome Sapphire Basketball 2025/26', category: 'nba', year: '2025/26', image: 'https://tradingcardmarket.com/cdn/shop/files/202526ToppsChromeBasketballSapphireEditionBox.jpg?v=1770144964', productUrl: 'https://www.topps.com/pages/checklists', cardsUrl: 'https://www.topps.com/pages/topps-chrome-basketball' },
  { id: 'nba-inception-2526', name: 'Topps Inception Basketball 2025/26', category: 'nba', year: '2025/26', image: 'https://cdn.shopify.com/s/files/1/0662/9749/5709/files/bec740006294a4d0055d3b28075c2e94c0fa6523_26TIBK_FGC6705H_BOX_CLOSED.png?v=1781899029', productUrl: 'https://www.topps.com/products/2025-26-topps-inception-basketball-hobby-box', cardsUrl: 'https://www.topps.com/pages/checklists' },
  { id: 'nba-finest-2526', name: 'Topps Finest Basketball 2025/26', category: 'nba', year: '2025/26', image: 'https://xcdn.checklistinsider.com/public/2026/01/2025-26-Topps-Finest-Basketball-Sealed-Hobby-box.jpeg', productUrl: 'https://www.topps.com/pages/checklists', cardsUrl: 'https://www.topps.com/pages/checklists' },
  { id: 'nba-hoops-2627', name: 'Topps Hoops Basketball 2026/27', category: 'nba', year: '2026/27', image: 'https://images.stockx.com/images/2026-Topps-NBA-Hoops-Basketball-Hobby-Box.jpg?auto=compress&bg=FFFFFF&dpr=2&fit=fill&fm=webp&h=500&q=90&trim=color&updated_at=1776449232&w=700', productUrl: 'https://es.topps.com/products/2026-27-topps-hoops-basketball-hobby-box', cardsUrl: 'https://www.topps.com/pages/topps-hoops-basketball' },
  { id: 'disney-chrome-2026', name: 'Topps Chrome Disney 2026', category: 'disney', year: '2026', image: 'https://slabstat-production.s3.amazonaws.com/Listings/2026-topps-chrome-disney-hobby-box.jpg', productUrl: 'https://www.topps.com/pages/topps-chrome-disney', cardsUrl: 'https://www.topps.com/pages/topps-chrome-disney' },
  { id: 'disney-mint-2026', name: 'Topps Mint Disney 2026', category: 'disney', year: '2026', productUrl: 'https://www.topps.com/pages/topps-mint-disney', cardsUrl: 'https://www.topps.com/pages/topps-mint-disney' },
];

@Component({ selector: 'cw-topps-page', standalone: true, templateUrl: './topps.page.html', styleUrl: './topps.page.css' })
export class ToppsPage {
  private readonly catalog = inject(ToppsCatalogService);
  private readonly collection = inject(PhysicalCollectionService);
  readonly collections = TOPPS_COLLECTIONS;
  selectedCategory: 'all' | 'football' | 'nba' | 'disney' = 'all';
  selectedCollection: ToppsCollection | null = null;
  cards: ToppsCard[] = [];
  searchTerm = '';
  cardSearch = '';
  loading = false;
  message = '';
  addedIds = new Set<string>();

  get visibleCollections(): ToppsCollection[] {
    const query = this.searchTerm.trim().toLowerCase();
    return this.collections.filter(item =>
      (this.selectedCategory === 'all' || item.category === this.selectedCategory) &&
      [item.name, item.year, item.category].join(' ').toLowerCase().includes(query),
    );
  }

  get visibleCards(): ToppsCard[] {
    const query = this.cardSearch.trim().toLowerCase();
    return query ? this.cards.filter(card => [card.name, card.number, card.team, card.subset].join(' ').toLowerCase().includes(query)) : this.cards;
  }

  async openCollection(item: ToppsCollection): Promise<void> {
    this.selectedCollection = item;
    this.cards = [];
    this.cardSearch = '';
    this.loading = true;
    this.message = '';
    try {
      this.cards = await this.catalog.searchCards(item);
      if (!this.cards.length) this.message = 'No se han encontrado cartas para esta colección.';
    } catch (error) {
      this.message = error instanceof Error ? error.message : 'El catálogo Topps no está disponible en este momento.';
    } finally { this.loading = false; }
  }

  async searchCards(): Promise<void> {
    if (!this.selectedCollection || this.loading) return;
    this.loading = true;
    this.message = '';
    try {
      this.cards = await this.catalog.searchCards(this.selectedCollection, this.cardSearch);
      if (!this.cards.length) this.message = 'No hay cartas que coincidan con la búsqueda.';
    } catch (error) {
      this.message = error instanceof Error ? error.message : 'No se ha podido completar la búsqueda.';
    } finally { this.loading = false; }
  }

  add(card: ToppsCard): void {
    if (!this.selectedCollection) return;
    const saved = this.collection.addToppsCard(card, this.selectedCollection, this.selectedCollection.category);
    this.message = saved ? `${card.name} añadida a Mi álbum.` : 'No se ha podido guardar la carta.';
    if (saved && card.id) this.addedIds.add(card.id);
  }

  back(): void { this.selectedCollection = null; this.cards = []; this.message = ''; }
  productUrl(): string { return this.selectedCollection?.productUrl ?? 'https://www.topps.com/pages/checklists'; }
  checklistUrl(): string { return this.selectedCollection?.cardsUrl ?? 'https://www.topps.com/pages/checklists'; }
}
