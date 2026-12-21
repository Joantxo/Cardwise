import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { PackCatalogService } from '../packs/pack-catalog.service';
import { DigitalAlbumService } from './digital-album.service';
import { DigitalAlbumCard } from './digital-album.model';

interface ResolvedAttack {
  name?: string;
  attackName?: string;
  title?: string;
  damage?: string | number;
  power?: string | number;
  effect?: string;
  text?: string;
  description?: string;
}

interface ResolvedPokemonAttack {
  name?: string;
  attackName?: string;
  title?: string;
  damage?: string | number;
  power?: string | number;
  effect?: string;
  text?: string;
  description?: string;
}

interface ResolvedPokemonType {
  types: string[];
  typeSource: 'pokedex' | 'tcg-fallback' | 'category' | 'unresolved';
  nameEn: string;
  category: string;
  hp?: string | number;
  attacks?: ResolvedAttack[];
  image?: string;
  name?: string;
}

const TYPE_NAMES: Readonly<Record<string, string>> = {
  normal: 'Normal', fire: 'Fuego', water: 'Agua', electric: 'Rayo', grass: 'Planta',
  ice: 'Hielo', fighting: 'Lucha', poison: 'Veneno', ground: 'Tierra', flying: 'Volador',
  psychic: 'Psíquico', bug: 'Bicho', rock: 'Roca', ghost: 'Fantasma', dragon: 'Dragón',
  dark: 'Siniestro', steel: 'Acero', fairy: 'Hada',
};

