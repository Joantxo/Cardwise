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

  getPrizes(): readonly WheelPrize[] {
    return PRIZES;
  }

  draw(random = Math.random()): { prize: WheelPrize; index: number } | null {
    if (!this.canSpin()) return null;
    const total = PRIZES.reduce((sum, prize) => sum + prize.weight, 0);
    let roll = Math.max(0, Math.min(0.999999, random)) * total;
    for (let index = 0; index < PRIZES.length; index++) {
      roll -= PRIZES[index].weight;
      if (roll < 0) return { prize: PRIZES[index], index };
    }
    return { prize: PRIZES[PRIZES.length - 1], index: PRIZES.length - 1 };
  }

  claim(prize: WheelPrize): boolean {
    if (!this.canSpin()) return false;
    const previousCredits = this.getPackCredits();
    if (prize.tickets && !this.economy.addTickets(prize.tickets)) return false;
    if (prize.packs && !this.storage.set('cw_wheel_pack_credits', previousCredits + prize.packs)) return false;
    if (this.economy.registerDailyWheelUse()) return true;
    if (prize.tickets) this.economy.spendTickets(prize.tickets);
    if (prize.packs) this.storage.set('cw_wheel_pack_credits', previousCredits);
    return false;
  }

  getPackCredits(): number {
    return Math.max(0, Number(this.storage.get<unknown>('cw_wheel_pack_credits', 0)) || 0);
  }

  consumePackCredit(): boolean {
    const credits = this.getPackCredits();
    if (credits <= 0) return false;
    return this.storage.set('cw_wheel_pack_credits', credits - 1);
  }

  restorePackCredit(): boolean {
    return this.storage.set('cw_wheel_pack_credits', this.getPackCredits() + 1);
  }
}
