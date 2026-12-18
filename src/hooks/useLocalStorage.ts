'use client';

import { useState, useEffect, useCallback, useRef } from 'react';

/**
 * Hook for persisting state to localStorage with SSR hydration safety.
 * Syncs across components and tabs, including pages restored by the browser.
 *
 * @param key - localStorage key
 * @param initialValue - default value used during SSR and before hydration
 * @returns [value, setValue, isHydrated] tuple
 *
 * Usage:
 * ```typescript
 * const [theme, setTheme, isHydrated] = useLocalStorage('theme', 'dark');
 * ```
 */
export function useLocalStorage<T>(
  key: string,
  initialValue: T
): [T, (value: T | ((prev: T) => T)) => void, boolean] {
  // Initialize with initialValue for SSR consistency
  const [storedValue, setStoredValue] = useState<T>(initialValue);
  const [isHydrated, setIsHydrated] = useState(false);
  const defaultValue = useRef(initialValue);

  // Track if component is mounted to avoid state updates during render
  const isMounted = useRef(false);

  // Hydrate from localStorage after mount (client-side only)
  useEffect(() => {
    isMounted.current = true;
    const readStoredValue = () => {
      try {
        const item = window.localStorage.getItem(key);
        setStoredValue(item === null ? defaultValue.current : JSON.parse(item));
      } catch (error) {
        console.warn(`Error reading localStorage key "${key}":`, error);
      }
    };
    const onStorage = (event: StorageEvent) => {
      if (event.storageArea === window.localStorage && (event.key === key || event.key === null)) readStoredValue();
    };
    const onPageShow = (event: PageTransitionEvent) => {
      if (event.persisted) readStoredValue();
    };

    readStoredValue();
    setIsHydrated(true);
    window.addEventListener('storage', onStorage);
    window.addEventListener('pageshow', onPageShow);

    return () => {
      isMounted.current = false;
      window.removeEventListener('storage', onStorage);
      window.removeEventListener('pageshow', onPageShow);
    };
  }, [key]);

  // Listen for changes from other components using the same key
  useEffect(() => {
    const handleStorageChange = (e: CustomEvent<{ key: string; value: T }>) => {
      // Only update if mounted and key matches - prevents updates during render
      if (e.detail.key === key && isMounted.current) {
        // Use setTimeout to defer state update outside of any render cycle
        setTimeout(() => {
          if (isMounted.current) {
            setStoredValue(e.detail.value);
          }
        }, 0);
      }
    };

    window.addEventListener('local-storage-change', handleStorageChange as EventListener);
    return () => {
      window.removeEventListener('local-storage-change', handleStorageChange as EventListener);
    };
  }, [key]);

  // Memoized setter that syncs to localStorage and notifies other components
  const setValue = useCallback(
    (value: T | ((prev: T) => T)) => {
      setStoredValue((prev) => {
        const valueToStore = value instanceof Function ? value(prev) : value;
        try {
          window.localStorage.setItem(key, JSON.stringify(valueToStore));
          // Dispatch custom event to sync other hook instances
          window.dispatchEvent(
            new CustomEvent('local-storage-change', {
              detail: { key, value: valueToStore },
            })
          );
        } catch (error) {
          console.warn(`Error setting localStorage key "${key}":`, error);
        }
        return valueToStore;
      });
    },
    [key]
  );

  return [storedValue, setValue, isHydrated];
}
