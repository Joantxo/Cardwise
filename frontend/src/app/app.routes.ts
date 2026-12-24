import { Routes } from '@angular/router';

export const routes: Routes = [
  { path: 'packs', loadComponent: () => import('./features/packs/packs.page').then(module => module.PacksPage) },
  { path: 'album', loadComponent: () => import('./features/album/digital-album.page').then(module => module.DigitalAlbumPage) },
  { path: 'grading', loadComponent: () => import('./features/grading/grading.page').then(module => module.GradingPage) },
  { path: 'arena', loadComponent: () => import('./features/arena/arena.page').then(module => module.ArenaPage) },
  { path: 'store', loadComponent: () => import('./features/store/store.page').then(module => module.StorePage) },
  { path: '', pathMatch: 'full', redirectTo: 'packs' },
  { path: '**', redirectTo: 'packs' },
];
