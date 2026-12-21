import { Component, OnInit, inject } from '@angular/core';
import { PackCatalogService } from './pack-catalog.service';
import { TcgSetSummary } from './pack.model';

@Component({
  selector: 'cw-packs-page',
  standalone: true,
  templateUrl: './packs.page.html',
  styleUrl: './packs.page.css',
})
export class PacksPage implements OnInit {
  private readonly catalog = inject(PackCatalogService);

  sets: TcgSetSummary[] = [];
  loading = true;
  errorMessage = '';
  searchTerm = '';

  get visibleSets(): TcgSetSummary[] {
    const query = this.searchTerm.trim().toLocaleLowerCase('es');
    return query
      ? this.sets.filter(set =>
          set.name.toLocaleLowerCase('es').includes(query) ||
          (set.serie?.name ?? '').toLocaleLowerCase('es').includes(query),
        )
      : this.sets;
  }

  ngOnInit(): void {
    this.catalog.getSets().subscribe({
      next: sets => {
        this.sets = [...sets].sort((a, b) =>
          (b.releaseDate ?? '').localeCompare(a.releaseDate ?? ''),
        );
        this.loading = false;
      },
      error: () => {
        this.errorMessage = 'No se ha podido cargar el catálogo de expansiones. Inténtalo de nuevo más tarde.';
        this.loading = false;
      },
    });
  }

  updateSearch(event: Event): void {
    this.searchTerm = (event.target as HTMLInputElement).value;
  }
}
