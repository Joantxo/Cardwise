import { Routes } from '@angular/router';

export const routes: Routes = [
  { path: 'packs', loadComponent: () => import('./features/packs/packs.page').then(module => module.PacksPage) },
  { path: 'album', loadComponent: () => import('./features/album/album.page').then(module => module.AlbumPage) },
  { path: 'digital-album', loadComponent: () => import('./features/album/digital-album.page').then(module => module.DigitalAlbumPage) },
  { path: 'grading', loadComponent: () => import('./features/grading/grading.page').then(module => module.GradingPage) },
  { path: 'discover', loadComponent: () => import('./features/discover/discover.page').then(module => module.DiscoverPage) },
  { path: 'scanner', loadComponent: () => import('./features/scanner/scanner.page').then(module => module.ScannerPage) },
  { path: 'wishlist', loadComponent: () => import('./features/wishlist/wishlist.page').then(module => module.WishlistPage) },
  { path: 'topps', loadComponent: () => import('./features/topps/topps.page').then(module => module.ToppsPage) },
  { path: 'studio', loadComponent: () => import('./features/studio/studio.page').then(module => module.StudioPage) },
  { path: 'arena', loadComponent: () => import('./features/arena/arena.page').then(module => module.ArenaPage) },
  { path: 'store', loadComponent: () => import('./features/store/store.page').then(module => module.StorePage) },
  { path: '', pathMatch: 'full', redirectTo: 'packs' },
  { path: '**', redirectTo: 'packs' },
];
