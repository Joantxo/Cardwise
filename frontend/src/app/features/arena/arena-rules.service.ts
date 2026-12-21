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
  fire: [{ name: 'Llama rápida', damage: 22 }, { name: 'Impacto ígneo', damage: 30 }, { name: 'Explosión solar', damage: 38 }],
  water: [{ name: 'Chorro', damage: 22 }, { name: 'Pulso azul', damage: 30 }, { name: 'Marea', damage: 38 }],
  grass: [{ name: 'Látigo', damage: 22 }, { name: 'Hoja afilada', damage: 30 }, { name: 'Tormenta verde', damage: 38 }],
  electric: [{ name: 'Chispa', damage: 22 }, { name: 'Rayo', damage: 30 }, { name: 'Trueno', damage: 38 }],
  psychic: [{ name: 'Confusión', damage: 22 }, { name: 'Pulso mental', damage: 30 }, { name: 'Psicorrayo', damage: 38 }],
  fighting: [{ name: 'Golpe', damage: 22 }, { name: 'Puño fuerte', damage: 30 }, { name: 'Impacto', damage: 38 }],
  dark: [{ name: 'Sombra', damage: 22 }, { name: 'Pulso oscuro', damage: 30 }, { name: 'Golpe nocturno', damage: 38 }],
  metal: [{ name: 'Garra metal', damage: 22 }, { name: 'Corte férreo', damage: 30 }, { name: 'Impacto acero', damage: 38 }],
  dragon: [{ name: 'Garra dragón', damage: 22 }, { name: 'Aliento', damage: 30 }, { name: 'Furia dragón', damage: 38 }],
  normal: [{ name: 'Ataque rápido', damage: 22 }, { name: 'Golpe cuerpo', damage: 30 }, { name: 'Impacto', damage: 38 }],
  ice: [{ name: 'Vaho frío', damage: 22 }, { name: 'Rayo hielo', damage: 30 }, { name: 'Ventisca', damage: 38 }],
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
    const labels = [card.category, card.supertype, card.cardType, card.card_type, card.kind, card.subtype]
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
    const parsed = source.map(attack => {
      const name = String(attack.name ?? attack.attackName ?? attack.title ?? '').trim();
      const damageText = String(attack.damage ?? attack.power ?? '').trim();
      const damage = Number(damageText.match(/\d+/)?.[0] ?? 0);
      return name ? { name, damage: Number.isFinite(damage) ? damage : 0, effect: String(attack.effect ?? attack.text ?? attack.description ?? '') } : null;
    }).filter((move): move is ArenaMove => move !== null).slice(0, 4);
    if (parsed.length) return parsed;
    return TYPE_MOVES[this.getType(card)].map(move => ({ ...move }));
  }

  calculateDamage(
    attacker: ArenaCard,
    defender: ArenaCard,
    move: ArenaMove,
    options: { random?: number; criticalChance?: number } = {},
  ): ArenaDamageResult {
    const effectiveness = this.getTypeEffectiveness(this.getType(attacker), this.getType(defender));
    const roll = Math.max(0, Math.min(0.999999, options.random ?? Math.random()));
    const critical = roll < (options.criticalChance ?? 0.08);
    const variance = 0.9 + (roll * 0.1);
    const damage = Math.max(1, Math.round(move.damage * effectiveness * (critical ? 1.35 : 1) * variance));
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
