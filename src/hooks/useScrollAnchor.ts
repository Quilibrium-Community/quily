'use client';

import { useCallback, useLayoutEffect, useRef, useState } from 'react';
import { readingPositions } from '@/src/lib/chat/viewMemory';
import { useConversationStore } from '@/src/stores/conversationStore';

const JUMP_DISTANCE = 120;

export function useScrollAnchor(conversationId: string | null, hasMessages: boolean, content: unknown) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const following = useRef(true);
  const lastTop = useRef(0);
  const touchY = useRef<number | null>(null);
  const [showJump, setShowJump] = useState(false);
  const searchTarget = useConversationStore((state) => state.searchTarget);
  const clearSearchTarget = useConversationStore((state) => state.clearSearchTarget);

  const syncJump = useCallback(() => {
    const node = scrollRef.current;
    if (node) setShowJump(node.scrollHeight - node.clientHeight - node.scrollTop > JUMP_DISTANCE);
  }, []);

  const jumpToLatest = useCallback(() => {
    const node = scrollRef.current;
    if (!node) return;
    following.current = true;
    node.scrollTop = node.scrollHeight;
    lastTop.current = node.scrollTop;
    syncJump();
  }, [syncJump]);

  useLayoutEffect(() => {
    const node = scrollRef.current;
    if (!node || !hasMessages) return;
    const saved = conversationId && readingPositions.get(conversationId);
    const rows = () => Array.from(node.querySelectorAll<HTMLElement>('[data-chat-message]'));
    const savedRow = saved && rows().find((row) => row.dataset.chatMessage === saved.messageId);

    following.current = !(saved && savedRow);
    if (saved && savedRow) {
      node.scrollTop += savedRow.getBoundingClientRect().top - node.getBoundingClientRect().top - saved.offset;
      lastTop.current = node.scrollTop;
      syncJump();
    } else {
      jumpToLatest();
    }

    const onScroll = () => {
      const current = node.scrollTop;
      if (current < lastTop.current - 0.5) following.current = false;
      if (current > lastTop.current && node.scrollHeight - node.clientHeight - current <= 2) following.current = true;
      lastTop.current = current;
      syncJump();
    };
    const observer = typeof ResizeObserver === 'undefined' ? undefined : new ResizeObserver(() => {
      if (following.current) jumpToLatest();
      else {
        lastTop.current = node.scrollTop;
        syncJump();
      }
    });
    observer?.observe(node);
    if (node.firstElementChild) observer?.observe(node.firstElementChild);
    node.addEventListener('scroll', onScroll, { passive: true });

    return () => {
      observer?.disconnect();
      node.removeEventListener('scroll', onScroll);
      if (!conversationId || !useConversationStore.getState().conversations.some(({ id }) => id === conversationId)) return;
      readingPositions.delete(conversationId);
      if (following.current) return;
      const top = node.getBoundingClientRect().top;
      const row = rows().find((item) => item.getBoundingClientRect().bottom > top + 1);
      const messageId = row?.dataset.chatMessage;
      if (row && messageId) {
        readingPositions.set(conversationId, { messageId, offset: row.getBoundingClientRect().top - top });
      }
    };
  }, [conversationId, hasMessages, jumpToLatest, syncJump]);

  useLayoutEffect(() => {
    if (hasMessages && following.current) jumpToLatest();
    else syncJump();
  }, [content, hasMessages, jumpToLatest, syncJump]);

  useLayoutEffect(() => {
    if (!searchTarget || searchTarget.conversationId !== conversationId || !hasMessages) return;
    const node = scrollRef.current;
    if (!node) return;
    const row = Array.from(node.querySelectorAll<HTMLElement>('[data-chat-message]')).find(
      (element) => element.dataset.chatMessage === searchTarget.messageId
    );
    if (row) {
      following.current = false;
      node.scrollTop += row.getBoundingClientRect().top - node.getBoundingClientRect().top
        - Math.max(12, (node.clientHeight - row.offsetHeight) / 2);
      lastTop.current = node.scrollTop;
      row.focus({ preventScroll: true });
      if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        row.animate?.([{ backgroundColor: 'var(--color-bg-muted)' }, { backgroundColor: 'transparent' }], 1800);
      }
      syncJump();
    }
    clearSearchTarget();
  }, [searchTarget, conversationId, hasMessages, content, clearSearchTarget, syncJump]);

  return {
    scrollRef,
    showJump,
    jumpToLatest,
    onWheel: (event: React.WheelEvent) => {
      if (event.deltaY < 0 && lastTop.current > 0) following.current = false;
      if (event.deltaY > 0 && scrollRef.current &&
          scrollRef.current.scrollHeight - scrollRef.current.clientHeight - scrollRef.current.scrollTop <= 2) {
        following.current = true;
      }
    },
    onTouchStart: (event: React.TouchEvent) => {
      touchY.current = event.touches.length === 1 ? event.touches[0].clientY : null;
    },
    onTouchMove: (event: React.TouchEvent) => {
      const next = event.touches[0]?.clientY;
      if (event.touches.length === 1 && touchY.current !== null && next > touchY.current && lastTop.current > 0) {
        following.current = false;
      }
      touchY.current = event.touches.length === 1 ? next : null;
    },
  };
}
