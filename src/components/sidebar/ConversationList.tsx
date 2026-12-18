'use client';

import { useState, useRef, useEffect } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import * as Dialog from '@radix-ui/react-dialog';
import { useConversationStore, Conversation } from '@/src/stores/conversationStore';
import { Icon } from '@/src/components/ui/Icon';
import { Tooltip } from '@/src/components/ui/Tooltip';
import { ConversationActions } from '@/src/components/chat/ConversationActions';
import { useSidebar } from '@/src/contexts/SidebarContext';

const conversationDate = new Intl.DateTimeFormat('en', { dateStyle: 'medium' });

interface ConversationListProps {
  onNavigate?: () => void;
  secondaryNav?: React.ReactNode;
}

export function ConversationItem({ conversation, isActive, onSelect, onStartSelection, preview, showDetailsTooltip }: {
  conversation: Conversation;
  isActive?: boolean;
  onSelect: () => void;
  onStartSelection?: () => void;
  preview?: string;
  showDetailsTooltip?: boolean;
}) {
  const date = conversationDate.format(conversation.updatedAt);
  const button = (
    <button
      type="button"
      aria-current={isActive ? 'true' : undefined}
      data-conversation-result
      onClick={(event) => {
        if (onStartSelection && (event.ctrlKey || event.metaKey)) onStartSelection();
        else onSelect();
      }}
      className={`flex min-h-11 min-w-0 flex-1 items-center gap-2 rounded-lg px-2 py-2 text-left ${preview === undefined ? 'lg:min-h-8 lg:py-1' : ''}`}
    >
      {preview !== undefined && conversation.pinned && <Icon name="lucide:pin" size={14} className="shrink-0 text-text-muted" />}
      <span className="min-w-0">
        <span className={`block truncate text-base font-medium lg:text-sm ${isActive ? 'text-text-primary' : 'text-text-primary/80'}`}>{conversation.title}</span>
        {preview && <span className="mt-1 line-clamp-2 wrap-anywhere text-sm text-text-muted">{preview}</span>}
        {preview !== undefined && <time className="mt-0.5 block text-sm text-text-muted lg:text-xs">{date}</time>}
      </span>
    </button>
  );
  // Desktop rows are compact (Claude-style); the 44px touch target stays below lg.
  // The row keeps its highlight while its options menu is open.
  const row = (
    <div className={`flex min-w-0 items-center gap-2 rounded-xl px-1 lg:gap-1 lg:rounded-lg ${isActive ? 'bg-hover-strong/65' : 'hover:bg-hover-strong/40 has-[[data-state=open]]:bg-hover-strong/40 dark:in-[.floating-surface]:hover:bg-bg-base/50 dark:in-[.floating-surface]:has-[[data-state=open]]:bg-bg-base/50'}`}>
      <ConversationActions conversation={conversation} onStartSelection={onStartSelection}>
        {button}
      </ConversationActions>
    </div>
  );
  if (!showDetailsTooltip) return row;
  // Tooltip anchors to the whole row so it opens just outside the sidebar edge.
  return (
    <Tooltip side="right" sideOffset={14} content={
      <span className="block max-w-56 wrap-anywhere">
        {conversation.title}
        <time className="mt-1 block font-normal">{date}</time>
      </span>
    }>
      {row}
    </Tooltip>
  );
}

/**
 * Scrollable conversation history list.
 *
 * Uses Zustand store for conversation state.
 * Waits for hydration before rendering to prevent SSR mismatch.
 * New Chat button and Settings are handled by parent Sidebar component.
 */
