import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { PackCatalogService } from '../packs/pack-catalog.service';
import { ArenaCard } from './arena.model';
import { ArenaRulesService } from './arena-rules.service';

@Injectable({ providedIn: 'root' })
export class ArenaOpponentService {
  private readonly catalog = inject(PackCatalogService);
  private readonly rules = inject(ArenaRulesService);

  async generate(leagueIndex: number): Promise<ArenaCard[]> {
    const sets = this.shuffle(await firstValueFrom(this.catalog.getSets()))
      .filter(set => set.id && Number(set.cardCount?.official ?? set.cardCount?.total ?? 0) > 0)
      .slice(0, 18);
    const selected: ArenaCard[] = [];
    const seen = new Set<string>();

    for (const set of sets) {
      if (selected.length >= 3) break;
      try {
        const detail = await firstValueFrom(this.catalog.getSet(set.id));
        const refs = this.shuffle([...(detail.cards ?? [])]).slice(0, 14);
        for (const ref of refs) {
          if (!ref.id || seen.has(ref.id)) continue;
          seen.add(ref.id);
          try {
            const card = await firstValueFrom(this.catalog.getCard(ref.id));
            const candidate: ArenaCard = {
              ...card,
              id: card.id || ref.id,
              cardId: card.id || ref.id,
              copyId: `arena-bot-${card.id || ref.id}`,
              name: card.name || ref.name || 'Pokémon rival',
              category: card.category || 'Pokémon',
              setName: set.name,
              rarityTier: this.getRarityTier(card),
            };
            if (!this.rules.isPokemon(candidate) || !this.rules.getMoves(candidate).length) continue;
            selected.push(this.rules.createLeagueOpponent(candidate, leagueIndex));
            if (selected.length >= 3) break;
          } catch {
            // Skip individual cards unavailable from the card endpoint.
          }
        }
      } catch {
        // Continue through the set pool when a set cannot be loaded.
      }
    }

    if (selected.length < 3) {
      throw new Error('No se han podido preparar tres Pokémon rivales. Inténtalo de nuevo.');
    }
    return this.shuffle(selected).slice(0, 3);
  }

  private getRarityTier(card: ArenaCard): string {
    const rarity = String((card as unknown as Record<string, unknown>)['rarity'] ?? '').toLowerCase();
    if (/secret|hyper|special illustration|illustration rare|gold|shiny|amazing rare|radiant|ace spec|rainbow|trainer gallery|character rare/.test(rarity)) return 'legendary';
    if (/ultra rare|double rare|triple rare|vmax|vstar|full art|alternate art|alt art/.test(rarity)) return 'ultra';
    if (/rare|holo/.test(rarity)) return 'rare';
    return 'common';
  }

  private shuffle<T>(values: T[]): T[] {
    const result = [...values];
    for (let index = result.length - 1; index > 0; index--) {
      const target = Math.floor(Math.random() * (index + 1));
      [result[index], result[target]] = [result[target], result[index]];
    }
    return result;
  }
}
