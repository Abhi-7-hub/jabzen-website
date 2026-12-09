export interface RetryableAttempt<T> {
  value: T;
  retryable: boolean;
}

export async function withTransientRetry<T>(
  attemptFn: (attemptIndex: number, remainingMs: number) => Promise<RetryableAttempt<T>>,
  options: { maxRetries: number; baseDelayMs: number; totalBudgetMs: number }
): Promise<T> {
  const startedAt = Date.now();
  let lastValue!: T;

  for (let attempt = 0; attempt <= options.maxRetries; attempt++) {
    const elapsed = Date.now() - startedAt;
    const remainingMs = Math.max(1000, options.totalBudgetMs - elapsed);
    const outcome = await attemptFn(attempt, remainingMs);
    lastValue = outcome.value;

    if (!outcome.retryable || attempt === options.maxRetries) {
      return lastValue;
    }

    const jitter = Math.floor(Math.random() * 150);
    const delayMs = options.baseDelayMs * Math.pow(2, attempt) + jitter;
    const budgetLeft = options.totalBudgetMs - (Date.now() - startedAt);
    if (budgetLeft <= delayMs + 800) {
      return lastValue;
    }

    await new Promise((resolve) => setTimeout(resolve, delayMs));
  }

  return lastValue;
}
