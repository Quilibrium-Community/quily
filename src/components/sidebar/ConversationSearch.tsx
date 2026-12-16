'use client';

import { useMemo, useRef, useState } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { Icon } from '@/src/components/ui/Icon';
import { getTimeGroup } from '@/src/lib/utils/time';
import { useConversationStore } from '@/src/stores/conversationStore';
import { ConversationItem } from './ConversationList';

const timeGroups = ['Today', 'Past 7 days', 'Past 30 days', 'Older'];

export function ConversationSearch({ onClose, onSelect, autoFocus = false }: {
  onClose: () => void;
  onSelect?: (messageId?: string) => void;
  autoFocus?: boolean;
}) {
  const [query, setQuery] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);
  const resultsRef = useRef<HTMLDivElement>(null);
  const router = useRouter();
  const pathname = usePathname();
  const conversations = useConversationStore((state) => state.conversations);
  const setActive = useConversationStore((state) => state.setActive);
  const hasHydrated = useConversationStore((state) => state._hasHydrated);

  const results = useMemo(() => {
    const term = query.trim().toLowerCase();
    return conversations.flatMap((conversation) => {
      const titleMatches = conversation.title.toLowerCase().includes(term);
      const message = term ? conversation.messages.find((item) => item.content.toLowerCase().includes(term)) : undefined;
      if (!titleMatches && !message) return [];
      const start = message ? Math.max(0, message.content.toLowerCase().indexOf(term) - 24) : 0;
      const end = start + 140 + term.length;
      const preview = message
        ? `${start > 0 ? '…' : ''}${message.content.slice(start, end)}${end < message.content.length ? '…' : ''}`
        : '';
      return [{ conversation, messageId: message?.id, titleMatches, preview }];
    }).sort((a, b) => Number(b.titleMatches) - Number(a.titleMatches) || b.conversation.updatedAt - a.conversation.updatedAt);
  }, [conversations, query]);

  function select(conversationId: string, messageId?: string) {
    onSelect?.(messageId);
    setActive(conversationId, messageId);
    if (pathname !== '/search') onClose();
    if (pathname !== '/') router.push('/');
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col" onKeyDown={(event) => {
      if (event.defaultPrevented || event.nativeEvent.isComposing) return;
      const fieldActive = event.target === inputRef.current;
      const buttons = Array.from(resultsRef.current?.querySelectorAll<HTMLButtonElement>('[data-conversation-result]') ?? []);
      if (fieldActive && event.key === 'Enter' && buttons[0]) {
        event.preventDefault();
        buttons[0].click();
      }
      if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        const index = buttons.indexOf(event.target as HTMLButtonElement);
        if (!fieldActive && index < 0) return;
        const next = index + (event.key === 'ArrowDown' ? 1 : -1);
        if (next < -1 || next >= buttons.length) return;
        event.preventDefault();
        (next < 0 ? inputRef.current : buttons[next])?.focus();
      }
    }}>
      <div className="flex shrink-0 items-center gap-2 border-b border-border bg-bg-base px-2 py-2 focus-within:border-border-focus">
        <button type="button" onClick={onClose} aria-label="Close search"
          className="grid size-11 shrink-0 place-items-center rounded-xl text-text-muted hover:bg-hover">
          <Icon name="arrow-left" size={20} />
        </button>
        <input ref={inputRef} autoFocus={autoFocus} type="search" aria-label="Search conversations"
          value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search conversations…"
          className="min-h-11 min-w-0 flex-1 bg-transparent px-1 text-base text-text-primary outline-none placeholder:text-text-muted [&::-webkit-search-cancel-button]:hidden" />
        {query && (
          <button type="button" onClick={() => { setQuery(''); inputRef.current?.focus(); }} aria-label="Clear search"
            className="grid size-11 shrink-0 place-items-center rounded-full text-text-muted hover:bg-hover">
            <Icon name="x" size={18} />
          </button>
        )}
      </div>
      <div ref={resultsRef} className="min-h-0 overflow-y-auto overscroll-contain p-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] modal-scrollbar">
        {!hasHydrated ? (
          <p role="status" className="px-3 py-6 text-text-muted">Loading conversations…</p>
        ) : !results.length ? (
          <p role="status" className="px-3 py-6 text-text-muted">{query.trim() ? 'No results found' : 'No conversations yet'}</p>
        ) : timeGroups.map((group) => {
          const matches = results.filter(({ conversation }) => getTimeGroup(conversation.updatedAt) === group);
          if (!matches.length) return null;
          return (
            <section key={group} aria-label={group}>
              <h2 className="px-3 py-2 text-sm font-medium text-text-muted">{group}</h2>
              {matches.map(({ conversation, messageId, preview }) => (
                <ConversationItem key={conversation.id} conversation={conversation} preview={preview}
                  onSelect={() => select(conversation.id, messageId)} />
              ))}
            </section>
          );
        })}
      </div>
    </div>
  );
}
