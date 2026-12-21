import { Injectable } from '@angular/core';
import { ArenaCard, ArenaElement, ArenaMove, ArenaDamageResult } from './arena.model';

const TYPE_ALIASES: Readonly<Record<string, ArenaElement>> = {
  fire: 'fire', fuego: 'fire',
  water: 'water', agua: 'water',
  grass: 'grass', planta: 'grass',
  lightning: 'electric', electric: 'electric', eléctrico: 'electric', rayo: 'electric',
  psychic: 'psychic', psíquico: 'psychic',
  fighting: 'fighting', lucha: 'fighting',
  darkness: 'dark', dark: 'dark', siniestro: 'dark',
  metal: 'metal', acero: 'metal',
  dragon: 'dragon', dragón: 'dragon',
  colorless: 'normal', normal: 'normal',
  ice: 'ice', hielo: 'ice',
};

const TYPE_ADVANTAGES: Readonly<Partial<Record<ArenaElement, readonly ArenaElement[]>>> = {
  fire: ['grass', 'metal'],
  water: ['fire'],
  grass: ['water'],
  electric: ['water'],
  psychic: ['fighting'],
  fighting: ['dark', 'normal'],
  dark: ['psychic'],
  metal: ['ice', 'normal'],
  dragon: ['dragon'],
  normal: [],
};

const TYPE_MOVES: Readonly<Record<ArenaElement, readonly ArenaMove[]>> = {
  fire: [{ name: 'Ascuas', damage: 13 }, { name: 'Rueda fuego', damage: 17 }, { name: 'Llamarada', damage: 22 }],
  water: [{ name: 'Burbuja', damage: 13 }, { name: 'Acua cola', damage: 17 }, { name: 'Hidrobomba', damage: 22 }],
  grass: [{ name: 'Látigo cepa', damage: 13 }, { name: 'Hoja afilada', damage: 17 }, { name: 'Rayo solar', damage: 22 }],
  electric: [{ name: 'Impactrueno', damage: 13 }, { name: 'Chispa', damage: 17 }, { name: 'Rayo', damage: 22 }],
  psychic: [{ name: 'Confusión', damage: 13 }, { name: 'Psicorrayo', damage: 17 }, { name: 'Premonición', damage: 22 }],
  fighting: [{ name: 'Golpe roca', damage: 13 }, { name: 'Puño dinámico', damage: 17 }, { name: 'A bocajarro', damage: 22 }],
  dark: [{ name: 'Mordisco', damage: 13 }, { name: 'Pulso umbrío', damage: 17 }, { name: 'Tajo umbrío', damage: 22 }],
  metal: [{ name: 'Garra metal', damage: 13 }, { name: 'Cabeza hierro', damage: 17 }, { name: 'Foco resplandor', damage: 22 }],
  dragon: [{ name: 'Dragoaliento', damage: 13 }, { name: 'Garra dragón', damage: 17 }, { name: 'Cometa draco', damage: 22 }],
  normal: [{ name: 'Placaje', damage: 13 }, { name: 'Golpe cuerpo', damage: 17 }, { name: 'Doble filo', damage: 22 }],
  ice: [{ name: 'Vaho frío', damage: 13 }, { name: 'Rayo hielo', damage: 17 }, { name: 'Ventisca', damage: 22 }],
};

@Injectable({ providedIn: 'root' })
export class ArenaRulesService {
  getType(card: ArenaCard): ArenaElement {
    const first = Array.isArray(card.types) ? card.types[0] : '';
    const key = String(first ?? '').toLowerCase();
    return TYPE_ALIASES[key] ?? 'normal';
  }

