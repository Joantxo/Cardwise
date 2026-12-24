import { Injectable, inject } from '@angular/core';
import { CardwiseStorageService } from './cardwise-storage.service';

interface StoredUsdEurRate {
  rate: number;
  date: string;
  savedAt: number;
}

@Injectable({ providedIn: 'root' })
export class CurrencyRateService {
  private readonly storage = inject(CardwiseStorageService);
  private refreshPromise: Promise<number> | null = null;
  private readonly cacheKey = 'cw_fx_usd_eur';
  private readonly maxAgeMs = 12 * 60 * 60 * 1000;

  getRate(): number {
    const saved = this.storage.get<StoredUsdEurRate | null>(this.cacheKey, null);
    const rate = Number(saved?.rate);
    return Number.isFinite(rate) && rate > 0 ? rate : 0;
  }

  async refreshIfStale(now = Date.now()): Promise<number> {
    const saved = this.storage.get<StoredUsdEurRate | null>(this.cacheKey, null);
    if (saved && Number(saved.rate) > 0 && saved.savedAt > 0 && now - saved.savedAt < this.maxAgeMs) {
      return Number(saved.rate);
    }
    if (this.refreshPromise) return this.refreshPromise;
    this.refreshPromise = this.fetchRate();
    try {
      return await this.refreshPromise;
    } finally {
      this.refreshPromise = null;
    }
  }

  private async fetchRate(): Promise<number> {
    try {
      const primary = await this.request('https://api.frankfurter.dev/v2/rate/usd/eur');
      if (primary.ok) {
        const payload = await primary.json() as { rate?: number; date?: string };
        const rate = Number(payload.rate);
        if (Number.isFinite(rate) && rate > 0) return this.save(rate, String(payload.date ?? ''));
      }
    } catch { /* Try the secondary source. */ }

    try {
      const fallback = await this.request('https://open.er-api.com/v6/latest/USD');
      if (fallback.ok) {
        const payload = await fallback.json() as { rates?: { EUR?: number }; time_last_update_utc?: string };
        const rate = Number(payload.rates?.EUR);
        if (Number.isFinite(rate) && rate > 0) return this.save(rate, String(payload.time_last_update_utc ?? ''));
      }
    } catch { /* Keep the last saved rate when both providers are unavailable. */ }
    return this.getRate();
  }

  private async request(url: string): Promise<Response> {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 6500);
    try {
      return await fetch(url, { signal: controller.signal });
    } finally {
      clearTimeout(timeout);
    }
  }

  private save(rate: number, date: string): number {
    this.storage.set<StoredUsdEurRate>(this.cacheKey, { rate, date, savedAt: Date.now() });
    return rate;
  }
}
