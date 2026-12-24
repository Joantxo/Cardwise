import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, catchError, forkJoin, map, of, timeout } from 'rxjs';
import { TcgSetDetail, TcgSetSummary } from './pack.model';
import { TcgCardDetail, TcgCardSummary } from '../../core/models/card.model';

@Injectable({ providedIn: 'root' })
export class PackCatalogService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = 'https://api.tcgdex.net/v2/es';
  private readonly fallbackUrl = 'https://api.tcgdex.net/v2/en';

  getSets(): Observable<TcgSetSummary[]> {
    // Match the original index.html: load both language catalogues and merge them.
    // TCGdex can return different/incomplete set summaries per language.
    const spanish$ = this.http.get<TcgSetSummary[]>(this.baseUrl + '/sets').pipe(
      timeout(9_000),
      catchError(() => of([] as TcgSetSummary[])),
    );
    const english$ = this.http.get<TcgSetSummary[]>(this.fallbackUrl + '/sets').pipe(
      timeout(9_000),
      catchError(() => of([] as TcgSetSummary[])),
    );
    return forkJoin({ spanish: spanish$, english: english$ }).pipe(map(({ spanish, english }) => {
      const merged = new Map<string, TcgSetSummary>();
      for (const set of english) {
        if (!set?.id) continue;
        merged.set(set.id, { ...set, name: this.localizedName(set.name), nameEn: this.localizedName(set.name) });
      }
      for (const set of spanish) {
        if (!set?.id) continue;
        const previous = merged.get(set.id) ?? {} as TcgSetSummary;
        const spanishName = this.localizedName(set.name);
        merged.set(set.id, {
          ...previous,
          ...set,
          name: spanishName || previous.name,
          nameEn: previous.nameEn || this.localizedName(previous.name) || spanishName,
          serie: (() => {
            const serie = set.serie ?? previous.serie;
            return serie ? { ...serie, name: this.localizedName(serie.name) } : undefined;
          })(),
          cardCount: { ...(previous.cardCount ?? {}), ...(set.cardCount ?? {}) },
        });
      }
      if (!merged.size) throw new Error('TCGdex no ha devuelto ninguna expansión en español ni en inglés.');
      return [...merged.values()];
    }));
  }

  getCard(cardId: string): Observable<TcgCardDetail> {
    const path = `/cards/${encodeURIComponent(cardId)}`;
    const es$ = this.http.get<TcgCardDetail & Record<string, unknown>>(this.baseUrl + path).pipe(timeout(12_000), catchError(() => of(null)));
    const en$ = this.http.get<TcgCardDetail & Record<string, unknown>>(this.fallbackUrl + path).pipe(timeout(12_000), catchError(() => of(null)));
    return forkJoin({ es: es$, en: en$ }).pipe(map(({ es, en }) => {
      if (!es && !en) throw new Error('No se ha podido cargar la carta ' + cardId + ' en TCGdex.');
      const spanish = (es ?? {}) as TcgCardDetail & Record<string, unknown>;
      const english = (en ?? {}) as TcgCardDetail & Record<string, unknown>;
      const merged = { ...english, ...spanish } as TcgCardDetail & Record<string, unknown>;
      merged['nameEn'] = english['name'] ?? spanish['name'] ?? '';
      merged['name'] = spanish['name'] ?? english['name'] ?? '';
      const hp = spanish['hp'] ?? english['hp'];
      const image = spanish['image'] ?? english['image'];
      merged['hp'] = hp === null || hp === undefined ? undefined : String(hp);
      merged['image'] = image === null || image === undefined ? undefined : String(image);
      merged['types'] = Array.isArray(spanish['types']) && spanish['types'].length ? spanish['types'] : Array.isArray(english['types']) ? english['types'] : [];
      merged['category'] = spanish['category'] ?? english['category'] ?? '';
      merged['attacks'] = Array.isArray(spanish['attacks']) && spanish['attacks'].length ? spanish['attacks'] : Array.isArray(english['attacks']) ? english['attacks'] : [];
      const englishSet = (english['set'] as Record<string, unknown> | undefined) ?? {};
      const spanishSet = (spanish['set'] as Record<string, unknown> | undefined) ?? {};
      const setId = String(spanishSet['id'] ?? englishSet['id'] ?? '');
      merged['set'] = setId ? { ...englishSet, ...spanishSet, id: setId } : undefined;
      const esPricing = (spanish['pricing'] as Record<string, unknown> | undefined) ?? {};
      const enPricing = (english['pricing'] as Record<string, unknown> | undefined) ?? {};
      merged['pricing'] = { ...enPricing, ...esPricing, cardmarket: esPricing['cardmarket'] ?? enPricing['cardmarket'] ?? null, tcgplayer: esPricing['tcgplayer'] ?? enPricing['tcgplayer'] ?? null };
      const variants = new Map<string, Record<string, unknown>>();
      const enVariants = Array.isArray(english['variants_detailed']) ? english['variants_detailed'] as Array<Record<string, unknown>> : [];
      const esVariants = Array.isArray(spanish['variants_detailed']) ? spanish['variants_detailed'] as Array<Record<string, unknown>> : [];
      for (const variant of enVariants) variants.set(String(variant['variantId'] ?? variant['type'] ?? ''), variant);
      for (const variant of esVariants) {
        const key = String(variant['variantId'] ?? variant['type'] ?? '');
        const previous = variants.get(key) ?? {};
        const previousPricing = (previous['pricing'] as Record<string, unknown> | undefined) ?? {};
        const nextPricing = (variant['pricing'] as Record<string, unknown> | undefined) ?? {};
        variants.set(key, { ...previous, ...variant, pricing: { ...previousPricing, ...nextPricing, cardmarket: nextPricing['cardmarket'] ?? previousPricing['cardmarket'] ?? null } });
      }
      merged['variants_detailed'] = [...variants.values()];
      return merged;
    }));
  }

  getSet(setId: string): Observable<TcgSetDetail> {
    const path = `/sets/${encodeURIComponent(setId)}`;
    const spanish$ = this.http.get<TcgSetDetail>(this.baseUrl + path).pipe(
      timeout(12_000),
      catchError(() => of(null)),
    );
    const english$ = this.http.get<TcgSetDetail>(this.fallbackUrl + path).pipe(
      timeout(12_000),
      catchError(() => of(null)),
    );
    return forkJoin({ spanish: spanish$, english: english$ }).pipe(map(({ spanish, english }) => {
      if (!spanish && !english) throw new Error('No se ha podido cargar la expansión ' + setId + ' en TCGdex.');
      const merged = { ...(english ?? {}), ...(spanish ?? {}) } as TcgSetDetail;
      merged.nameEn = this.localizedName(english?.name) || this.localizedName(merged.name);
      merged.name = this.localizedName(spanish?.name) || this.localizedName(english?.name);
      const cards = new Map<string, NonNullable<TcgSetDetail['cards']>[number]>();
      for (const card of english?.cards ?? []) if (card?.id) cards.set(card.id, card);
      for (const card of spanish?.cards ?? []) {
        if (!card?.id) continue;
        cards.set(card.id, { ...(cards.get(card.id) ?? {}), ...card });
      }
      merged.cards = [...cards.values()];
      merged.cardCount = { ...(english?.cardCount ?? {}), ...(spanish?.cardCount ?? {}) };
      return merged;
    }));
  }

  searchCards(name: string, limit = 100): Observable<TcgCardSummary[]> {
    const query = `/cards?name=${encodeURIComponent(name)}&pagination:itemsPerPage=${Math.max(1, Math.min(100, limit))}`;
    return this.request<TcgCardSummary[]>(query);
  }

  private localizedName(value: unknown): string {
    if (typeof value === 'string') return value;
    if (value && typeof value === 'object') {
      const names = value as Record<string, unknown>;
      const candidate = names['es'] ?? names['en'] ?? Object.values(names).find(item => typeof item === 'string');
      return typeof candidate === 'string' ? candidate : '';
    }
    return '';
  }

  private request<T>(path: string): Observable<T> {
    return this.http.get<T>(this.baseUrl + path).pipe(
      timeout(12_000),
      catchError(() => this.http.get<T>(this.fallbackUrl + path).pipe(timeout(12_000))),
    );
  }
}
