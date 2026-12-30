import { AppError } from '../../utils/AppError.js';

/**
 * Global per-UTC-day cap on credits spent (1 credit = 1 character on a Standard voice).
 * Protects the free tier from bugs, loops and abuse. In-memory, so it resets on restart:
 * fine for the POC; move to PostgreSQL (per user) when accounts and real credits arrive.
 */
export class DailyBudget {
  constructor(limit) {
    this.limit = limit;
    this.day = this.today();
    this.used = 0;
  }

  today() {
    return new Date().toISOString().slice(0, 10);
  }

  roll() {
    const t = this.today();
    if (t !== this.day) {
      this.day = t;
      this.used = 0;
    }
  }

  /** Throws if spending `credits` would exceed the cap; otherwise reserves them. */
  reserve(credits) {
    this.roll();
    if (this.used + credits > this.limit) {
      throw new AppError(
        'DAILY_BUDGET_EXCEEDED',
        'The daily credit allowance is used up. It resets at midnight UTC.',
        429,
      );
    }
    this.used += credits;
  }

  /** Give credits back when a provider call failed and nothing was billed. */
  refund(credits) {
    this.used = Math.max(0, this.used - credits);
  }

  snapshot() {
    this.roll();
    const [y, m, d] = this.day.split('-').map(Number);
    return {
      day: this.day,
      used: this.used,
      limit: this.limit,
      remaining: Math.max(0, this.limit - this.used),
      resetsAt: new Date(Date.UTC(y, m - 1, d + 1)).toISOString(),
    };
  }
}
