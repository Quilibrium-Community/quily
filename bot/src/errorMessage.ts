/**
 * Turns a failed query into a short, honest reply for Discord.
 *
 * The AI SDK wraps repeated failures in a RetryError whose own fields carry no
 * status code, so the useful details live on `lastError`. Without unwrapping,
 * every exhausted retry fell through to the vague "something unexpected".
 */

type ErrorLike = {
  message?: string;
  status?: number;
  statusCode?: number;
  url?: string;
  responseBody?: string;
  lastError?: unknown;
};

function unwrap(error: unknown): ErrorLike {
  let current = error as ErrorLike | undefined;
  // RetryErrors can nest; a few hops is plenty.
  for (let i = 0; i < 3 && current?.lastError; i++) {
    current = current.lastError as ErrorLike;
  }
  return current ?? {};
}

export function getErrorMessage(error: unknown): string {
  const outer = (error ?? {}) as ErrorLike;
  if (outer.message === 'TIMEOUT') {
    return 'That one timed out. Usually a retry fixes it, or try rephrasing if it keeps failing.';
  }

  const inner = unwrap(error);
  const message = `${outer.message ?? ''} ${inner.message ?? ''} ${inner.responseBody ?? ''}`;
  const status = inner.status ?? inner.statusCode ?? outer.status ?? outer.statusCode;
  const isSearch = /\/embeddings/.test(inner.url ?? '');

  if (/no.*providers.*available|no allowed providers|no endpoints found/i.test(message)) {
    return isSearch
      ? 'My document search is unavailable right now. Try again in a few minutes.'
      : 'The AI service is temporarily unavailable. Try again in a minute.';
  }

  if (status === 402) {
    return "I've hit my usage limit. Try again later.";
  }

  // 429 here is almost always the upstream provider being busy, not our own quota.
  if (status === 429 || /overloaded/i.test(message) || (status && status >= 500)) {
    return isSearch
      ? 'My document search is overloaded right now. Try again in a few minutes.'
      : 'The AI service is busy right now. Try again in a few minutes.';
  }

  return 'I ran into something unexpected. Try again?';
}
