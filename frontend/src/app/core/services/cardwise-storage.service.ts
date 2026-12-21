import { Injectable } from '@angular/core';
/** Central persistence adapter. Existing Cardwise keys and formats must remain unchanged during migration. */
@Injectable({providedIn:'root'})
export class CardwiseStorageService {
 get<T>(key:string,fallback:T):T{try{const raw=window.localStorage.getItem(key);if(raw===null)return fallback;try{return JSON.parse(raw) as T}catch{return raw as T}}catch(error){console.warn('Cardwise storage read unavailable',error);return fallback}}
 set<T>(key:string,value:T):boolean{try{window.localStorage.setItem(key,typeof value==='string'?value:JSON.stringify(value));return true}catch(error){console.warn('Cardwise storage write unavailable',error);return false}}
 remove(key:string):boolean{try{window.localStorage.removeItem(key);return true}catch(error){console.warn('Cardwise storage removal unavailable',error);return false}}
}