'use client';

import { useEffect, useRef } from 'react';
import Link from 'next/link';
import { useRouter, usePathname } from 'next/navigation';
import { ConversationList } from './ConversationList';
import { SearchModal } from './SearchModal';
import { Icon } from '@/src/components/ui/Icon';
import { LogoIcon } from '@/src/components/ui/LogoIcon';
import { Tooltip } from '@/src/components/ui/Tooltip';
import { useLocalStorage } from '@/src/hooks/useLocalStorage';
import { useWelcomeEffects } from '@/src/hooks/useWelcomeEffects';
import { useConversationStore } from '@/src/stores/conversationStore';
import { useChutesSession } from '@/src/hooks/useChutesSession';
import { useSearch } from '@/src/contexts/SearchContext';
import { useSidebar } from '@/src/contexts/SidebarContext';
import { getAvatarUrl } from '@/src/lib/avatar';

const iconButton = 'grid size-11 shrink-0 place-items-center rounded-xl text-text-muted hover:bg-hover hover:text-text-primary';
const navItem = 'flex min-h-11 items-center gap-3 rounded-xl px-3 text-base text-text-muted hover:bg-hover hover:text-text-primary lg:text-sm';

export function Sidebar() {
  const router = useRouter();
  const pathname = usePathname();
  const { isOpen, isDesktop, open, close } = useSidebar();
  const [providerId] = useLocalStorage<string>('selected-provider', 'openrouter');
  const [apiKey] = useLocalStorage<string>('openrouter-api-key', '');
  const [profileName] = useLocalStorage<string>('user-profile-name', 'You');
  const [welcomeEffects, , effectsHydrated] = useWelcomeEffects();
  const { isSignedIn: isChutesSignedIn } = useChutesSession();
  const setActive = useConversationStore((s) => s.setActive);
  const { isSearchOpen, openSearch, closeSearch } = useSearch();
  const dismissRef = useRef<HTMLButtonElement>(null);
  const expandRef = useRef<HTMLButtonElement>(null);
  const previousPathname = useRef(pathname);
  const drawerOpen = isOpen && !isDesktop;
  const isConnected = providerId === 'chutes' ? isChutesSignedIn : Boolean(apiKey);
  const isFreeMode = process.env.NEXT_PUBLIC_FREE_MODE === 'true';

  useEffect(() => {
    if (!drawerOpen) return;
    dismissRef.current?.focus({ preventScroll: true });
    return () => {
      document.getElementById('open-chat-sidebar')?.focus({ preventScroll: true });
    };
  }, [drawerOpen]);

  useEffect(() => {
    // Keep the drawer visible until the destination of an internal link is ready.
    const changed = previousPathname.current !== pathname;
    previousPathname.current = pathname;
    if (changed && drawerOpen) close();
  }, [pathname, drawerOpen, close]);

  function closeOnMobile() {
    if (!isDesktop) close();
  }

  function newChat() {
    setActive(null);
    if (pathname !== '/') router.push('/');
    closeOnMobile();
  }

  function search() {
    openSearch();
  }

  return (
    <>
      {!isOpen && (
        <nav aria-label="Compact navigation" className="hidden w-14 shrink-0 flex-col items-center gap-2 overflow-y-auto border-r border-border bg-bg-muted py-2 lg:flex">
          <Tooltip side="right" content="Expand sidebar">
            <button type="button" ref={expandRef} onClick={() => { open(); requestAnimationFrame(() => dismissRef.current?.focus()); }}
              className={`${iconButton} group`} aria-label="Expand sidebar" aria-controls="chat-sidebar" aria-expanded={false}>
              <span aria-hidden="true" className="col-start-1 row-start-1 group-hover:invisible group-focus-visible:invisible">
                <LogoIcon size={34} animated={effectsHydrated && welcomeEffects} />
              </span>
              <span aria-hidden="true" className="invisible col-start-1 row-start-1 group-hover:visible group-focus-visible:visible">
                <Icon name="lucide:panel-left-open" size={20} />
              </span>
            </button>
          </Tooltip>
          <Tooltip side="right" content="Search chats">
            <button type="button" onClick={search} className={iconButton} aria-label="Search chats">
              <Icon name="search" size={20} />
            </button>
          </Tooltip>
          <Tooltip side="right" content="New chat">
            <button type="button" onClick={newChat} className={`${iconButton} text-accent!`} aria-label="New chat">
              <Icon name="edit" size={21} />
            </button>
          </Tooltip>
          <Tooltip side="right" content="Settings">
            <Link href="/settings" aria-label="Settings" className={`${iconButton} mt-auto`}>
              <Icon name="settings" size={20} />
            </Link>
          </Tooltip>
        </nav>
      )}
      {drawerOpen && (
        <div aria-hidden="true" className="absolute inset-0 z-30 bg-black/55 lg:hidden" onClick={close} />
      )}
      <aside
        id="chat-sidebar"
        inert={!isOpen}
        aria-label="Chat sidebar"
        role={drawerOpen ? 'dialog' : undefined}
        aria-modal={drawerOpen || undefined}
        onKeyDown={(event) => {
          if (drawerOpen && event.key === 'Escape' && !event.defaultPrevented) {
            event.preventDefault();
            close();
          }
        }}
        className={`absolute inset-y-0 left-0 z-40 flex w-[min(90%,21rem)] flex-col overflow-hidden rounded-r-2xl bg-bg-muted
          pl-[env(safe-area-inset-left)] pt-[env(safe-area-inset-top)] transition-transform duration-200 motion-reduce:transition-none
          lg:relative lg:inset-auto lg:z-auto lg:shrink-0 lg:rounded-none lg:transition-none
          ${isOpen ? 'translate-x-0 border-r border-border lg:w-72 2xl:w-80' : 'invisible -translate-x-full lg:hidden'}`}
      >
        <div className="flex min-h-14 shrink-0 items-center justify-between gap-2 px-3 py-1">
          <button type="button" onClick={newChat} aria-label="Quily home" className="grid size-11 shrink-0 place-items-center rounded-xl hover:bg-hover">
            <LogoIcon size={34} animated={effectsHydrated && welcomeEffects && isOpen} />
          </button>
          <button type="button" onClick={search} aria-label="Search chats" className={`${iconButton} ml-auto hidden lg:grid`}>
            <Icon name="search" size={20} />
          </button>
          <button type="button" ref={dismissRef} onClick={() => {
            close();
            if (isDesktop) requestAnimationFrame(() => expandRef.current?.focus());
          }} className={iconButton} aria-label={isDesktop ? 'Collapse sidebar' : 'Close sidebar'}>
            <Icon name={isDesktop ? 'lucide:panel-left-close' : 'x'} size={22} />
          </button>
        </div>
        <nav className="hidden shrink-0 px-3 pb-2 lg:block" aria-label="Chat actions">
          <button type="button" onClick={newChat} className={`${navItem} w-full bg-bg-base font-medium text-text-primary`}>
            <Icon name="edit" size={21} className="shrink-0 text-accent" /> New chat
          </button>
        </nav>
        <ConversationList onNavigate={closeOnMobile} secondaryNav={
          <>
            <Link href="/about" onNavigate={pathname === '/about' ? closeOnMobile : undefined} className={navItem}>
              <Icon name="info" size={18} /> About
            </Link>
            <a href="https://quilibrium.one/links" target="_blank" rel="noopener noreferrer"
              onClick={closeOnMobile} className={navItem}>
              <Icon name="link" size={18} />
              <span className="min-w-0 flex-1">Quilibrium Links</span>
              <Icon name="external-link" size={14} className="shrink-0" />
            </a>
          </>
        } />
        <footer className="flex shrink-0 items-center gap-2 border-t border-border bg-bg-base px-3 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))]">
          <Link href="/settings" onNavigate={pathname === '/settings' ? closeOnMobile : undefined} aria-label="Settings"
            className="flex min-h-12 min-w-12 items-center justify-center gap-2 rounded-full bg-bg-muted p-2 text-text-primary hover:bg-hover lg:flex-1 lg:justify-start lg:rounded-xl lg:bg-transparent">
            <Icon name="settings" size={21} className="lg:hidden" />
            {isDesktop && (
              <span className="relative shrink-0">
                <img src={getAvatarUrl(profileName)} alt="" width={28} height={28} className="size-7 rounded-full bg-surface/15" />
                {!isFreeMode && (
                  <span aria-label={isConnected ? 'Provider connected' : 'Provider disconnected'} role="img"
                    className={`absolute -bottom-0.5 -right-0.5 size-2.5 rounded-full ring-2 ring-bg-base ${isConnected ? 'bg-green-500' : 'bg-red-500'}`} />
                )}
              </span>
            )}
            <span className="hidden min-w-0 flex-1 truncate text-sm font-medium lg:block">{profileName}</span>
            <Icon name="settings" size={18} className="hidden shrink-0 text-text-muted lg:block" />
          </Link>
          <button type="button" onClick={search} aria-label="Search chats"
            className="flex min-h-12 min-w-0 flex-1 items-center gap-2 rounded-full border border-border bg-bg-muted px-3 text-left text-base text-text-muted hover:bg-hover lg:hidden">
            <Icon name="search" size={18} className="shrink-0" />
            <span className="truncate">Search chats</span>
          </button>
          <button type="button" onClick={newChat} aria-label="New chat"
            className="grid size-12 shrink-0 place-items-center rounded-full bg-accent text-gray-950 hover:brightness-110 lg:hidden">
            <Icon name="edit" size={21} />
          </button>
        </footer>
      </aside>
      <SearchModal open={isSearchOpen} onOpenChange={(value) => value ? openSearch() : closeSearch()} />
    </>
  );
}
