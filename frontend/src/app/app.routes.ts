import { Routes } from '@angular/router';

export const routes: Routes = [
  { path: 'grading', loadComponent: () => import('./features/grading/grading.page').then(module => module.GradingPage) },
  { path: 'album', loadComponent: () => import('./features/album/album.page').then(module => module.AlbumPage) },
  { path: 'arena', loadComponent: () => import('./features/arena/arena.page').then(module => module.ArenaPage) },
  { path: 'packs', loadComponent: () => import('./features/packs/packs.page').then(module => module.PacksPage) },
  { path: 'discover', loadComponent: () => import('./features/discover/discover.page').then(module => module.DiscoverPage) },
  { path: 'wishlist', loadComponent: () => import('./features/wishlist/wishlist.page').then(module => module.WishlistPage) },
  { path: 'wheel', loadComponent: () => import('./features/wheel/wheel.page').then(module => module.WheelPage) },
  { path: '', pathMatch: 'full', redirectTo: 'packs' },
  { path: '**', redirectTo: 'packs' },
];
