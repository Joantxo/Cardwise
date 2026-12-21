import { Component } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
@Component({selector:'cw-root',standalone:true,imports:[RouterLink,RouterLinkActive,RouterOutlet],templateUrl:'./app.html',styleUrl:'./app.css'})
export class AppComponent { readonly navigation=[{label:'Grading',path:'/grading',icon:'✦'},{label:'Álbum',path:'/album',icon:'▦'},{label:'Arena',path:'/arena',icon:'⚔'},{label:'Sobres',path:'/packs',icon:'◇'},{label:'Explorar',path:'/discover',icon:'⌕'},{label:'Wishboard',path:'/wishlist',icon:'✧'}]; }