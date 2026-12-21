import { Injectable, inject } from '@angular/core';
import { CardwiseStorageService } from '../../core/services/cardwise-storage.service';
import { TcgSetSummary } from '../packs/pack.model';

@Injectable({ providedIn: 'root' })
export class ArenaRewardService {
  private readonly storage = inject(CardwiseStorageService);
  private readonly setKey = 'cw_arena_bonus_pack_set';

  chooseSet(sets: TcgSetSummary[], random = Math.random(), selectionRandom = Math.random()): TcgSetSummary | null {
    const eligible = sets.filter(set =>
      set.id && Number(set.cardCount?.official ?? set.cardCount?.total ?? 0) >= 5,
    );
    if (!eligible.length) return null;
    const premium = /prismatic evolutions|151|evolving skies|base set|team up|hidden fates|crown zenith|celebrations|shining legends|neo destiny|crystal guardians/i;
    const featured = /mega evolution|destined rivals|surging sparks|paldean fates|shining fates|fusion strike|lost origin|brilliant stars|evolutions|jungle|fossil|team rocket|phantasmal flames/i;
    const groups = {
      standard: eligible.filter(set => !premium.test(set.name) && !featured.test(set.name)),
      featured: eligible.filter(set => featured.test(set.name) && !premium.test(set.name)),
      premium: eligible.filter(set => premium.test(set.name)),
    };
    const available = (Object.entries(groups) as Array<[keyof typeof groups, TcgSetSummary[]]>)
      .filter(([, values]) => values.length > 0);
    const weights = { standard: 76, featured: 20, premium: 4 };
    const total = available.reduce((sum, [key]) => sum + weights[key], 0);
    let roll = Math.max(0, Math.min(0.999999, random)) * total;
    let selected = available[0][1];
    for (const [key, values] of available) {
      roll -= weights[key];
      if (roll < 0) { selected = values; break; }
    }
    const selectionRoll = Math.max(0, Math.min(0.999999, selectionRandom));
    const index = Math.min(selected.length - 1, Math.floor(selectionRoll * selected.length));
    return selected[index] ?? null;
  }

  savePendingSet(set: TcgSetSummary): boolean {
    return this.storage.set(this.setKey, { id: set.id, name: set.name });
  }

  getPendingSet(): { id: string; name: string } | null {
    const value = this.storage.get<{ id?: string; name?: string } | null>(this.setKey, null);
    return value?.id && value.name ? { id: value.id, name: value.name } : null;
  }

  clearPendingSet(): boolean {
    return this.storage.remove(this.setKey);
  }
}
