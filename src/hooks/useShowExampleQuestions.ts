import { useLocalStorage } from './useLocalStorage';

export function useShowExampleQuestions() {
  return useLocalStorage<boolean>('show-example-questions', true);
}
