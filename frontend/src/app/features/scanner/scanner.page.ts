import { Component, inject, OnDestroy } from '@angular/core';
import { PhysicalCollectionService } from '../album/physical-collection.service';
import { CardScannerService, ScanCandidate } from './card-scanner.service';
import { CurrencyRateService } from '../../core/services/currency-rate.service';

@Component({
  selector: 'cw-scanner-page',
  standalone: true,
  templateUrl: './scanner.page.html',
  styleUrl: './scanner.page.css',
})
export class ScannerPage implements OnDestroy {
  private readonly scanner = inject(CardScannerService);
  private readonly collection = inject(PhysicalCollectionService);
  private readonly currency = inject(CurrencyRateService);
  file: File | null = null;
  previewUrl = '';
  result: ScanCandidate | null = null;
  loading = false;
  message = '';
  saved = false;

  ngOnDestroy(): void {
    if (this.previewUrl) URL.revokeObjectURL(this.previewUrl);
  }

  onFile(event: Event): void {
    const file = (event.target as HTMLInputElement).files?.[0] ?? null;
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      this.message = 'Selecciona un archivo de imagen.';
      return;
    }
    if (this.previewUrl) URL.revokeObjectURL(this.previewUrl);
    this.file = file;
    this.previewUrl = URL.createObjectURL(file);
    this.result = null;
    this.message = '';
    this.saved = false;
  }

  async analyze(): Promise<void> {
    if (!this.file || this.loading) return;
    this.loading = true;
    this.message = '';
    this.result = null;
    try {
      this.result = await this.scanner.identify(this.file);
    } catch (error) {
      this.message = error instanceof Error ? error.message : 'No se ha podido analizar la fotografía.';
    } finally {
      this.loading = false;
    }
  }

  async save(): Promise<void> {
    if (!this.result) return;
    await this.currency.refreshIfStale();
    this.saved = this.collection.saveIdentifiedCard(this.result as unknown as Record<string, unknown>);
    this.message = this.saved ? 'Carta guardada en Mi álbum.' : 'No se ha podido guardar la carta.';
  }

  price(value?: number): string {
    if (!value || !Number.isFinite(value)) return 'Sin dato';
    const rate = this.currency.getRate();
    const amount = rate > 0 ? value * rate : value;
    const currency = rate > 0 ? 'EUR' : 'USD';
    return new Intl.NumberFormat('es-ES', { style: 'currency', currency }).format(amount);
  }

  imageUrl(value?: string): string {
    if (!value) return '';
    return /\.(png|jpe?g|webp)(?:[?#]|$)/i.test(value) ? value : value.replace(/\/$/, '') + '/high.png';
  }
}
