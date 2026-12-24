import { Injectable, inject } from '@angular/core';
import { Subject } from 'rxjs';
import { CardwiseStorageService } from './cardwise-storage.service';

export interface DailyPackQuota {
  day: string;
  freePacks: number;
  wheelUsed: boolean;
}

@Injectable({ providedIn: 'root' })
export class DigitalEconomyService {
  readonly changes$ = new Subject<void>();
  private readonly storage = inject(CardwiseStorageService);
  private readonly ticketsKey = 'cw_digital_tickets';
  private readonly coinsKey = 'cw_digital_coins';
  private readonly quotaKey = 'cw_daily_quota_v2';

  getTickets(): number {
    const stored = this.storage.get<unknown>(this.ticketsKey, null);
    const value = Number(stored);
    if (stored !== null && Number.isFinite(value) && value >= 0) return value;
    const legacyStored = this.storage.get<unknown>('cw_digital_wallet', null);
    const legacy = legacyStored === null ? 500 : Number(legacyStored);
    const migrated = Number.isFinite(legacy) && legacy > 0 ? legacy : 500;
    this.storage.set(this.ticketsKey, migrated);
    this.storage.set('cw_digital_wallet', '0');
    return migrated;
  }

  getCoins(): number {
    const value = Number(this.storage.get<unknown>(this.coinsKey, 0));
    return Number.isFinite(value) && value >= 0 ? value : 0;
  }

  canAffordTickets(amount: number): boolean {
    return Number.isFinite(amount) && amount >= 0 && this.getTickets() >= amount;
  }

  spendTickets(amount: number): boolean {
    if (!Number.isFinite(amount) || amount < 0 || !this.canAffordTickets(amount)) return false;
    const saved = this.storage.set(this.ticketsKey, this.getTickets() - amount);
    if (saved) this.changes$.next();
    return saved;
  }

  addTickets(amount: number): boolean {
    if (!Number.isFinite(amount) || amount < 0) return false;
    const saved = this.storage.set(this.ticketsKey, this.getTickets() + Math.floor(amount));
    if (saved) this.changes$.next();
    return saved;
  }

  spendCoins(amount: number): boolean {
    if (!Number.isFinite(amount) || amount < 0 || this.getCoins() < amount) return false;
    const saved = this.storage.set(this.coinsKey, this.getCoins() - amount);
    if (saved) this.changes$.next();
    return saved;
  }

  addCoins(amount: number): boolean {
    if (!Number.isFinite(amount) || amount < 0) return false;
    const saved = this.storage.set(this.coinsKey, this.getCoins() + Math.floor(amount));
    if (saved) this.changes$.next();
    return saved;
  }

  getWheelPackCredits(): number {
    return Math.max(0, Number(this.storage.get<unknown>('cw_wheel_pack_credits', 0)) || 0);
  }

  addWheelPackCredits(amount: number): boolean {
    if (!Number.isInteger(amount) || amount <= 0) return false;
    return this.storage.set('cw_wheel_pack_credits', this.getWheelPackCredits() + amount);
  }

  consumeWheelPackCredit(): boolean {
    const credits = this.getWheelPackCredits();
    return credits > 0 && this.storage.set('cw_wheel_pack_credits', credits - 1);
  }

  getDailyPackQuota(now = new Date()): DailyPackQuota {
    const day = this.localDay(now);
    const saved = this.storage.get<Partial<DailyPackQuota> | null>(this.quotaKey, null);
    if (saved?.day === day) {
      return {
        day,
        freePacks: Math.max(0, Math.min(3, Number(saved.freePacks) || 0)),
        wheelUsed: Boolean(saved.wheelUsed),
      };
    }
    const legacyFreeDay = this.storage.get<unknown>('cw_free_pack_day', '');
    const legacyWheelDay = this.storage.get<unknown>('cw_wheel_day', '');
    const legacyCount = legacyFreeDay === day
      ? Math.max(0, Math.min(3, Number(this.storage.get<unknown>('cw_free_pack_count', 0)) || 0))
      : 0;
    const migrated = { day, freePacks: legacyCount, wheelUsed: legacyWheelDay === day };
    this.storage.set(this.quotaKey, migrated);
    return migrated;
  }

  getFreePacksRemaining(now = new Date()): number {
    return Math.max(0, 3 - this.getDailyPackQuota(now).freePacks);
  }

  registerFreePackOpening(now = new Date()): boolean {
    const quota = this.getDailyPackQuota(now);
    if (quota.freePacks >= 3) return false;
    return this.writeDailyQuota({ ...quota, freePacks: quota.freePacks + 1 }, now);
  }

  rollbackFreePackOpening(now = new Date()): boolean {
    const quota = this.getDailyPackQuota(now);
    if (quota.freePacks <= 0) return false;
    return this.writeDailyQuota({ ...quota, freePacks: quota.freePacks - 1 }, now);
  }

  registerDailyWheelUse(now = new Date()): boolean {
    const quota = this.getDailyPackQuota(now);
    if (quota.wheelUsed) return false;
    return this.writeDailyQuota({ ...quota, wheelUsed: true }, now);
  }

  rollbackDailyWheelUse(now = new Date()): boolean {
    const quota = this.getDailyPackQuota(now);
    if (!quota.wheelUsed) return false;
    return this.writeDailyQuota({ ...quota, wheelUsed: false }, now);
  }

  private writeDailyQuota(quota: DailyPackQuota, now: Date): boolean {
    const day = this.localDay(now);
    const next = {
      day,
      freePacks: Math.max(0, Math.min(3, Number(quota.freePacks) || 0)),
      wheelUsed: Boolean(quota.wheelUsed),
    };
    const saved = this.storage.set(this.quotaKey, next);
    if (!saved) return false;
    this.storage.set('cw_free_pack_day', day);
    this.storage.set('cw_free_pack_count', String(next.freePacks));
    this.storage.set('cw_wheel_day', next.wheelUsed ? day : '');
    return true;
  }

  private localDay(date: Date): string {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }
}
