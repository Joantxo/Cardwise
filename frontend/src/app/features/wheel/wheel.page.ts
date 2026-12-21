import { Component, inject } from '@angular/core';
import { DigitalEconomyService } from '../../core/services/digital-economy.service';

interface WheelPrize { label: string; tickets?: number; packs?: number; weight: number; }

@Component({
  selector: 'cw-wheel-page',
  standalone: true,
  templateUrl: './wheel.page.html',
  styleUrl: './wheel.page.css',
})
export class WheelPage {
  private readonly economy = inject(DigitalEconomyService);
  readonly prizes: WheelPrize[] = [
    { label: '2 tickets', tickets: 2, weight: 24 },
    { label: '10 tickets', tickets: 10, weight: 22 },
    { label: '50 tickets', tickets: 50, weight: 18 },
    { label: '250 tickets', tickets: 250, weight: 14 },
    { label: '1.000 tickets', tickets: 1000, weight: 10 },
    { label: 'Sobre especial', packs: 1, weight: 2 },
  ];
  spinning = false;
  result = '';
  error = '';
  rotation = 0;

  get used(): boolean { return this.economy.getDailyPackQuota().wheelUsed; }
  get credits(): number { return this.economy.getWheelPackCredits(); }
  get tickets(): number { return this.economy.getTickets(); }

  spin(): void {
    if (this.spinning || this.used) return;
    this.spinning = true;
    this.error = '';
    this.result = '';
    const total = this.prizes.reduce((sum, prize) => sum + prize.weight, 0);
    let roll = Math.random() * total;
    let selected = this.prizes[this.prizes.length - 1];
    for (const prize of this.prizes) {
      roll -= prize.weight;
      if (roll <= 0) { selected = prize; break; }
    }
    const index = this.prizes.indexOf(selected);
    this.rotation += 360 * 7 + (360 / this.prizes.length) * (this.prizes.length - index - 0.5);
    setTimeout(() => {
      const granted = selected.packs
        ? this.economy.addWheelPackCredits(selected.packs)
        : this.economy.addTickets(selected.tickets ?? 0);
      if (!granted || !this.economy.registerDailyWheelUse()) {
        this.error = 'No se ha podido registrar el premio. No se ha consumido el giro.';
      } else {
        this.result = selected.packs
          ? '¡Has conseguido un sobre especial para abrir cuando quieras!'
          : `¡Has conseguido ${selected.tickets?.toLocaleString('es-ES')} tickets!`;
      }
      this.spinning = false;
    }, 5200);
  }
}
