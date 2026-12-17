'use client';

import { useConversationStore } from '@/src/stores/conversationStore';
import { ConversationActions } from './ConversationActions';

export function ChatHeader({ conversationId }: { conversationId: string }) {
  const conversation = useConversationStore((state) =>
    state.conversations.find((candidate) => candidate.id === conversationId)
  );

  if (!conversation) return null;

  return (
    <div className="flex min-w-0 flex-1 items-center gap-2">
      <ConversationActions key={conversationId} conversation={conversation} inHeader>
        <div className="min-w-0 flex-1 px-2">
          <span title={conversation.title} className="block max-w-lg truncate text-base font-medium text-text-primary">
            {conversation.title}
          </span>
        </div>
      </ConversationActions>
    </div>
  );
}
