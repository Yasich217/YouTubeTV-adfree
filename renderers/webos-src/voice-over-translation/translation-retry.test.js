import assert from 'node:assert/strict';
import test from 'node:test';

import {
  TRANSLATION_ERROR_RETRY_DELAYS_MS,
  translationErrorRetryDelay
} from './translation-retry.js';

test('translation request errors stop retrying after a bounded backoff', () => {
  assert.deepEqual(TRANSLATION_ERROR_RETRY_DELAYS_MS, [5_000, 30_000, 60_000]);
  assert.equal(translationErrorRetryDelay(0), 5_000);
  assert.equal(translationErrorRetryDelay(1), 30_000);
  assert.equal(translationErrorRetryDelay(2), 60_000);
  assert.equal(translationErrorRetryDelay(3), null);
  assert.equal(translationErrorRetryDelay(99), null);
});
