export interface SM2Input {
  quality: number; // 0 (blackout) to 5 (perfect recall)
  repetitions: number;
  intervalDays: number;
  easinessFactor: number;
  now?: Date;
}

export interface SM2Result {
  repetitions: number;
  intervalDays: number;
  easinessFactor: number;
  nextReviewAt: Date;
  masteryDelta: number;
}

/**
 * SuperMemo SM-2 spaced repetition update.
 * Quality < 3 resets repetitions to 0 and schedules a 1-day review.
 */
export function calculateSM2(input: SM2Input): SM2Result {
  const quality = Math.max(0, Math.min(5, Math.round(input.quality)));
  const now = input.now ?? new Date();

  let repetitions = input.repetitions;
  let intervalDays = input.intervalDays;
  let ef = input.easinessFactor;

  if (quality < 3) {
    repetitions = 0;
    intervalDays = 1;
  } else {
    if (repetitions === 0) {
      intervalDays = 1;
    } else if (repetitions === 1) {
      intervalDays = 6;
    } else {
      intervalDays = Math.round(intervalDays * ef);
    }
    repetitions += 1;
  }

  ef = ef + (0.1 - (5 - quality) * (0.08 + (5 - quality) * 0.02));
  ef = Math.max(1.3, Number(ef.toFixed(2)));

  const nextReviewAt = new Date(now.getTime() + intervalDays * 24 * 60 * 60 * 1000);
  const masteryDelta = quality >= 4 ? 10 : quality === 3 ? 4 : -8;

  return {
    repetitions,
    intervalDays,
    easinessFactor: ef,
    nextReviewAt,
    masteryDelta,
  };
}

/** Map quiz accuracy percentage (0-100) to SM-2 quality grade (0-5). */
export function accuracyToQuality(accuracyPct: number): number {
  if (accuracyPct >= 95) return 5;
  if (accuracyPct >= 80) return 4;
  if (accuracyPct >= 65) return 3;
  if (accuracyPct >= 45) return 2;
  if (accuracyPct >= 25) return 1;
  return 0;
}

/** Compute consecutive active study days ending today or yesterday. */
export function computeStudyStreak(dates: Date[], referenceDate = new Date()): number {
  if (dates.length === 0) return 0;

  const toDayKey = (d: Date) => d.toISOString().slice(0, 10);
  const activeDays = new Set(dates.map(toDayKey));

  const today = new Date(Date.UTC(
    referenceDate.getUTCFullYear(),
    referenceDate.getUTCMonth(),
    referenceDate.getUTCDate()
  ));

  let cursor = today;
  if (!activeDays.has(toDayKey(cursor))) {
    const yesterday = new Date(today.getTime() - 24 * 60 * 60 * 1000);
    if (!activeDays.has(toDayKey(yesterday))) {
      return 0;
    }
    cursor = yesterday;
  }

  let streak = 0;
  while (activeDays.has(toDayKey(cursor))) {
    streak += 1;
    cursor = new Date(cursor.getTime() - 24 * 60 * 60 * 1000);
  }
  return streak;
}

/** Weighted exam readiness (0-100) combining mastery, review compliance, and streak. */
export function computeReadinessScore(params: {
  masteryScores: number[];
  overdueCount: number;
  streakDays: number;
}): number {
  const { masteryScores, overdueCount, streakDays } = params;
  if (masteryScores.length === 0) return Math.min(25, streakDays * 3);

  const avgMastery = masteryScores.reduce((a, b) => a + b, 0) / masteryScores.length;
  const overduePenalty = Math.min(20, overdueCount * 4);
  const streakBonus = Math.min(12, streakDays * 1.5);

  return Math.max(0, Math.min(100, Math.round(avgMastery * 0.9 + streakBonus - overduePenalty)));
}
