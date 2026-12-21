import { Component, inject } from '@angular/core';
import { DigitalAlbumService } from './digital-album.service';

@Component({
  selector: 'cw-album-page',
  standalone: true,
  templateUrl: './album.page.html',
  styleUrl: './album.page.css',
})
export class AlbumPage {
  private readonly album = inject(DigitalAlbumService);
  readonly summary = this.album.getSummary();
}
