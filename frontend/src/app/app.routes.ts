import { Routes } from '@angular/router';
export const routes: Routes = [
{path:'grading',loadComponent:()=>import('./features/grading/grading.page').then(m=>m.GradingPage)},
{path:'album',loadComponent:()=>import('./features/album/album.page').then(m=>m.AlbumPage)},
{path:'arena',loadComponent:()=>import('./features/arena/arena.page').then(m=>m.ArenaPage)},
{path:'packs',loadComponent:()=>import('./features/packs/packs.page').then(m=>m.PacksPage)},
{path:'',pathMatch:'full',redirectTo:'grading'},{path:'**',redirectTo:'grading'}];