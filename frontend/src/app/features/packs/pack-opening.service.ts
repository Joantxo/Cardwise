import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { DigitalAlbumCard } from '../album/digital-album.model';
import { TcgCardDetail } from '../../core/models/card.model';
import { PackCatalogService } from './pack-catalog.service';
import { TcgSetSummary } from './pack.model';
import { packArtworkCandidates } from './pack-artwork';

@Injectable({ providedIn: 'root' })
export class PackOpeningService {
  private readonly catalog = inject(PackCatalogService);
  private readonly artworkCache = new Map<string, string>();
  private readonly validationCache = new Map<string, boolean>();
  private readonly validationPromises = new Map<string, Promise<boolean>>();

  async validateCatalog(
    sets: TcgSetSummary[],
    onProgress?: (completed: number, total: number) => void,
    onValidSet?: (set: TcgSetSummary) => void,
  ): Promise<TcgSetSummary[]> {
    // Keep the original CARDWISE rule: show only expansions with real pack art
    // and at least five verifiable card images. cardCount is optional metadata,
    // so the actual set detail is the source of truth.
    const candidates = sets
      .filter(set => Boolean(set.id && set.name))
      .sort((a, b) => (b.releaseDate ?? '').localeCompare(a.releaseDate ?? ''));
    const valid: TcgSetSummary[] = [];
    let cursor = 0;
    let completed = 0;
    const worker = async (): Promise<void> => {
      while (cursor < candidates.length) {
        const set = candidates[cursor++];
        const isValid = await this.validateSet(set);
        if (isValid) {
          valid.push(set);
          onValidSet?.(set);
        }
        completed += 1;
        onProgress?.(completed, candidates.length);
      }
    };
    await Promise.all(Array.from({ length: 3 }, () => worker()));
    return valid.sort((a, b) => (b.releaseDate ?? '').localeCompare(a.releaseDate ?? ''));
  }

  private async validateSet(set: TcgSetSummary): Promise<boolean> {
    const cached = this.validationCache.get(set.id);
    if (cached !== undefined) return cached;
    const existing = this.validationPromises.get(set.id);
    if (existing) return existing;
    const pending = (async (): Promise<boolean> => {
      // Load expansion metadata and known booster art in parallel. Some TCGdex
      // sets have no HoloBrook booster mapping but do expose their own set logo.
      const detailPromise = firstValueFrom(this.catalog.getSet(set.id));
      const boosterPromise = Promise.any(packArtworkCandidates(set).map(candidate =>
        this.findWorkingImage(candidate, 6500, false).then(loaded => {
          if (!loaded) throw new Error('Pack artwork unavailable');
          return loaded;
        }),
      )).catch(() => null);
      try {
        const [detail, boosterArtwork] = await Promise.all([detailPromise, boosterPromise]);
        const artwork = boosterArtwork || await this.findWorkingSetLogo(detail.logo || set.logo);
        if (!artwork) {
          this.validationCache.set(set.id, false);
          return false;
        }
        const refs = (detail.cards ?? []).filter(ref => Boolean(ref.id || ref.image)).slice(0, 20);
        const checks = await Promise.all(refs.map(async ref => {
          let image = ref.image;
          if (!image && ref.id) {
            try { image = (await firstValueFrom(this.catalog.getCard(ref.id))).image; }
            catch { return false; }
          }
          return Boolean(image && await this.findWorkingImage(image, 5000));
        }));
        const valid = checks.filter(Boolean).length >= 5;
        this.validationCache.set(set.id, valid);
        if (valid) this.artworkCache.set(set.id, artwork);
        return valid;
      } catch {
        this.validationCache.set(set.id, false);
        return false;
      }
    })();
    this.validationPromises.set(set.id, pending);
    try { return await pending; }
    finally { this.validationPromises.delete(set.id); }
  }

