import { Injectable, inject } from '@angular/core';
import { CardwiseStorageService } from '../../core/services/cardwise-storage.service';
import { GradingCard, GradingResult } from './grading-card.model';

export interface GradingDailyQuota {
  day: string;
  used: number;
  limit: number;
  remaining: number;
}

interface StoredGradingQuota {
  day: string;
  count: number;
}

@Injectable({ providedIn: 'root' })
export class GradingRulesService {
  private readonly storage = inject(CardwiseStorageService);
  private readonly dailyLimit = 3;
  private readonly quotaKey = 'cw_grading_daily_quota';

  private readonly gradeMultipliers: Readonly<Record<number, number>> = {
    1: 0.55, 2: 0.68, 3: 0.82, 4: 1, 5: 1.2,
    6: 1.45, 7: 1.8, 8: 2.4, 9: 3.5, 10: 6,
  };

  private readonly gradeOutcomes = [
    { grade: 1, weight: 2 }, { grade: 2, weight: 3 },
    { grade: 3, weight: 5 }, { grade: 4, weight: 8 },
    { grade: 5, weight: 13 }, { grade: 6, weight: 18 },
    { grade: 7, weight: 20 }, { grade: 8, weight: 16 },
    { grade: 9, weight: 12 }, { grade: 10, weight: 3 },
  ] as const;

  getDailyQuota(now = new Date()): GradingDailyQuota {
    const day = this.localDay(now);
    const saved = this.storage.get<StoredGradingQuota | null>(this.quotaKey, null);
    const used = saved?.day === day
      ? Math.max(0, Math.min(this.dailyLimit, Number(saved.count) || 0))
      : 0;
    return { day, used, limit: this.dailyLimit, remaining: this.dailyLimit - used };
  }

  consumeDailyQuota(now = new Date()): boolean {
    const quota = this.getDailyQuota(now);
    if (quota.remaining <= 0) return false;
    return this.storage.set<StoredGradingQuota>(this.quotaKey, {
      day: quota.day,
      count: quota.used + 1,
    });
  }

  restoreDailyQuota(now = new Date()): boolean {
    const quota = this.getDailyQuota(now);
    if (quota.used <= 0) return false;
    return this.storage.set<StoredGradingQuota>(this.quotaKey, {
      day: quota.day,
      count: quota.used - 1,
    });
  }

  getGradingCost(baseValue: number): number {
    if (baseValue >= 20_000) return 6_000;
    if (baseValue >= 10_000) return 4_500;
    if (baseValue >= 5_000) return 3_000;
    if (baseValue >= 2_000) return 2_125;
    if (baseValue >= 800) return 1_375;
    return 875;
  }

  getGradedValue(baseValue: number, grade: number): number {
    return Math.max(10, Math.round(baseValue * (this.gradeMultipliers[grade] ?? 1)));
  }

  rollGrade(random = Math.random()): number {
    const totalWeight = this.gradeOutcomes.reduce((sum, outcome) => sum + outcome.weight, 0);
    let roll = Math.max(0, Math.min(0.999999999, random)) * totalWeight;
    for (const outcome of this.gradeOutcomes) {
      roll -= outcome.weight;
      if (roll < 0) return outcome.grade;
    }
    return 1;
  }

  applyGrade(
    card: GradingCard,
    baseValue: number,
    options: { now?: Date; random?: number; certificate?: string } = {},
  ): GradingResult | null {
    const previousGrade = Number(card.grade) || null;
    if ((previousGrade !== null && (previousGrade < 1 || previousGrade > 10)) ||
        (previousGrade === null && card.grade)) return null;
    if (!this.consumeDailyQuota(options.now)) return null;

    const grade = this.rollGrade(options.random);
    const cost = this.getGradingCost(baseValue);
    const gradedValue = this.getGradedValue(baseValue, grade);
    const history = [...(card.gradeHistory ?? [])];
    if (previousGrade !== null) {
      history.push({
        grade: String(previousGrade),
        date: card.gradeDate ?? null,
        cert: card.gradeCert ?? null,
      });
    }
    const now = options.now ?? new Date();
    const certificate = options.certificate ??
      `CW-${now.getTime().toString(36).toUpperCase()}`;
    const updatedCard: GradingCard = {
      ...card,
      grade: String(grade),
      gradeLabel: `CARDWISE ${grade}`,
      gradeDate: now.toISOString(),
      gradingCost: cost,
      gradedValue,
      gradeCert: certificate,
      gradeAttempts: (Number(card.gradeAttempts) || 0) + 1,
      gradeHistory: history,
    };

    return {
      card: updatedCard,
      previousGrade,
      grade,
      improved: previousGrade !== null && grade > previousGrade,
      unchanged: previousGrade !== null && grade === previousGrade,
      cost,
      gradedValue,
    };
  }

  private localDay(date: Date): string {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }
}
