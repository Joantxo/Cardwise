import { Component, inject } from '@angular/core';
import { DigitalEconomyService } from '../../core/services/digital-economy.service';
import { DailyWheelService, WheelPrize } from '../packs/daily-wheel.service';

@Component({
  selector: 'cw-wheel-page',
  standalone: true,
  templateUrl: './wheel.page.html',
  styleUrl: './wheel.page.css',
})
export class WheelPage {
  private readonly economy = inject(DigitalEconomyService);
  private readonly wheel = inject(DailyWheelService);
  readonly prizes: readonly WheelPrize[] = this.wheel.getPrizes();
  spinning = false;
  result = '';
  error = '';
  rotation = 0;

  get used(): boolean { return !this.wheel.canSpin(); }
  get credits(): number { return this.wheel.getPackCredits(); }
  get tickets(): number { return this.economy.getTickets(); }

  spin(): void {
    if (this.spinning || this.used) return;
    const draw = this.wheel.draw();
    if (!draw) return;
    this.spinning = true;
    this.error = '';
    this.result = '';
    this.rotation += 360 * 7 + (360 / this.prizes.length) * (this.prizes.length - draw.index - 0.5);
    setTimeout(() => {
      if (!this.wheel.claim(draw.prize)) {
        this.error = 'No se ha podido registrar el premio. No se ha consumido el giro.';
      } else {
        this.result = draw.prize.packs
          ? '¡Has conseguido un sobre especial para abrir cuando quieras!'
          : `¡Has conseguido ${draw.prize.tickets?.toLocaleString('es-ES')} tickets!`;
      }
      this.spinning = false;
    }, 5200);
  }
}
