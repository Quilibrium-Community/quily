'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { Icon } from '@/src/components/ui/Icon';
import { getTimeGroup } from '@/src/lib/utils/time';
import { useConversationStore } from '@/src/stores/conversationStore';
import { ConversationItem } from './ConversationList';

const timeGroups = ['Today', 'Past 7 days', 'Past 30 days', 'Older'];

export function ConversationSearch({ onClose, onSelect, autoFocus = false, bottomBar = false }: {
  onClose: () => void;
  onSelect?: (messageId?: string) => void;
  autoFocus?: boolean;
  bottomBar?: boolean;
}) {
  const [query, setQuery] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);
  const resultsRef = useRef<HTMLDivElement>(null);
  const focusTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const router = useRouter();
  const pathname = usePathname();
  const conversations = useConversationStore((state) => state.conversations);
  const setActive = useConversationStore((state) => state.setActive);
  const hasHydrated = useConversationStore((state) => state._hasHydrated);

  useEffect(() => () => clearTimeout(focusTimer.current), []);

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

  function keepFieldVisible() {
    clearTimeout(focusTimer.current);
    focusTimer.current = setTimeout(() => {
      const input = inputRef.current;
      if (input && document.activeElement === input) input.scrollIntoView({ block: 'end' });
    }, 300);
  }

  const closeButton = (
    <button type="button" onClick={onClose} aria-label="Close search"
      className={bottomBar
        ? 'grid size-12 shrink-0 place-items-center rounded-full border border-border bg-bg-muted text-text-primary hover:bg-hover'
        : 'grid size-11 shrink-0 place-items-center rounded-xl text-text-muted hover:bg-hover'}>
      <Icon name={bottomBar ? 'x' : 'arrow-left'} size={20} />
    </button>
  );
  const searchBar = (
    <div className={bottomBar
      ? 'flex shrink-0 items-center gap-2 border-t border-border bg-bg-base px-3 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))]'
      : 'flex shrink-0 items-center gap-2 border-b border-border bg-bg-base px-2 py-2 focus-within:border-border-focus'}>
      {!bottomBar && closeButton}
      <div className={bottomBar
        ? 'flex min-h-12 min-w-0 flex-1 items-center gap-2 rounded-full border border-border bg-bg-inset px-3 focus-within:border-border-focus'
        : 'flex min-w-0 flex-1 items-center gap-2'}>
        {bottomBar && <Icon name="search" size={18} className="shrink-0 text-text-muted" />}
        <input ref={inputRef} autoFocus={autoFocus} type="search" aria-label="Search conversations"
          value={query} onChange={(event) => {
            setQuery(event.target.value);
            if (resultsRef.current) resultsRef.current.scrollTop = 0;
          }}
          onFocus={bottomBar ? keepFieldVisible : undefined} placeholder={bottomBar ? 'Search chats' : 'Search conversations…'}
          className={`min-h-11 min-w-0 flex-1 bg-transparent text-base text-text-primary outline-none placeholder:text-text-muted [&::-webkit-search-cancel-button]:hidden ${bottomBar ? 'scroll-mb-16' : 'px-1'}`} />
        {query && (
          <button type="button" onClick={() => {
            setQuery('');
            if (resultsRef.current) resultsRef.current.scrollTop = 0;
            inputRef.current?.focus();
          }} aria-label="Clear search"
            className={`grid size-11 shrink-0 place-items-center rounded-full text-text-muted hover:bg-hover ${bottomBar ? '-mr-2' : ''}`}>
            <Icon name={bottomBar ? 'x-circle' : 'x'} size={18} />
          </button>
        )}
      </div>
      {bottomBar && closeButton}
    </div>
  );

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
        const order = bottomBar ? [...buttons, inputRef.current] : [inputRef.current, ...buttons];
        const index = order.indexOf(event.target as HTMLButtonElement);
        const next = order[index + (event.key === 'ArrowDown' ? 1 : -1)];
        if (index < 0 || !next) return;
        event.preventDefault();
        next.focus();
      }
    }}>
      {!bottomBar && searchBar}
      <div ref={resultsRef} className={`min-h-0 overflow-y-auto overscroll-contain p-2 modal-scrollbar ${bottomBar ? 'flex-1' : 'pb-[max(0.5rem,env(safe-area-inset-bottom))]'}`}>
        {!hasHydrated ? (
          <p role="status" className="px-3 py-6 text-text-muted">Loading conversations…</p>
        ) : !results.length ? (
          <p role="status" className="px-3 py-6 text-text-muted">{query.trim() ? 'No results found' : 'No conversations yet'}</p>
        ) : timeGroups.map((group) => {
          const matches = results.filter(({ conversation }) => getTimeGroup(conversation.updatedAt) === group);
          if (!matches.length) return null;
          return (
            <section key={group} aria-label={group}>
              <h2 className="px-3 py-2 text-base font-medium text-text-muted sm:text-sm">{group}</h2>
              {matches.map(({ conversation, messageId, preview }) => (
                <ConversationItem key={conversation.id} conversation={conversation} preview={preview}
                  onSelect={() => select(conversation.id, messageId)} />
              ))}
            </section>
          );
        })}
      </div>
      {bottomBar && searchBar}
    </div>
  );
}
