import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { DigitalAlbumService } from '../album/digital-album.service';
import { DailyWheelService } from '../packs/daily-wheel.service';
import { PackCatalogService } from '../packs/pack-catalog.service';
import { PackOpeningService } from '../packs/pack-opening.service';
import { TcgSetSummary } from '../packs/pack.model';

export interface ArenaRankPackResult {
  setName: string;
  cardNames: string[];
}

@Injectable({ providedIn: 'root' })
export class ArenaRankRewardService {
  private readonly catalog = inject(PackCatalogService);
  private readonly opening = inject(PackOpeningService);
  private readonly album = inject(DigitalAlbumService);
  private readonly wheel = inject(DailyWheelService);

  async claim(): Promise<ArenaRankPackResult> {
    if (this.wheel.getPackCredits() <= 0) throw new Error('No tienes sobres de ascenso pendientes.');
    const sets = (await firstValueFrom(this.catalog.getSets()))
      .filter(set => Number(set.cardCount?.official ?? set.cardCount?.total ?? 0) >= 5);
    const chosenGroup = this.chooseWeightedGroup(sets);
    const alternatives = [
      ...this.shuffle(chosenGroup),
      ...this.shuffle(sets.filter(set => !chosenGroup.includes(set))),
    ];
    let lastError: unknown = null;

    for (const set of alternatives.slice(0, 18)) {
      try {
        const pulls = await this.opening.openSet(set);
        const current = this.album.getCards();
        if (!this.album.saveCards([...current, ...pulls])) throw new Error('No se pudieron guardar las cartas del sobre de ascenso.');
        if (!this.wheel.consumePackCredit()) {
          this.album.saveCards(current);
          throw new Error('No se pudo consumir el crédito del sobre de ascenso.');
        }
        return { setName: set.name, cardNames: pulls.map(card => card.name) };
      } catch (error) {
        lastError = error;
      }
    }
    throw lastError instanceof Error
      ? lastError
      : new Error('No se ha encontrado una expansión con cinco cartas e imágenes verificables.');
  }

  private chooseWeightedGroup(sets: TcgSetSummary[]): TcgSetSummary[] {
    const premium = /prismatic evolutions|151|evolving skies|base set|team up|hidden fates|crown zenith|celebrations|shining legends|neo destiny|crystal guardians/i;
    const featured = /mega evolution|destined rivals|surging sparks|paldean fates|shining fates|fusion strike|lost origin|brilliant stars|evolutions|jungle|fossil|team rocket|phantasmal flames/i;
    const groups = [
      { weight: 76, items: sets.filter(set => !premium.test(set.name) && !featured.test(set.name)) },
      { weight: 20, items: sets.filter(set => featured.test(set.name) && !premium.test(set.name)) },
      { weight: 4, items: sets.filter(set => premium.test(set.name)) },
    ].filter(group => group.items.length > 0);
    const total = groups.reduce((sum, group) => sum + group.weight, 0);
    let roll = Math.random() * total;
    for (const group of groups) {
      roll -= group.weight;
      if (roll < 0) return this.shuffle(group.items);
    }
    return this.shuffle(groups[0]?.items ?? sets);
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
