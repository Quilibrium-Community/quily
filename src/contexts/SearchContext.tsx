'use client';

import { createContext, useContext, useState, useCallback, useEffect, useLayoutEffect, useRef } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { useSidebar } from './SidebarContext';

interface SearchContextValue {
  isSearchOpen: boolean;
  openSearch: () => void;
  closeSearch: () => void;
  closeSearchPage: () => void;
  toggleSearch: () => void;
}

const SearchContext = createContext<SearchContextValue | null>(null);

export function SearchProvider({ children }: { children: React.ReactNode }) {
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const pendingSearchPage = useRef(false);
  const router = useRouter();
  const pathname = usePathname();
  const { isDesktop, close: closeSidebar } = useSidebar();

  const openSearch = useCallback(() => {
    if (isDesktop) {
      setIsSearchOpen(true);
    } else if (pathname !== '/search') {
      pendingSearchPage.current = true;
      closeSidebar();
      router.push('/search');
    }
  }, [closeSidebar, isDesktop, pathname, router]);

  useLayoutEffect(() => {
    if (pathname === '/search' && pendingSearchPage.current) {
      window.history.replaceState({ ...window.history.state, quilySearchOpened: true }, '');
    }
    pendingSearchPage.current = false;
  }, [pathname]);

  const closeSearch = useCallback(() => setIsSearchOpen(false), []);
  const closeSearchPage = useCallback(() => {
    if (window.history.state?.quilySearchOpened) router.back();
    else router.replace('/');
  }, [router]);

  const toggleSearch = useCallback(() => {
    if (pathname === '/search') {
      closeSearchPage();
    } else if (isDesktop) {
      setIsSearchOpen((prev) => !prev);
    } else {
      openSearch();
    }
  }, [closeSearchPage, isDesktop, openSearch, pathname]);

  useEffect(() => {
    if (!isDesktop) setIsSearchOpen(false);
  }, [isDesktop]);

  // Global keyboard shortcut: Ctrl+K (Windows/Linux) or Cmd+K (Mac)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Check for Ctrl+K or Cmd+K
      if (!e.defaultPrevented && (e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        // Don't trigger if focused on an input or textarea
        const target = e.target as HTMLElement;
        const isInputFocused =
          target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable;

        // Allow shortcut from search input itself (to close)
        if (isInputFocused && !isSearchOpen && pathname !== '/search') {
          return;
        }

        e.preventDefault();
        toggleSearch();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [toggleSearch, isSearchOpen, pathname]);

  return (
    <SearchContext.Provider
      value={{ isSearchOpen, openSearch, closeSearch, closeSearchPage, toggleSearch }}
    >
      {children}
    </SearchContext.Provider>
  );
}

export function useSearch() {
  const context = useContext(SearchContext);
  if (!context) {
    throw new Error('useSearch must be used within a SearchProvider');
  }
  return context;
}
