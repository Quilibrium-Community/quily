'use client';

import { useState, useLayoutEffect, useRef, type ReactNode } from 'react';
import * as DropdownMenu from '@radix-ui/react-dropdown-menu';
import * as Dialog from '@radix-ui/react-dialog';
import { Icon } from '@/src/components/ui/Icon';
import { useConversationStore, type Conversation } from '@/src/stores/conversationStore';

const menuItem = 'flex min-h-11 cursor-pointer items-center gap-3 rounded-lg px-3 text-base lg:min-h-8 lg:gap-2.5 lg:px-2.5 outline-none data-[highlighted]:bg-hover-strong dark:data-[highlighted]:bg-bg-base/50 lg:text-sm';

export function ConversationActions({ conversation, inHeader, onStartSelection, children }: {
  conversation: Conversation;
  inHeader?: boolean;
  onStartSelection?: () => void;
  children?: ReactNode;
}) {
  const updateTitle = useConversationStore((s) => s.updateTitle);
  const togglePinned = useConversationStore((s) => s.togglePinned);
  const deleteConversation = useConversationStore((s) => s.deleteConversation);
  const [rename, setRename] = useState<string | null>(null);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const renaming = rename !== null;
  const returnFocus = useRef(false);

  useLayoutEffect(() => {
    if (renaming) {
      inputRef.current?.focus();
      inputRef.current?.select();
    } else if (returnFocus.current) {
      returnFocus.current = false;
      triggerRef.current?.focus();
    }
  }, [renaming]);

  function finishRename(save: boolean, focusTrigger = false) {
    const title = rename?.trim();
    if (save && title && title !== conversation.title) updateTitle(conversation.id, title);
    returnFocus.current = focusTrigger;
    setRename(null);
  }

  return (
    <>
      {renaming ? (
        <input
          ref={inputRef}
          aria-label="Conversation title"
          value={rename}
          onChange={(event) => setRename(event.target.value)}
          onBlur={() => finishRename(true)}
          onKeyDown={(event) => {
            if (event.nativeEvent.isComposing) return;
            if (event.key === 'Enter' || event.key === 'Escape') {
              event.preventDefault();
              finishRename(event.key === 'Enter', true);
            }
          }}
          className="min-h-11 min-w-0 flex-1 lg:min-h-8 scroll-mb-16 rounded-lg bg-bg-base px-3 text-base text-text-primary outline-none ring-1 ring-border-focus"
        />
      ) : (
        <>
          {children}
          <DropdownMenu.Root>
            <DropdownMenu.Trigger asChild>
              <button
                ref={triggerRef}
                type="button"
                aria-label={`Chat options for ${conversation.title}`}
                className={`group grid size-11 shrink-0 place-items-center hover:text-text-primary
                  ${inHeader
                    ? 'rounded-full text-text-primary hover:bg-hover focus-visible:bg-hover data-[state=open]:bg-hover'
                    : 'rounded-md text-text-muted lg:size-7 data-[state=open]:text-text-primary'}`}
              >
                {inHeader ? (
                  <Icon name="more-vertical" size={22} />
                ) : (
                  <span className="grid size-7 place-items-center rounded-md group-hover:bg-hover-strong group-focus-visible:bg-hover-strong group-data-[state=open]:bg-hover-strong">
                    <Icon name="more-horizontal" size={18} />
                  </span>
                )}
              </button>
            </DropdownMenu.Trigger>
            <DropdownMenu.Portal>
              <DropdownMenu.Content
                align="end"
                sideOffset={4}
                alignOffset={inHeader ? 0 : -4}
                collisionPadding={8}
                onCloseAutoFocus={(event) => {
                  if (!triggerRef.current?.isConnected) event.preventDefault();
                }}
                className="z-[65] min-w-44 rounded-xl floating-surface p-1 text-text-primary shadow-xl"
              >
                <DropdownMenu.Item className={menuItem} onSelect={() => togglePinned(conversation.id)}>
                  <Icon name={conversation.pinned ? 'lucide:pin-off' : 'lucide:pin'} size={18} />
                  {conversation.pinned ? 'Unpin' : 'Pin'}
                </DropdownMenu.Item>
                <DropdownMenu.Item className={menuItem} onSelect={() => setRename(conversation.title)}>
                  <Icon name="edit-2" size={18} /> Rename
                </DropdownMenu.Item>
                {onStartSelection && (
                  <DropdownMenu.Item className={menuItem} onSelect={onStartSelection}>
                    <Icon name="check-square" size={18} /> Select chats
                  </DropdownMenu.Item>
                )}
                <DropdownMenu.Item className={`${menuItem} text-red-700 dark:text-red-300`} onSelect={() => setDeleteOpen(true)}>
                  <Icon name="trash-2" size={18} /> Delete
                </DropdownMenu.Item>
              </DropdownMenu.Content>
            </DropdownMenu.Portal>
          </DropdownMenu.Root>
        </>
      )}
      <Dialog.Root open={deleteOpen} onOpenChange={setDeleteOpen}>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-[70] bg-black/50" />
          <Dialog.Content onCloseAutoFocus={(event) => {
            event.preventDefault();
            triggerRef.current?.focus();
          }} className="fixed left-1/2 top-[calc(var(--app-top,0px)+var(--app-height,100dvh)/2)] z-[70] max-h-[calc(var(--app-height,100dvh)-1rem)] w-[calc(100%-2rem)] max-w-sm -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-xl floating-surface p-5 shadow-xl">
            <Dialog.Title className="text-lg font-semibold">Delete chat?</Dialog.Title>
            <Dialog.Description className="mt-2 wrap-anywhere text-base text-text-muted sm:text-sm">
              This will permanently delete &quot;{conversation.title}&quot;.
            </Dialog.Description>
            <div className="mt-5 flex justify-end gap-3">
              <Dialog.Close asChild>
                <button type="button" className="min-h-11 rounded-lg bg-btn-secondary px-4 hover:bg-btn-secondary-hover">Cancel</button>
              </Dialog.Close>
              <button type="button" className="min-h-11 rounded-lg bg-btn-danger px-4 font-medium text-white hover:bg-btn-danger-hover"
                onClick={() => deleteConversation(conversation.id)}>
                Delete
              </button>
            </div>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </>
  );
}