  isPokemon(card: ArenaCard | null | undefined): boolean {
    if (!card || card.grade) return false;
    const labels = [card.category, card['supertype'], card['cardType'], card['card_type'], card['kind'], card['subtype']]
      .filter((value): value is string => typeof value === 'string')
      .join(' ').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
    if (/trainer|energia|energy|supporter|support|item|objeto|stadium|estadio|tool|herramienta/.test(labels)) return false;
    if (/pokemon/.test(labels)) return true;
    return this.getHp(card) > 0 && Array.isArray(card.types) && card.types.length > 0;
  }

  getPower(card: ArenaCard): number {
    const tier = String(card.rarityTier ?? 'common');
    const base = ({ common: 1, rare: 2, ultra: 3, legendary: 4, mythic: 5 } as Record<string, number>)[tier] ?? 1;
    return base + (card.grade ? Math.min(2, Math.floor(Number(card.grade) / 5)) : 0);
  }

  hasTypeAdvantage(attacker: ArenaElement, defender: ArenaElement): boolean {
    return (TYPE_ADVANTAGES[attacker] ?? []).includes(defender);
  }

  getTypeEffectiveness(attacker: ArenaElement, defender: ArenaElement): number {
    if (this.hasTypeAdvantage(attacker, defender)) return 1.5;
    if (this.hasTypeAdvantage(defender, attacker)) return 0.65;
    return 1;
  }

  getHp(card: ArenaCard): number {
    const raw = card.hp ?? card.hitPoints ?? card.health;
    const parsed = Number(String(raw ?? '').match(/\d+/)?.[0]);
    return Number.isFinite(parsed) && parsed > 0 ? Math.min(400, parsed) : 120;
  }

  getMoves(card: ArenaCard): ArenaMove[] {
    const source = Array.isArray(card.attacks) ? card.attacks : [];
    const parsed: ArenaMove[] = [];
    for (const attack of source) {
      const name = String(attack.name ?? attack.attackName ?? attack.title ?? '').trim();
      const damageText = String(attack.damage ?? attack.power ?? '').trim();
      const damage = Number(damageText.match(/\d+/)?.[0] ?? 0);
      if (name) {
        parsed.push({
          name,
          damage: Number.isFinite(damage) ? damage : 0,
          effect: String(attack.effect ?? attack.text ?? attack.description ?? ''),
        });
      }
    }
    if (parsed.length) return parsed.slice(0, 4);
    return TYPE_MOVES[this.getType(card)].map(move => ({ ...move }));
  }

  calculateDamage(
    attacker: ArenaCard,
    defender: ArenaCard,
    move: ArenaMove,
    options: { random?: number; variance?: number; criticalChance?: number } = {},
  ): ArenaDamageResult {
    const effectiveness = this.getTypeEffectiveness(this.getType(attacker), this.getType(defender));
    const roll = Math.max(0, Math.min(0.999999, options.random ?? Math.random()));
    const critical = roll < (options.criticalChance ?? 0.08);
    const varianceRoll = Math.max(0, Math.min(0.999999, options.variance ?? Math.random()));
    const variance = 0.9 + (varianceRoll * 0.2);
    const rawDamage = Math.max(1, Math.round(move.damage * effectiveness * (critical ? 1.35 : 1) * variance));
    // Evita que un ataque impreso muy alto decida un duelo de un solo golpe.
    // El daño normal no supera el 32 % de los PS máximos del objetivo.
    const damageCap = Math.max(1, Math.floor(this.getHp(defender) * 0.32));
    const damage = Math.min(rawDamage, damageCap);
    return { damage, effectiveness, critical };
  }

  createLeagueOpponent(card: ArenaCard, leagueIndex: number): ArenaCard {
    const scale = 1 + Math.min(0.72, Math.max(0, leagueIndex) * 0.12);
    const moveScale = 1 + Math.min(0.6, Math.max(0, leagueIndex) * 0.09);
    return {
      ...card,
      hp: Math.round(this.getHp(card) * scale),
      attacks: this.getMoves(card).map(move => ({
        name: move.name,
        damage: String(Math.max(1, Math.round(move.damage * moveScale))),
      })),
    };
  }
}
