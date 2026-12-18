import { useLocalStorage } from './useLocalStorage';

export function useShowHomepageShortcuts() {
  return useLocalStorage<boolean>('show-homepage-shortcuts', true);
}
