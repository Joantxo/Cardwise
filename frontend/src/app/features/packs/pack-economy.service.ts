import { Injectable } from '@angular/core';
import { TcgSetSummary } from './pack.model';

export interface PackPrice {
  coins: number;
  tickets: number;
  tier: 'LEGENDARIO' | 'PREMIUM' | 'ESPECIAL' | 'ÉLITE' | 'ESTÁNDAR';
}

@Injectable({ providedIn: 'root' })
export class PackEconomyService {
  getPrice(set: Pick<TcgSetSummary, 'id' | 'name'>): PackPrice {
    const name = this.normalize(set.name);
    const id = String(set.id ?? '').toLowerCase();
    if (/base set|base set 2|jungle|fossil|team rocket/.test(name) || /^base[1-5]$/.test(id)) {
      return { coins: 1500, tickets: 7500, tier: 'LEGENDARIO' };
    }
    if (/prismatic evolutions/.test(name) || id === 'sv8pt5') return { coins: 1200, tickets: 6000, tier: 'PREMIUM' };
    if (/evolving skies|cielos evolutivos/.test(name) || id === 'swsh7') return { coins: 1100, tickets: 5500, tier: 'PREMIUM' };
    if (/151/.test(name) || id === 'sv3pt5') return { coins: 850, tickets: 4250, tier: 'ESPECIAL' };
    if (/hidden fates|shining fates|celebrations|team up/.test(name)) return { coins: 950, tickets: 4750, tier: 'ESPECIAL' };
    if (/crown zenith|lost origin|fusion strike/.test(name)) return { coins: 650, tickets: 3250, tier: 'ÉLITE' };
    return { coins: 300, tickets: 1500, tier: 'ESTÁNDAR' };
  }

  private normalize(value: string): string {
    return String(value ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  }
}
