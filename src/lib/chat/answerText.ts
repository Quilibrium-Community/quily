import type { UIMessage } from 'ai';

export const SERVER_PROCESSED_ANSWER_TEXT = { type: 'data-answer-format', data: 'server-processed' } as const;

/** New replies carry follow-up questions separately, and older replies can still contain a text footer. */
export function hasServerProcessedAnswerText(message: UIMessage): boolean {
  return message.role === 'assistant' && message.parts.some(part =>
    part.type === SERVER_PROCESSED_ANSWER_TEXT.type && part.data === SERVER_PROCESSED_ANSWER_TEXT.data,
  );
}
