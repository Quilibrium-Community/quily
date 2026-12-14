export const MIN_FEEDBACK_NOTE_WORDS = 5;
export const MAX_FEEDBACK_NOTE_LENGTH = 2_000;
export const MAX_FEEDBACK_ANSWER_LENGTH = 14_000;
export const MAX_FEEDBACK_QUESTION_LENGTH = 14_000;

export function countFeedbackNoteWords(notes: string): number {
  return notes.split(/\s+/u).filter((word) => /[\p{L}\p{N}]/u.test(word)).length;
}
