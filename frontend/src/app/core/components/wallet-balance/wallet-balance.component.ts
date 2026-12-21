import { Component, inject } from '@angular/core';
import { DigitalEconomyService } from '../../services/digital-economy.service';

@Component({
  selector: 'cw-wallet-balance',
  standalone: true,
  templateUrl: './wallet-balance.component.html',
  styleUrl: './wallet-balance.component.css',
})
export class WalletBalanceComponent {
  private readonly economy = inject(DigitalEconomyService);
  get coins(): number { return this.economy.getCoins(); }
  get tickets(): number { return this.economy.getTickets(); }
}