  private async findWorkingSetLogo(value?: string): Promise<string | null> {
    if (!value) return null;
    const raw = String(value).trim();
    const candidates = /\\.(png|jpe?g|webp)(?:[?#]|$)/i.test(raw)
      ? [raw]
      : [raw, raw + '.png', raw + '.webp', raw + '/logo.png'];
    for (const url of [...new Set(candidates)]) {
      const loaded = await new Promise<boolean>(resolve => {
        const image = new Image();
        const timer = window.setTimeout(() => finish(false), 5000);
        const finish = (ok: boolean) => {
          window.clearTimeout(timer);
          image.onload = null;
          image.onerror = null;
          resolve(ok && image.naturalWidth > 0 && image.naturalHeight > 0);
        };
        image.onload = () => finish(true);
        image.onerror = () => finish(false);
        image.src = url;
      });
      if (loaded) return url;
    }
    return null;
  }
  clearValidationCache(): void {
    this.validationCache.clear();
    this.artworkCache.clear();
    this.validationPromises.clear();
  }

  getPackArtwork(set: TcgSetSummary): string {
    return this.artworkCache.get(set.id) ?? packArtworkCandidates(set)[0] ?? '';
  }

  async openSet(set: TcgSetSummary): Promise<DigitalAlbumCard[]> {
    const detail = await firstValueFrom(this.catalog.getSet(set.id));
    const uniqueRefs = [...new Map(
      this.shuffle([...(detail.cards ?? [])]).filter(ref => Boolean(ref.id)).map(ref => [ref.id, ref]),
    ).values()];
    const cards: DigitalAlbumCard[] = [];

    for (let cursor = 0; cursor < uniqueRefs.length && cards.length < 5; cursor += 8) {
      const batch = uniqueRefs.slice(cursor, cursor + 8);
      const results = await Promise.all(batch.map(async ref => {
        try {
          const card = await firstValueFrom(this.catalog.getCard(ref.id));
          const raw = card as unknown as Record<string, unknown>;
          const image = await this.findWorkingImage(card.image || ref.image);
          if (!card.name || !image) return null;
          return {
            ...card,
            copyId: this.createCopyId(ref.id),
            cardId: card.id || ref.id,
            name: card.name,
            image,
            setId: set.id,
            setName: set.name,
            setTotal: Math.max(Number(set.cardCount?.official ?? 0), Number(set.cardCount?.total ?? 0)),
            number: card.localId || ref.localId || '',
            hp: card.hp || raw['hitPoints'] || null,
            types: Array.isArray(card.types) ? card.types.map(String) : card.types ? [String(card.types)] : [],
            typeSource: Array.isArray(card.types) && card.types.length ? 'tcgdex' : 'unresolved',
            category: card.category || '',
            nameEn: String(raw['nameEn'] ?? card.name),
            rarity: String(raw['rarity'] ?? 'Rareza no indicada'),
            rarityTier: this.getRarityTier(card, set.id),
            rarityRaw: String(raw['rarity'] ?? ''),
            isHolo: Boolean((raw['variants'] as Record<string, unknown> | undefined)?.['holo']) ||
              (Array.isArray(raw['variants_detailed']) && raw['variants_detailed'].some(value =>
                this.normalize((value as Record<string, unknown>)['type']) === 'holo',
              )),
            grade: '',
            obtained: new Date().toISOString(),
          } as DigitalAlbumCard;
        } catch {
          return null;
        }
      }));
      for (const card of results) {
        if (card && cards.length < 5) cards.push(card);
      }
    }

    if (cards.length !== 5) {
      throw new Error(`La expansión ${set.name} no ha proporcionado cinco cartas con imagen verificable.`);
    }
    const rarityOrder: Record<string, number> = { common: 0, rare: 1, ultra: 2, legendary: 3, mythic: 4 };
    return cards.sort((a, b) => (rarityOrder[String(a.rarityTier)] ?? 0) - (rarityOrder[String(b.rarityTier)] ?? 0));
  }

  async openRandom(sets: TcgSetSummary[]): Promise<DigitalAlbumCard[]> {
    // cardCount is optional in TCGdex summaries; let openSet verify the actual card data.
    const candidates = this.shuffle(sets.filter(set => Boolean(set.id && set.name))).slice(0, 18);
    for (const set of candidates) {
      try {
        return await this.openSet(set);
      } catch {
        // Continue with another expansion when the current one cannot provide five valid cards.
      }
    }
    throw new Error('No se han podido obtener cinco cartas con imagen de ninguna expansión disponible. No se ha consumido ningún saldo.');
  }

  resolveImage(value?: string): string {
    if (!value) return '';
    const url = String(value);
    if (/\.(png|jpe?g|webp)(?:[?#]|$)/i.test(url)) return url;
    return url.replace(/\/$/, '') + '/high.png';
  }

  private async findWorkingImage(value?: string, timeoutMs = 5000, tryAlternatives = true): Promise<string | null> {
    if (!value) return null;
    const original = this.resolveImage(value);
    const base = original.replace(/\/(high|low)\.(png|webp|jpe?g)(?=([?#]|$))/i, '');
    const candidates = tryAlternatives ? [...new Set([original, base + '/high.webp', base + '/low.png', base + '/low.webp'])] : [original];
    for (const url of candidates) {
      const loaded = await new Promise<boolean>(resolve => {
        const image = new Image();
        const timer = window.setTimeout(() => finish(false), timeoutMs);
        const finish = (ok: boolean) => {
          window.clearTimeout(timer);
          image.onload = null;
          image.onerror = null;
          resolve(ok && image.naturalWidth > 0 && image.naturalHeight > 0);
        };
        image.onload = () => finish(true);
        image.onerror = () => finish(false);
        image.src = url;
      });
      if (loaded) return url;
    }
    return null;
  }

  private getRarityTier(card: TcgCardDetail, setId: string): string {
    const raw = card as unknown as Record<string, unknown>;
    const rarity = this.normalize([raw['rarity'], raw['rarityRaw'], raw['variant'], raw['variantName']].filter(Boolean).join(' '));
    const name = this.normalize(card.name);
    const holo = Boolean((raw['variants'] as Record<string, unknown> | undefined)?.['holo']);
    const number = String(card.localId ?? '').replace(/^0+/, '');
    if (/secret|hyper|special illustration|illustration rare|gold|shiny|amazing rare|radiant|ace spec|rainbow|trainer gallery|character rare/.test(rarity)) return 'legendary';
    if (setId.toLowerCase() === 'base1' && number === '4' && name.includes('charizard') && holo) return 'mythic';
    if (/vmax|vstar|\bgx\b|\bex\b|alternate art|alt art|full art|double rare|triple rare|tag team|ultra rare/.test(rarity + ' ' + name)) return 'ultra';
    if (holo || /rare|uncommon|infrequent|holographic/.test(rarity)) return 'rare';
    return 'common';
  }

  private normalize(value: unknown): string {
    return String(value ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  }

  private shuffle<T>(values: T[]): T[] {
    const result = [...values];
    for (let index = result.length - 1; index > 0; index--) {
      const target = Math.floor(Math.random() * (index + 1));
      [result[index], result[target]] = [result[target], result[index]];
    }
    return result;
  }

  private createCopyId(cardId: string): string {
    return `cw-${cardId}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
  }
}
