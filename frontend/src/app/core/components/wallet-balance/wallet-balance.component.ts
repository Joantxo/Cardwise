import { Component, OnDestroy, OnInit, inject } from '@angular/core';
import { Subscription } from 'rxjs';
import { DigitalEconomyService } from '../../services/digital-economy.service';

@Component({
  selector: 'cw-wallet-balance',
  standalone: true,
  templateUrl: './wallet-balance.component.html',
  styleUrl: './wallet-balance.component.css',
})
export class WalletBalanceComponent implements OnInit, OnDestroy {
  private readonly economy = inject(DigitalEconomyService);
  private balanceSubscription: Subscription | null = null;
  coins = 0;
  tickets = 0;

  ngOnInit(): void {
    this.refreshBalances();
    this.balanceSubscription = this.economy.changes$.subscribe(() => this.refreshBalances());
  }

  ngOnDestroy(): void {
    this.balanceSubscription?.unsubscribe();
  }

  private refreshBalances(): void {
    this.coins = this.economy.getCoins();
    this.tickets = this.economy.getTickets();
  }
}
