import { Injectable, inject } from '@angular/core';
import { CardwiseStorageService } from '../../core/services/cardwise-storage.service';
import { DigitalEconomyService } from '../../core/services/digital-economy.service';

export interface WheelPrize {
  label: string;
  tickets?: number;
  packs?: number;
  weight: number;
}

const PRIZES: readonly WheelPrize[] = [
  { label: '2 tickets', tickets: 2, weight: 24 },
  { label: '10 tickets', tickets: 10, weight: 22 },
  { label: '50 tickets', tickets: 50, weight: 18 },
  { label: '250 tickets', tickets: 250, weight: 14 },
  { label: '1.000 tickets', tickets: 1_000, weight: 10 },
  { label: 'Sobre especial', packs: 1, weight: 2 },
];

@Injectable({ providedIn: 'root' })
export class DailyWheelService {
  private readonly storage = inject(CardwiseStorageService);
  private readonly economy = inject(DigitalEconomyService);

  canSpin(): boolean {
    return !this.economy.getDailyPackQuota().wheelUsed;
  }

  getPackCredits(): number {
    return Math.max(0, Number(this.storage.get<unknown>('cw_wheel_pack_credits', 0)) || 0);
  }

  spin(random = Math.random()): WheelPrize | null {
    if (!this.canSpin()) return null;
    const total = PRIZES.reduce((sum, prize) => sum + prize.weight, 0);
    let roll = Math.max(0, Math.min(0.999999, random)) * total;
    let selected = PRIZES[PRIZES.length - 1];
    for (const prize of PRIZES) {
      roll -= prize.weight;
      if (roll < 0) { selected = prize; break; }
    }
    if (!this.economy.registerDailyWheelUse()) return null;
    if (selected.tickets) this.economy.addTickets(selected.tickets);
    if (selected.packs) this.storage.set('cw_wheel_pack_credits', this.getPackCredits() + selected.packs);
    return selected;
  }

  consumePackCredit(): boolean {
    const credits = this.getPackCredits();
    if (credits <= 0) return false;
    return this.storage.set('cw_wheel_pack_credits', credits - 1);
  }
}
