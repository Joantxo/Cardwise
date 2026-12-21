import { Component, inject } from '@angular/core';
import { DailyWheelService, WheelPrize } from './daily-wheel.service';

@Component({
  selector: 'cw-wheel-page',
  standalone: true,
  templateUrl: './wheel.page.html',
  styleUrl: './wheel.page.css',
})
export class WheelPage {
  private readonly wheel = inject(DailyWheelService);
  readonly prizes = this.wheel.getPrizes();
  spinning = false;
  completedPrize: WheelPrize | null = null;
  message = '';

  get canSpin(): boolean { return this.wheel.canSpin() && !this.spinning; }
  get credits(): number { return this.wheel.getPackCredits(); }

  spin(): void {
    if (!this.canSpin) return;
    const draw = this.wheel.draw();
    if (!draw) { this.message = 'Ya has utilizado tu tirada de hoy. Vuelve mañana.'; return; }
    this.spinning = true;
    this.completedPrize = null;
    this.message = '';
    const rotation = 360 * 7 - (360 / this.prizes.length) * draw.index - (180 / this.prizes.length);
    const disc = document.querySelector<HTMLElement>('.wheel-disc');
    if (disc) {
      disc.style.transition = 'transform 5.2s cubic-bezier(.12,.75,.12,1)';
      disc.style.transform = `rotate(${rotation}deg)`;
    }
    window.setTimeout(() => {
      if (!this.wheel.claim(draw.prize)) this.message = 'No se ha podido guardar el premio. No se ha consumido tu tirada.';
      else {
        this.completedPrize = draw.prize;
        this.message = draw.prize.packs ? 'Has conseguido un sobre especial.' : `Has conseguido ${draw.prize.tickets?.toLocaleString('es-ES')} tickets.`;
      }
      this.spinning = false;
    }, 5300);
  }
}
