import { Injectable, inject } from '@angular/core';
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
  private readonly economy = inject(DigitalEconomyService);

  canSpin(): boolean {
    return !this.economy.getDailyPackQuota().wheelUsed;
  }

  getPrizes(): readonly WheelPrize[] {
    return PRIZES;
  }

  draw(random = Math.random()): { prize: WheelPrize; index: number } | null {
    if (!this.canSpin()) return null;
    let roll = Math.max(0, Math.min(0.999999, random)) * 100;
    for (let index = 0; index < PRIZES.length; index++) {
      roll -= PRIZES[index].weight;
      if (roll < 0) return { prize: PRIZES[index], index };
    }
    return { prize: PRIZES[PRIZES.length - 1], index: PRIZES.length - 1 };
  }

  claim(prize: WheelPrize): boolean {
    if (!this.canSpin()) return false;
    if (prize.tickets && !this.economy.addTickets(prize.tickets)) return false;
    if (prize.packs && !this.economy.addWheelPackCredits(prize.packs)) {
      if (prize.tickets) this.economy.spendTickets(prize.tickets);
      return false;
    }
    if (this.economy.registerDailyWheelUse()) return true;
    if (prize.tickets) this.economy.spendTickets(prize.tickets);
    if (prize.packs) for (let index = 0; index < prize.packs; index++) this.economy.consumeWheelPackCredit();
    return false;
  }

  getPackCredits(): number {
    return this.economy.getWheelPackCredits();
  }

  consumePackCredit(): boolean {
    return this.economy.consumeWheelPackCredit();
  }

  restorePackCredit(): boolean {
    return this.economy.addWheelPackCredits(1);
  }
}
