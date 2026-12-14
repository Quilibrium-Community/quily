import { useLocalStorage } from './useLocalStorage';

export function useShowFollowUpQuestions() {
  return useLocalStorage<boolean>('show-follow-up-questions', true);
}