const OWNER_PREFIXES = /^(?:(?:team\s+rocket|rocket|blaines|blaine|mistys|misty|brocks|brock|lt\.?\s*surges|surges|surge|sab rinas|sabrinas|sabrina|giovannis|giovanni|kogas|koga|erikas|erika|falkners|falkner|clair|roxannes|roxanne|stevens|steven|wallaces|wallace|cynthias|cynthia|lances|lance|lysandres|lysandre|marnies|marnie|leons|leon)(?:'s)?\s+)/i;

const POKEMON_ALIASES: Readonly<Record<string, readonly string[]>> = {
  'mr-mime': ['mr-mime'], 'mime-jr': ['mime-jr'], farfetchd: ['farfetchd', 'farfetchd-galar'],
  sirfetchd: ['sirfetchd'], flabebe: ['flabebe'], 'type-null': ['type-null'],
  'jangmo-o': ['jangmo-o'], 'hakamo-o': ['hakamo-o'], 'kommo-o': ['kommo-o'], 'ho-oh': ['ho-oh'],
  'porygon-z': ['porygon-z'], 'mr-rime': ['mr-rime'], 'nidoran-f': ['nidoran-f'], 'nidoran-m': ['nidoran-m'],
  shaymin: ['shaymin-land'], wormadam: ['wormadam-plant'], giratina: ['giratina-altered'],
  darmanitan: ['darmanitan-standard'], keldeo: ['keldeo-ordinary'], meloetta: ['meloetta-aria'],
  tornadus: ['tornadus-incarnate'], thundurus: ['thundurus-incarnate'], landorus: ['landorus-incarnate'],
  aegislash: ['aegislash-shield'], zygarde: ['zygarde-50'], wishiwashi: ['wishiwashi-solo'],
  minior: ['minior-red-meteor'], mimikyu: ['mimikyu-disguised'], toxtricity: ['toxtricity-amped'],
  eiscue: ['eiscue-ice'], indeedee: ['indeedee-male'], morpeko: ['morpeko-full-belly'],
  urshifu: ['urshifu-single-strike'], basculegion: ['basculegion-male'], enamorus: ['enamorus-incarnate'],
  palafin: ['palafin-zero'], maushold: ['maushold-family-of-four'], dudunsparce: ['dudunsparce-two-segment'],
  squawkabilly: ['squawkabilly-green-plumage'], tatsugiri: ['tatsugiri-curly'],
  ogerpon: ['ogerpon-teal-mask'], terapagos: ['terapagos-normal'],
};

@Injectable({ providedIn: 'root' })
export class PokemonTypeResolverService {
  private readonly catalog = inject(PackCatalogService);
  private readonly album = inject(DigitalAlbumService);
  private readonly cache = new Map<string, ResolvedPokemonType>();
  private hydrationPromise: Promise<void> | null = null;

  async resolveCard(card: Record<string, unknown>): Promise<ResolvedPokemonType> {
    const cardId = String(card['cardId'] ?? card['id'] ?? '');
    const cacheKey = cardId || String(card['nameEn'] ?? card['name'] ?? '');
    const cached = this.cache.get(cacheKey);
    if (cached) return cached;
    const existingTypes = Array.isArray(card['types']) ? (card['types'] as unknown[]).map(value => String(value)) : [];
    const storedAttacks = Array.isArray(card['attacks']) ? card['attacks'] as ResolvedAttack[] : [];
    if (card['typeSource'] === 'pokedex' && existingTypes.length && card['hp'] && storedAttacks.length) {
      const resolved: ResolvedPokemonType = {
        types: existingTypes,
        typeSource: 'pokedex',
        nameEn: String(card['nameEn'] ?? card['name'] ?? ''),
        category: String(card['category'] ?? ''),
        hp: card['hp'] as string | number | undefined,
        attacks: Array.isArray(card['attacks']) ? card['attacks'] as ResolvedAttack[] : [],
        image: String(card['image'] ?? ''),
        name: String(card['name'] ?? ''),
      };
      if (cacheKey) this.cache.set(cacheKey, resolved);
      return resolved;
    }

    let detail = card;
    if (cardId && (!card['nameEn'] || !card['category'] || !card['hp'] || !storedAttacks.length)) {
      try { detail = { ...card, ...await firstValueFrom(this.catalog.getCard(cardId)) }; }
      catch { /* Continue with the data already stored on the card. */ }
    }

    const category = String(detail['category'] ?? card['category'] ?? '')
      .normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z]/g, '');
    const nameEn = String(detail['nameEn'] ?? detail['name'] ?? card['nameEn'] ?? card['name'] ?? '').trim();
    if (!['pokemon', 'pokmon'].includes(category)) {
      const result: ResolvedPokemonType = { types: [], typeSource: 'category', nameEn, category: String(detail['category'] ?? card['category'] ?? '') };
      if (cacheKey) this.cache.set(cacheKey, result);
      return result;
    }

    const cleanName = nameEn
      .replace(/\s*[-–—]?\s*(?:GX|EX|ex|VSTAR|VMAX|V-UNION|V|BREAK|LEGEND|PRIME|LV\.X)\s*$/i, '')
      .replace(/\s+(?:GX|EX|ex|VSTAR|VMAX|V-UNION|V|BREAK|LEGEND|PRIME|LV\.X)$/i, '')
      .replace(/\s*☆$/, '').trim();
    const parts = cleanName.replace(/\s+(?:and|&|\+)\s+/gi, ' & ')
      .split(/\s*(?:&|\+|\/|\band\b)\s*/i).filter(Boolean);
    const resolved: string[] = [];
    for (const part of parts) {
      let found: string[] = [];
      for (const candidate of this.candidatesFor(part)) {
        const pokemon = await this.fetchJson('https://pokeapi.co/api/v2/pokemon/' + encodeURIComponent(candidate));
        const types = this.extractTypes(pokemon);
        if (types.length) { found = types; break; }
      }
      if (!found.length) {
        for (const candidate of this.candidatesFor(part)) {
          const species = await this.fetchJson('https://pokeapi.co/api/v2/pokemon-species/' + encodeURIComponent(candidate));
          const varieties = species && Array.isArray(species['varieties']) ? species['varieties'] as Array<Record<string, unknown>> : [];
          const defaultPokemon = varieties.find(item => item['is_default'])?.['pokemon'] as Record<string, unknown> | undefined;
          const varietyName = String(defaultPokemon?.['name'] ?? '');
          if (!varietyName) continue;
          const pokemon = await this.fetchJson('https://pokeapi.co/api/v2/pokemon/' + encodeURIComponent(varietyName));
          const types = this.extractTypes(pokemon);
          if (types.length) { found = types; break; }
        }
      }
      resolved.push(...found);
    }

    const unique = [...new Set(resolved)];
    const fallback = Array.isArray(detail['types']) ? (detail['types'] as unknown[]).map(value => String(value)) :
      Array.isArray(card['types']) ? (card['types'] as unknown[]).map(value => String(value)) : [];
    const result: ResolvedPokemonType = {
      types: unique.length ? unique : fallback,
      typeSource: unique.length ? 'pokedex' : fallback.length ? 'tcg-fallback' : 'unresolved',
      nameEn,
      category: String(detail['category'] ?? card['category'] ?? ''),
      hp: (detail['hp'] ?? card['hp']) as string | number | undefined,
      attacks: Array.isArray(detail['attacks']) && detail['attacks'].length ? detail['attacks'] as ResolvedAttack[] : storedAttacks,
      image: String(detail['image'] ?? card['image'] ?? ''),
      name: String(detail['name'] ?? card['name'] ?? ''),
    };
    if (cacheKey) this.cache.set(cacheKey, result);
    return result;
  }

  async hydrateAlbum(): Promise<void> {
    if (this.hydrationPromise) return this.hydrationPromise;
    this.hydrationPromise = this.runAlbumHydration();
    try { await this.hydrationPromise; }
    finally { this.hydrationPromise = null; }
  }

  private async runAlbumHydration(): Promise<void> {
    const cards = this.album.getCards();
    const missing = cards.filter(card => {
      const category = String(card['category'] ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z]/g, '');
      const isPokemon = ['pokemon', 'pokmon'].includes(category);
      const hasAttacks = Array.isArray(card['attacks']) && (card['attacks'] as unknown[]).length > 0;
      return !!card.cardId && isPokemon && (card['typeSource'] !== 'pokedex' || !card['hp'] || !hasAttacks);
    });
    const unique = [...new Map(missing.map(card => [card.cardId, card])).values()];
    if (!unique.length) return;
    let cursor = 0;
    let changed = false;
    const worker = async (): Promise<void> => {
      while (cursor < unique.length) {
        const card = unique[cursor++];
        const resolved = await this.resolveCard(card as unknown as Record<string, unknown>);
        for (const copy of cards) {
          if (copy.cardId !== card.cardId) continue;
          copy['types'] = [...resolved.types];
          copy['typeSource'] = resolved.typeSource;
          copy['category'] = resolved.category || copy['category'] || '';
          copy['nameEn'] = resolved.nameEn || copy['nameEn'] || '';
          if (resolved.hp) copy['hp'] = resolved.hp;
          if (resolved.attacks?.length) copy['attacks'] = resolved.attacks;
          if (resolved.image) copy.image = resolved.image;
          if (resolved.name) copy.name = resolved.name;
          changed = true;
        }
      }
    };
    await Promise.all(Array.from({ length: Math.min(2, unique.length) }, () => worker()));
    if (changed) this.album.saveCards(cards);
  }

  private candidatesFor(name: string): string[] {
    let value = String(name ?? '').replace(OWNER_PREFIXES, '')
      .replace(/^(?:dark|light|shining|radiant|ancient|neo|rocket's)\s+/i, '').trim();
    const tokens = value.split(/\s+/);
    const candidates = [value];
    const regional = value.match(/^(Alolan|Galarian|Hisuian|Paldean)\s+(.+)$/i);
    if (regional) {
      const region = { alolan: 'alola', galarian: 'galar', hisuian: 'hisui', paldean: 'paldea' }[regional[1].toLowerCase()];
      candidates.unshift(regional[2] + ' ' + region);
    }
    const mega = value.match(/^Mega\s+(.+)$/i);
    if (mega) {
      candidates.unshift(mega[1] + ' mega');
      const megaX = mega[1].match(/^(.+?)\s+([XY])$/i);
      if (megaX) candidates.unshift(megaX[1] + ' mega ' + megaX[2]);
    }
    const slug = (input: string) => String(input || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '')
      .toLowerCase().replace(/♀/g, '-f').replace(/♂/g, '-m').replace(/[.’']/g, '')
      .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    const normalized = candidates.map(slug).filter(Boolean);
    for (const key of [...normalized]) if (POKEMON_ALIASES[key]) normalized.push(...POKEMON_ALIASES[key]);
    for (let index = 1; index < tokens.length; index++) normalized.push(slug(tokens.slice(index).join(' ')));
    return [...new Set(normalized.filter(Boolean))];
  }

  private extractTypes(payload: Record<string, unknown> | null): string[] {
    const entries = payload && Array.isArray(payload['types']) ? payload['types'] as Array<Record<string, unknown>> : [];
    return entries.map(entry => {
      const type = entry['type'] as Record<string, unknown> | undefined;
      return TYPE_NAMES[String(type?.['name'] ?? '')] ?? '';
    }).filter(Boolean);
  }

  private async fetchJson(url: string): Promise<Record<string, unknown> | null> {
    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), 5_000);
    try {
      const response = await fetch(url, { signal: controller.signal });
      if (!response.ok) return null;
      return await response.json() as Record<string, unknown>;
    } catch { return null; }
    finally { window.clearTimeout(timeoutId); }
  }
}
