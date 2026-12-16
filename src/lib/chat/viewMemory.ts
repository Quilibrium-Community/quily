import type { ChatImage } from './imageAttachment';

export interface ChatDraft {
  text: string;
  image?: ChatImage;
}

export interface ReadingPosition {
  messageId: string;
  offset: number;
}

// These maps live in the current tab and never enter persisted chat history.
export const chatDrafts = new Map<string | null, ChatDraft>();
export const readingPositions = new Map<string, ReadingPosition>();

export function forgetChatView(id: string) {
  chatDrafts.delete(id);
  readingPositions.delete(id);
}
