import { Injectable, inject } from '@angular/core';
import { CardwiseStorageService } from '../../core/services/cardwise-storage.service';
import { TcgSetSummary } from '../packs/pack.model';

@Injectable({ providedIn: 'root' })
export class ArenaRewardService {
  private readonly storage = inject(CardwiseStorageService);
  private readonly setKey = 'cw_arena_bonus_pack_set';
  private readonly premium = /prismatic evolutions|151|evolving skies|base set|team up|hidden fates|crown zenith|celebrations|shining legends|neo destiny|crystal guardians/i;
  private readonly featured = /mega evolution|destined rivals|surging sparks|paldean fates|shining fates|fusion strike|lost origin|brilliant stars|evolutions|jungle|fossil|team rocket|phantasmal flames/i;

  chooseSet(sets: TcgSetSummary[], random = Math.random(), selectionRandom = Math.random()): TcgSetSummary | null {
    const eligible = sets.filter(set =>
      set.id && Math.max(Number(set.cardCount?.official ?? 0), Number(set.cardCount?.total ?? 0)) >= 5,
    );
    if (!eligible.length) return null;
    const groups = {
      standard: eligible.filter(set => !this.premium.test(set.name) && !this.featured.test(set.name)),
      featured: eligible.filter(set => this.featured.test(set.name) && !this.premium.test(set.name)),
      premium: eligible.filter(set => this.premium.test(set.name)),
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

  getTier(set: TcgSetSummary): 'standard' | 'featured' | 'premium' {
    if (this.premium.test(set.name)) return 'premium';
    if (this.featured.test(set.name)) return 'featured';
    return 'standard';
  }

  getFallbackSets(sets: TcgSetSummary[], excludedId = ''): TcgSetSummary[] {
    const pending = this.getPendingSet();
    if (!pending) return [];
    return sets.filter(set => set.id !== excludedId &&
      Math.max(Number(set.cardCount?.official ?? 0), Number(set.cardCount?.total ?? 0)) >= 5 &&
      this.getTier(set) === pending.tier,
    );
  }

  savePendingSet(set: TcgSetSummary): boolean {
    return this.storage.set(this.setKey, { id: set.id, name: set.name, tier: this.getTier(set) });
  }

  getPendingSet(): { id: string; name: string; tier: 'standard' | 'featured' | 'premium' } | null {
    const value = this.storage.get<{ id?: string; name?: string; tier?: 'standard' | 'featured' | 'premium' } | null>(this.setKey, null);
    if (!value?.id || !value.name) return null;
    return { id: value.id, name: value.name, tier: value.tier ?? this.getTier({ id: value.id, name: value.name }) };
  }

  clearPendingSet(): boolean {
    return this.storage.remove(this.setKey);
  }
}
