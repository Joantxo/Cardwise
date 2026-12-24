import { Injectable } from '@angular/core';

export interface ScanCandidate {
  id: string;
  name: string;
  set?: string;
  confidence?: string;
  image?: string;
  ungraded_usd?: number;
  psa_10_usd?: number;
}

export interface ScanResponse {
  best?: ScanCandidate;
  candidates?: ScanCandidate[];
}

@Injectable({ providedIn: 'root' })
export class CardScannerService {
  async identify(file: File): Promise<ScanCandidate> {
    const jpeg = await this.prepareJpeg(file);
    const body = new FormData();
    body.append('file', jpeg, jpeg.name);
    let response: Response;
    try {
      response = await fetch('https://www.pokeinvest.io/api/identify', { method: 'POST', body });
    } catch {
      throw new Error('No se ha podido conectar con PokeInvest. Puede ser un bloqueo de red o CORS del proveedor.');
    }
    const raw = await response.text();
    let data: ScanResponse & { error?: { message?: string }; message?: string; detail?: string } = {};
    try { data = JSON.parse(raw) as typeof data; } catch { /* handled below */ }
    if (!response.ok) {
      const detail = data.error?.message || data.message || data.detail || '';
      if (response.status === 400) throw new Error('La API no ha podido leer la imagen. Prueba con una sola carta completa y sin reflejos.');
      if (response.status === 401 || response.status === 403) throw new Error('PokeInvest ha rechazado la petición por autenticación o permisos.');
      if (response.status === 429) throw new Error('Se ha alcanzado el límite temporal o diario de escaneos. Inténtalo más tarde.');
      if (response.status === 503) throw new Error('El escáner de PokeInvest está temporalmente fuera de servicio.');
      throw new Error(`PokeInvest ha devuelto HTTP ${response.status}${detail ? ': ' + detail : ''}`);
    }
    const best = data.best ?? data.candidates?.[0];
    if (!best?.id || !best.name) throw new Error('No se encontró una coincidencia fiable. Prueba con una foto frontal más nítida.');
    return best;
  }

  private async prepareJpeg(file: File): Promise<File> {
    if (!file) throw new Error('No se ha seleccionado ninguna imagen.');
    if (file.size > 30 * 1024 * 1024) throw new Error('La imagen original supera 30 MB.');
    let bitmap: ImageBitmap | null = null;
    let objectUrl = '';
    try {
      let source: ImageBitmap | HTMLImageElement;
      if ('createImageBitmap' in window) {
        try { bitmap = await createImageBitmap(file); } catch { bitmap = null; }
      }
      if (bitmap) source = bitmap;
      else {
        objectUrl = URL.createObjectURL(file);
        source = await new Promise<HTMLImageElement>((resolve, reject) => {
          const image = new Image();
          image.onload = () => resolve(image);
          image.onerror = () => reject(new Error('El navegador no puede leer esta imagen. Si es HEIC, compártela como JPEG.'));
          image.src = objectUrl;
        });
      }
      const max = 1800;
      const scale = Math.min(1, max / Math.max(source.width, source.height));
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(source.width * scale));
      canvas.height = Math.max(1, Math.round(source.height * scale));
      const context = canvas.getContext('2d', { alpha: false });
      if (!context) throw new Error('No se pudo preparar la imagen.');
      context.fillStyle = '#fff';
      context.fillRect(0, 0, canvas.width, canvas.height);
      context.drawImage(source, 0, 0, canvas.width, canvas.height);
      const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/jpeg', 0.88));
      if (!blob) throw new Error('No se pudo convertir la imagen a JPEG.');
      if (blob.size > 12 * 1024 * 1024) throw new Error('La imagen supera el límite de 12 MB después de comprimirla.');
      return new File([blob], (file.name || 'card').replace(/\.[^.]+$/, '') + '.jpg', { type: 'image/jpeg' });
    } finally {
      bitmap?.close();
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    }
  }
}
