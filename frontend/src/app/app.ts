import { Component } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { WalletBalanceComponent } from './core/components/wallet-balance/wallet-balance.component';

@Component({
  selector: 'cw-root',
  standalone: true,
  imports: [RouterLink, RouterLinkActive, RouterOutlet, WalletBalanceComponent],
  templateUrl: './app.html',
  styleUrl: './app.css',
})
export class AppComponent {
  readonly navigation = [
    { label: 'Sobres', path: '/packs', icon: '◇' },
    { label: 'Álbum digital', path: '/digital-album', icon: '▦' },
    { label: 'Mi colección', path: '/album', icon: '▤' },
    { label: 'Grading', path: '/grading', icon: '✦' },
    { label: 'Explorar', path: '/discover', icon: '⌕' },
    { label: 'Escáner', path: '/scanner', icon: '◉' },
    { label: 'Arena', path: '/arena', icon: '⚔' },
    { label: 'Tienda', path: '/store', icon: '◈' },
    { label: 'Wishboard', path: '/wishlist', icon: '♡' },
    { label: 'Topps', path: '/topps', icon: '▣' },
    { label: 'Studio', path: '/studio', icon: '◫' },
  ];
}
