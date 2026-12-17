'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type { CSSProperties } from 'react';
import { ChatHeader } from '@/src/components/chat/ChatHeader';
import { Sidebar } from '@/src/components/sidebar/Sidebar';
import { Icon } from '@/src/components/ui/Icon';
import { LogoIcon } from '@/src/components/ui/LogoIcon';
import { SearchProvider, useSearch } from '@/src/contexts/SearchContext';
import { SidebarProvider, useSidebar } from '@/src/contexts/SidebarContext';
import { useVisualViewportSync } from '@/src/hooks/useVisualViewportSync';
import { useChatFontSize } from '@/src/hooks/useChatFontSize';
import { useWelcomeEffects } from '@/src/hooks/useWelcomeEffects';
import { useConversationStore } from '@/src/stores/conversationStore';

export function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <SidebarProvider>
      <SearchProvider>
        <AppLayoutInner>{children}</AppLayoutInner>
      </SearchProvider>
    </SidebarProvider>
  );
}

const headerButton = 'grid size-11 shrink-0 place-items-center rounded-full text-text-primary hover:bg-hover';

function AppLayoutInner({ children }: { children: React.ReactNode }) {
  const { scale } = useChatFontSize();
  const [welcomeEffects, , effectsHydrated] = useWelcomeEffects();
  const { isOpen, isDesktop, open } = useSidebar();
  const { openSearch } = useSearch();
  const pathname = usePathname();
  const activeId = useConversationStore((s) => s.activeId);
  const setActive = useConversationStore((s) => s.setActive);
  const conversationId = pathname === '/' ? activeId : null;
  const isSection = pathname !== '/';
  useVisualViewportSync();

  return (
    <div className="app-shell h-screen-safe relative flex overflow-hidden bg-bg-base">
      <Sidebar />
      <main
        inert={!isDesktop && isOpen}
        style={{ '--chat-font-scale': scale } as CSSProperties}
        className="app-content flex min-h-0 min-w-0 flex-1 flex-col pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)]"
      >
        {pathname !== '/search' && pathname !== '/settings' && (
          <header className={`flex min-h-14 shrink-0 items-center gap-1 px-2 pt-[env(safe-area-inset-top)] lg:px-4
            ${conversationId ? 'border-b border-border' : 'lg:hidden'}`}>
            <button type="button" id="open-chat-sidebar" onClick={open} aria-label="Open sidebar"
              aria-controls="chat-sidebar" aria-expanded={isOpen} className={`${headerButton} lg:hidden`}>
              <Icon name="menu" size={22} />
            </button>
            {conversationId ? <ChatHeader conversationId={conversationId} /> : <div className="flex-1" />}
            {isSection ? (
              <Link href="/" aria-label="Back to chat" className={`${headerButton} link-unstyled lg:hidden`}>
                <Icon name="arrow-left" size={22} />
              </Link>
            ) : conversationId ? (
              <button type="button" onClick={openSearch} aria-label="Search chats" className={`${headerButton} lg:hidden`}>
                <Icon name="search" size={22} />
              </button>
            ) : (
              <button type="button" onClick={() => setActive(null)} aria-label="New chat" className={`${headerButton} lg:hidden`}>
                <LogoIcon size={30} animated={effectsHydrated && welcomeEffects} />
              </button>
            )}
          </header>
        )}
        {children}
      </main>
    </div>
  );
}
