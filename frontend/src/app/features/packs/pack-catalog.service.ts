import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, catchError, timeout } from 'rxjs';
import { TcgSetDetail, TcgSetSummary } from './pack.model';
import { TcgCardDetail, TcgCardSummary } from '../../core/models/card.model';

@Injectable({ providedIn: 'root' })
export class PackCatalogService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = 'https://api.tcgdex.net/v2/es';
  private readonly fallbackUrl = 'https://api.tcgdex.net/v2/en';

  getSets(): Observable<TcgSetSummary[]> {
    return this.request<TcgSetSummary[]>('/sets');
  }

  getCard(cardId: string): Observable<TcgCardDetail> {
    return this.request<TcgCardDetail>(`/cards/${encodeURIComponent(cardId)}`);
  }

  getSet(setId: string): Observable<TcgSetDetail> {
    return this.request<TcgSetDetail>(`/sets/${encodeURIComponent(setId)}`);
  }

  searchCards(name: string, limit = 100): Observable<TcgCardSummary[]> {
    const query = `/cards?name=${encodeURIComponent(name)}&pagination:itemsPerPage=${Math.max(1, Math.min(100, limit))}`;
    return this.request<TcgCardSummary[]>(query);
  }

  private request<T>(path: string): Observable<T> {
    return this.http.get<T>(this.baseUrl + path).pipe(
      timeout(12_000),
      catchError(() => this.http.get<T>(this.fallbackUrl + path).pipe(timeout(12_000))),
    );
  }
}
