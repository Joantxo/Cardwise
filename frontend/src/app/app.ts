import { Component, OnDestroy, OnInit, inject } from '@angular/core';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { WalletBalanceComponent } from './core/components/wallet-balance/wallet-balance.component';
import { CurrencyRateService } from './core/services/currency-rate.service';
import { PackRevealStateService } from './core/services/pack-reveal-state.service';
import { RewardPopup, RewardPopupService } from './core/services/reward-popup.service';
import { Subscription } from 'rxjs';

@Component({
  selector: 'cw-root',
  standalone: true,
  imports: [RouterLink, RouterLinkActive, RouterOutlet, WalletBalanceComponent],
  templateUrl: './app.html',
  styleUrl: './app.css',
})
export class AppComponent implements OnInit, OnDestroy {
  private readonly router = inject(Router);
  get activePageTitle(): string {
    const path = this.router.url.split('?')[0];
    const titles: Record<string, string> = {
      '/packs': 'Sobres',
      '/album': 'Álbum',
      '/grading': 'Grading',
      '/arena': 'Arena',
      '/store': 'Tienda',
    };
    return titles[path] ?? 'Sobres';
  }
  private readonly currency = inject(CurrencyRateService);
  private readonly revealState = inject(PackRevealStateService);
  private revealSubscription: Subscription | null = null;
  private rewardSubscription: Subscription | null = null;
  private readonly rewards = inject(RewardPopupService);
  rewardPopup: RewardPopup | null = null;
  isNavigationLocked = false;

  ngOnInit(): void {
    void this.currency.refreshIfStale();
    this.revealSubscription = this.revealState.locked$.subscribe(locked => this.isNavigationLocked = locked);
    this.rewardSubscription = this.rewards.popup$.subscribe(popup => this.rewardPopup = popup);
  }

  ngOnDestroy(): void {
    this.revealSubscription?.unsubscribe();
    this.rewardSubscription?.unsubscribe();
  }

  closeRewardPopup(): void {
    this.rewards.close();
  }

  readonly navigation = [
    { label: 'Sobres', path: '/packs', icon: '◇' },
    { label: 'Álbum', path: '/album', icon: '▦' },
    { label: 'Grading', path: '/grading', icon: '✦' },
    { label: 'Arena', path: '/arena', icon: '⚔' },
    { label: 'Tienda', path: '/store', icon: '◈' },
  ];
}
