'use client';

import { useConversationStore } from '@/src/stores/conversationStore';
import { ConversationActions } from './ConversationActions';

export function ChatHeader({ conversationId }: { conversationId: string }) {
  const conversation = useConversationStore((state) =>
    state.conversations.find((candidate) => candidate.id === conversationId)
  );

  if (!conversation) return null;

  return (
    <div className="flex min-w-0 max-w-lg flex-1 items-center">
      <ConversationActions key={conversationId} conversation={conversation} titleTrigger />
    </div>
  );
}
