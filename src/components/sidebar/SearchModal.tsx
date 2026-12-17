'use client';

import * as Dialog from '@radix-ui/react-dialog';
import { useRef } from 'react';
import { ConversationSearch } from './ConversationSearch';

export function SearchModal({ open, onOpenChange }: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const opener = useRef<HTMLElement | null>(null);
  const selected = useRef<{ messageId?: string } | null>(null);
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-[60] bg-black/50" />
        <Dialog.Content
          onOpenAutoFocus={(event) => {
            selected.current = null;
            opener.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
            event.preventDefault();
            (event.target as HTMLElement).querySelector<HTMLInputElement>('input[type="search"]')?.focus();
          }}
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            if (!selected.current) {
              opener.current?.focus({ preventScroll: true });
            } else {
              const { messageId } = selected.current;
              const row = messageId && Array.from(document.querySelectorAll<HTMLElement>('[data-chat-message]'))
                .find((element) => element.dataset.chatMessage === messageId);
              const menuButton = document.querySelector<HTMLElement>('main header [aria-haspopup="menu"]');
              (row || menuButton)?.focus({ preventScroll: true });
            }
          }}
          className="fixed left-1/2 top-[calc(var(--app-top,0px)+min(4rem,8%))] z-[60]
          flex max-h-[calc(var(--app-height,100dvh)-min(8rem,16dvh))] w-[calc(100%-1rem)] max-w-lg -translate-x-1/2
          flex-col overflow-hidden rounded-xl border border-border dark:border-transparent bg-bg-elevated shadow-xl">
          <Dialog.Title className="sr-only">Search conversations</Dialog.Title>
          <Dialog.Description className="sr-only">Search your conversation history by title or message content.</Dialog.Description>
          <ConversationSearch onClose={() => onOpenChange(false)} onSelect={(messageId) => { selected.current = { messageId }; }} />
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
