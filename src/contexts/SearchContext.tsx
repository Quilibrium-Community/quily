'use client';

import { createContext, useContext, useState, useCallback, useEffect } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { useSidebar } from './SidebarContext';

interface SearchContextValue {
  isSearchOpen: boolean;
  openSearch: () => void;
  closeSearch: () => void;
  toggleSearch: () => void;
}

const SearchContext = createContext<SearchContextValue | null>(null);

export function SearchProvider({ children }: { children: React.ReactNode }) {
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const router = useRouter();
  const pathname = usePathname();
  const { isDesktop, close: closeSidebar } = useSidebar();

  const openSearch = useCallback(() => {
    if (isDesktop) {
      setIsSearchOpen(true);
    } else {
      closeSidebar();
      router.push('/search');
    }
  }, [closeSidebar, isDesktop, router]);

  const closeSearch = useCallback(() => setIsSearchOpen(false), []);

  const toggleSearch = useCallback(() => {
    if (pathname === '/search') {
      router.push('/');
    } else if (isDesktop) {
      setIsSearchOpen((prev) => !prev);
    } else {
      openSearch();
    }
  }, [isDesktop, openSearch, router, pathname]);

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
      value={{ isSearchOpen, openSearch, closeSearch, toggleSearch }}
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