export function ConversationList({ onNavigate, secondaryNav }: ConversationListProps = {}) {
  const router = useRouter();
  const pathname = usePathname();
  const { isDesktop } = useSidebar();
  const conversations = useConversationStore((s) => s.conversations);
  const activeId = useConversationStore((s) => s.activeId);
  const hasHydrated = useConversationStore((s) => s._hasHydrated);
  const setActive = useConversationStore((s) => s.setActive);
  const deleteConversations = useConversationStore((s) => s.deleteConversations);
  const [selectedIds, setSelectedIds] = useState<Set<string> | null>(null);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);

  // State for collapsible sections
  const [pinnedCollapsed, setPinnedCollapsed] = useState(false);
  const [recentsCollapsed, setRecentsCollapsed] = useState(false);

  const scrollContainerRef = useRef<HTMLDivElement>(null);

  const selecting = selectedIds !== null && conversations.length > 0;
  const pinnedExpanded = selecting || !pinnedCollapsed;
  const recentsExpanded = selecting || !recentsCollapsed;

  useEffect(() => {
    if (selecting) {
      scrollContainerRef.current?.querySelector<HTMLInputElement>('input[type="checkbox"]:checked')?.focus({ preventScroll: true });
    } else {
      setSelectedIds(null);
      setShowDeleteConfirm(false);
    }
  }, [selecting]);

  // Show skeleton while hydrating
  if (!hasHydrated) {
    return (
      <div className="flex-1 overflow-y-auto p-2 space-y-2">
        <div className="h-14 bg-surface/10 dark:bg-surface/15 rounded-lg animate-pulse" />
        <div className="h-14 bg-surface/10 dark:bg-surface/15 rounded-lg animate-pulse" />
        <div className="h-14 bg-surface/10 dark:bg-surface/15 rounded-lg animate-pulse" />
      </div>
    );
  }

  // Sort by createdAt (newest first) for stable positioning
  const sortedConversations = [...conversations].sort(
    (a, b) => b.createdAt - a.createdAt
  );

  // Split into pinned and recent sections
  const pinnedConversations = sortedConversations.filter((c) => c.pinned);
  const recentConversations = sortedConversations.filter((c) => !c.pinned);
  const selectedConversations = sortedConversations.filter(({ id }) => selectedIds?.has(id));
  const selectedCount = selectedConversations.length;

  const toggleSelected = (id: string) => {
    setSelectedIds((current) => {
      if (!current) return current;
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleBulkDelete = () => {
    if (!selectedCount) return;
    deleteConversations(selectedConversations.map(({ id }) => id));
    setShowDeleteConfirm(false);
    setSelectedIds(null);
  };

  const handleSelect = (id: string) => {
    setActive(id);
    if (pathname !== '/') {
      router.push('/');
    }
    onNavigate?.();
  };

  const renderConversation = (conversation: Conversation) => selecting ? (
    <label
      key={conversation.id}
      className="flex min-h-11 cursor-pointer items-center gap-3 rounded-lg px-3 py-2 text-base text-text-primary hover:bg-hover-strong/40 sm:text-sm"
    >
      <input
        type="checkbox"
        className="size-4 shrink-0"
        checked={selectedIds?.has(conversation.id) ?? false}
        onChange={() => toggleSelected(conversation.id)}
      />
      <span className="truncate">{conversation.title}</span>
    </label>
  ) : (
    <ConversationItem
      key={conversation.id}
      conversation={conversation}
      isActive={pathname === '/' && activeId === conversation.id}
      showDetailsTooltip={isDesktop}
      onSelect={() => handleSelect(conversation.id)}
      onStartSelection={() => setSelectedIds(new Set([conversation.id]))}
    />
  );

  return (
    <>
      <div
        ref={scrollContainerRef}
        className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-2 pb-2 space-y-1 sidebar-scrollbar"
      >
        {/* Secondary nav items scroll away naturally under the fixed nav */}
        {secondaryNav && (
          <div>
            {secondaryNav}
          </div>
        )}

        {/* Separator between nav items and conversations */}
        {secondaryNav && sortedConversations.length > 0 && (
          <div className="border-b border-surface/15 dark:border-surface/20 my-2 -mx-2" />
        )}

        {sortedConversations.length === 0 ? (
          <p className="text-base sm:text-sm text-gray-500 dark:text-gray-400 text-center py-4">
            No conversations yet
          </p>
        ) : (
          [
            { label: 'Pinned', icon: 'lucide:pin', items: pinnedConversations, expanded: pinnedExpanded, toggle: setPinnedCollapsed },
            { label: 'Recent', icon: 'clock', items: recentConversations, expanded: recentsExpanded, toggle: setRecentsCollapsed },
          ].map(({ label, icon, items, expanded, toggle }) => items.length > 0 && (
            <section key={label} aria-label={label} className="mb-2">
              <button type="button" onClick={() => toggle((collapsed) => !collapsed)}
                aria-expanded={expanded} disabled={selecting}
                className="flex min-h-11 w-full items-center gap-2 rounded-lg px-3 text-left text-sm font-medium text-text-muted hover:bg-hover hover:text-text-primary">
                <Icon name={icon} size={16} />
                <span className="flex-1">{label}</span>
                <span>{items.length}</span>
                <Icon name="chevron-down" size={16} className={expanded ? '' : '-rotate-90'} />
              </button>
              {expanded && <div className="space-y-1 lg:space-y-0.5">{items.map(renderConversation)}</div>}
            </section>
          ))
        )}
      </div>
      {selecting && (
        <div className="flex shrink-0 items-center justify-between gap-2 border-t border-surface/15 px-2 py-2">
          <button
            type="button"
            onClick={() => setSelectedIds(null)}
            className="min-h-11 min-w-11 rounded-lg px-2 text-base text-text-primary hover:bg-hover-strong/40 sm:text-sm"
          >
            Cancel
          </button>
          <Dialog.Root open={showDeleteConfirm} onOpenChange={setShowDeleteConfirm}>
            <Dialog.Trigger asChild>
              <button
                type="button"
                disabled={selectedCount === 0}
                className="min-h-11 min-w-11 rounded-lg px-2 text-base text-red-600 hover:bg-red-500/10 disabled:opacity-50 sm:text-sm dark:text-red-400"
              >
                Delete ({selectedCount})
              </button>
            </Dialog.Trigger>
            <Dialog.Portal>
              <Dialog.Overlay className="fixed inset-0 z-50 bg-black/50 animate-in fade-in-0" />
              <Dialog.Content
                className="fixed top-1/2 left-1/2 z-50 w-11/12 max-w-sm -translate-x-1/2 -translate-y-1/2 rounded-xl floating-surface p-6 shadow-xl animate-in fade-in-0 zoom-in-95"
              >
                <Dialog.Title className="text-lg font-semibold text-text-primary">
                  Delete {selectedCount} {selectedCount === 1 ? 'chat' : 'chats'}?
                </Dialog.Title>
                <Dialog.Description className="mt-2 text-base text-gray-500 sm:text-sm dark:text-gray-400">
                  The selected chat history will be permanently deleted.
                </Dialog.Description>
                <div className="mt-6 flex justify-end gap-3">
                  <Dialog.Close asChild>
                    <button
                      type="button"
                      className="min-h-11 min-w-11 rounded-lg bg-btn-secondary px-4 text-base font-medium text-text-primary hover:bg-btn-secondary-hover sm:text-sm"
                    >
                      Cancel
                    </button>
                  </Dialog.Close>
                  <button
                    type="button"
                    onClick={handleBulkDelete}
                    disabled={selectedCount === 0}
                    className="min-h-11 min-w-11 rounded-lg bg-btn-danger px-4 text-base font-medium text-white hover:bg-btn-danger-hover disabled:opacity-50 sm:text-sm"
                  >
                    Delete
                  </button>
                </div>
              </Dialog.Content>
            </Dialog.Portal>
          </Dialog.Root>
        </div>
      )}
    </>
  );
}
