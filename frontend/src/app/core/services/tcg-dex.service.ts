import { Injectable,inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable,timeout } from 'rxjs';
import { TcgCardDetail,TcgCardSummary } from '../models/card.model';
@Injectable({providedIn:'root'})
export class TcgDexService {
 private readonly http=inject(HttpClient);private readonly baseUrl='https://api.tcgdex.net/v2/es';
 getCardsBySet(setId:string):Observable<TcgCardSummary[]>{return this.http.get<TcgCardSummary[]>(`${this.baseUrl}/sets/${encodeURIComponent(setId)}`).pipe(timeout(12000))}
 getCard(cardId:string):Observable<TcgCardDetail>{return this.http.get<TcgCardDetail>(`${this.baseUrl}/cards/${encodeURIComponent(cardId)}`).pipe(timeout(12000))}
}