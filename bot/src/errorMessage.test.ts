import assert from 'node:assert/strict';
import { test } from 'node:test';
import { getErrorMessage } from './errorMessage';

// Shape of the real 2026-12-11 failure: a RetryError wrapping a 429 from the embeddings endpoint.
function retryError(lastError: object) {
  return Object.assign(new Error('Failed after 3 attempts.'), { reason: 'maxRetriesExceeded', lastError });
}

test('overloaded embedding provider says the search is overloaded', () => {
  const err = retryError({
    message: 'HTTP 429: The engine is currently overloaded. Please try again later.',
    statusCode: 429,
    url: 'https://openrouter.ai/api/v1/embeddings',
  });
  assert.match(getErrorMessage(err), /document search is overloaded/);
});

test('blocked or missing embedding providers say the search is unavailable', () => {
  const err = retryError({
    message: 'No endpoints found for baai/bge-m3.',
    statusCode: 404,
    url: 'https://openrouter.ai/api/v1/embeddings',
  });
  assert.match(getErrorMessage(err), /document search is unavailable/);
});

test('busy chat model is not reported as our usage limit', () => {
  const err = retryError({ message: 'rate limited', statusCode: 429, url: 'https://openrouter.ai/api/v1/chat/completions' });
  assert.match(getErrorMessage(err), /AI service is busy/);
});

test('402 still reports the usage limit', () => {
  assert.match(getErrorMessage({ statusCode: 402 }), /usage limit/);
});

test('timeout and unknown errors keep their messages', () => {
  assert.match(getErrorMessage(new Error('TIMEOUT')), /timed out/);
  assert.match(getErrorMessage(new Error('boom')), /something unexpected/);
});
