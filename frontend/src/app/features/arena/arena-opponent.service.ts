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
    // TCGdex may omit cardCount from summaries; set detail is the authoritative source.
    const sets = this.shuffle(await firstValueFrom(this.catalog.getSets()))
      .filter(set => Boolean(set.id && set.name))
      .slice(0, 24);
    const setDetails = await Promise.all(sets.map(async set => {
      try {
        const detail = await firstValueFrom(this.catalog.getSet(set.id));
        return this.shuffle([...(detail.cards ?? [])]).slice(0, 14).map(ref => ({ ref, set }));
      } catch {
        return [];
      }
    }));
    const candidates = this.shuffle(setDetails.flat()).filter(item => Boolean(item.ref.id));
    const selected: ArenaCard[] = [];
    const seen = new Set<string>();

    for (let cursor = 0; cursor < candidates.length && selected.length < 3; cursor += 8) {
      const batch = candidates.slice(cursor, cursor + 8).filter(item => {
        if (seen.has(item.ref.id)) return false;
        seen.add(item.ref.id);
        return true;
      });
      const results = await Promise.all(batch.map(async ({ ref, set }) => {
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
          return this.rules.isPokemon(candidate) && this.rules.getMoves(candidate).length
            ? this.rules.createLeagueOpponent(candidate, leagueIndex)
            : null;
        } catch {
          return null;
        }
      }));
      for (const candidate of results) {
        if (candidate && selected.length < 3) selected.push(candidate);
      }
    }

    if (selected.length < 3) {
      throw new Error('No se han podido preparar tres Pokémon rivales. Inténtalo de nuevo.');
    }
    return this.shuffle(selected).slice(0, 3);
  }

  private getRarityTier(card: unknown): string {
    const raw = card as Record<string, unknown>;
    const rarity = String(raw['rarity'] ?? '').toLowerCase();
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
