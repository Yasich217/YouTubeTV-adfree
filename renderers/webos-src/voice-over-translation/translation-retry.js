export const TRANSLATION_ERROR_RETRY_DELAYS_MS = [5_000, 30_000, 60_000];

export function translationErrorRetryDelay(failureCount) {
  const normalized = Number.isSafeInteger(failureCount)
    ? Math.max(0, failureCount)
    : 0;
  return TRANSLATION_ERROR_RETRY_DELAYS_MS[normalized] ?? null;
}
