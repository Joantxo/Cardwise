import { Component, inject } from '@angular/core';
import { DigitalEconomyService } from '../../core/services/digital-economy.service';

interface CoinPack {
  name: string;
  coins: number;
  price: string;
  featured?: boolean;
}

@Component({
  selector: 'cw-store-page',
  standalone: true,
  templateUrl: './store.page.html',
  styleUrl: './store.page.css',
})
export class StorePage {
  private readonly economy = inject(DigitalEconomyService);
  readonly packs: CoinPack[] = [
    { name: 'Bolsa inicial', coins: 200, price: '1,99 €' },
    { name: 'Bolsa aventurera', coins: 650, price: '4,99 €' },
    { name: 'Bolsa premium', coins: 1_500, price: '9,99 €', featured: true },
    { name: 'Caja de monedas', coins: 3_500, price: '19,99 €' },
    { name: 'Gran reserva', coins: 8_000, price: '39,99 €' },
    { name: 'Tesoro CARDWISE', coins: 18_000, price: '79,99 €' },
  ];
  message = '';
  get balance(): number { return this.economy.getCoins(); }
  demoPurchase(pack: CoinPack): void {
    this.message = `Tienda de demostración: la compra de ${pack.coins.toLocaleString('es-ES')} monedas no está activada. No se ha realizado ningún cobro.`;
  }
}
