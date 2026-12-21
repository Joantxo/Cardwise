import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, timeout } from 'rxjs';
import { TcgSetDetail, TcgSetSummary } from './pack.model';
import { TcgCardDetail } from '../../core/models/card.model';

@Injectable({ providedIn: 'root' })
export class PackCatalogService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = 'https://api.tcgdex.net/v2/es';

  getSets(): Observable<TcgSetSummary[]> {
    return this.http.get<TcgSetSummary[]>(`${this.baseUrl}/sets`).pipe(timeout(12_000));
  }

  getCard(cardId: string): Observable<TcgCardDetail> {
    return this.http.get<TcgCardDetail>(`${this.baseUrl}/cards/${encodeURIComponent(cardId)}`).pipe(timeout(12_000));
  }

  getSet(setId: string): Observable<TcgSetDetail> {
    return this.http.get<TcgSetDetail>(
      `${this.baseUrl}/sets/${encodeURIComponent(setId)}`,
    ).pipe(timeout(12_000));
  }
}
