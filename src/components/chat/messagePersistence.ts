import type { UIMessage } from 'ai';
import type { Message } from '@/src/stores/conversationStore';
import { hasServerProcessedAnswerText, SERVER_PROCESSED_ANSWER_TEXT } from '@/src/lib/chat/answerText';
import { hasImageAttachment } from '@/src/lib/chat/imageAttachment';

export function restoreMessage(stored: Message): UIMessage {
  const parts: UIMessage['parts'] = [{ type: 'text', text: stored.content }];
  if (stored.serverProcessedAnswerText) parts.push(SERVER_PROCESSED_ANSWER_TEXT);
  for (const { sourceId, url, title } of stored.sources ?? []) {
    parts.push({ type: 'source-url', sourceId, url, title });
  }
  return {
    id: stored.id,
    role: stored.role,
    metadata: stored.hadImage ? { hadImage: true } : undefined,
    parts,
  };
}

export function persistMessage(message: UIMessage): Message {
  const content = message.parts.flatMap(part => part.type === 'text' ? [part.text] : []).join('');
  const sources = message.parts.flatMap(part => part.type === 'source-url'
    ? [{ sourceId: part.sourceId, url: part.url, title: part.title }]
    : []);
  return {
    id: message.id,
    role: message.role as Message['role'],
    content,
    hadImage: hasImageAttachment(message) || undefined,
    serverProcessedAnswerText: hasServerProcessedAnswerText(message) || undefined,
    sources: sources.length ? sources : undefined,
  };
}
