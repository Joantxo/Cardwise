import { Component } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';

@Component({
  selector: 'cw-root',
  standalone: true,
  imports: [RouterLink, RouterLinkActive, RouterOutlet],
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
    { label: 'Wishboard', path: '/wishlist', icon: '♡' },
    { label: 'Arena', path: '/arena', icon: '⚔' },
    { label: 'Tienda', path: '/store', icon: '◈' },
    { label: 'Wishboard', path: '/wishlist', icon: '✧' },
  ];
}
