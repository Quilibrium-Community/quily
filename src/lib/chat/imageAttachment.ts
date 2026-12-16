import type { FileUIPart, UIMessage } from 'ai';

export const MAX_IMAGE_BYTES = 1024 * 1024;
export const MAX_IMAGE_EDGE = 1600;
export const MAX_IMAGE_CHAT_BODY_BYTES = 4_000_000;
export const IMAGE_MEDIA_TYPE = 'image/jpeg';
export const IMAGE_DATA_PREFIX = 'data:image/jpeg;base64,';
const IMAGE_MODEL_ID = 'deepseek/deepseek-v4.1-flash-1214';

export function supportsChatImages(provider: string, model: unknown) {
  return provider === 'openrouter' && model === IMAGE_MODEL_ID;
}

export function hasImageAttachment(message: UIMessage) {
  return message.role === 'user' && (
    message.parts.some(part => part.type === 'file') ||
    (message.metadata as { hadImage?: boolean } | undefined)?.hadImage === true
  );
}

export function removeImageBytes(message: UIMessage): UIMessage {
  if (!message.parts.some(part => part.type === 'file')) return message;
  return {
    ...message,
    metadata: { hadImage: true },
    parts: message.parts.filter(part => part.type !== 'file'),
  };
}

export function messagesForChatRequest(messages: UIMessage[], supportsImages: boolean) {
  let latest: UIMessage | undefined;
  if (supportsImages) {
    for (let index = messages.length - 1; index >= 0; index--) {
      const message = messages[index];
      if (hasImageAttachment(message)) {
        latest = message;
        break;
      }
    }
  }
  return messages.map(message => message === latest ? message : removeImageBytes(message));
}

export function hasImageBytes(message: UIMessage) {
  return message.parts.some(part => part.type === 'file');
}

export type ChatImage = Pick<FileUIPart, 'type' | 'mediaType' | 'url'>;
