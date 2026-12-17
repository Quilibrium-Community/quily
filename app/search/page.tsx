'use client';

import { ConversationSearch } from '@/src/components/sidebar/ConversationSearch';
import { useSearch } from '@/src/contexts/SearchContext';
import { useSidebar } from '@/src/contexts/SidebarContext';

export default function SearchPage() {
  const { closeSearchPage } = useSearch();
  const { isDesktop } = useSidebar();

  return (
    <div className="mx-auto flex min-h-0 w-full max-w-3xl flex-1 flex-col pt-[env(safe-area-inset-top)]"
      onKeyDown={(event) => {
        if (event.key === 'Escape' && !event.defaultPrevented && !event.nativeEvent.isComposing) closeSearchPage();
      }}>
      <h1 className="shrink-0 px-5 pt-5 pb-2 font-title text-2xl font-semibold text-text-primary lg:sr-only">Search chats</h1>
      <ConversationSearch autoFocus bottomBar={!isDesktop} onClose={closeSearchPage} />
    </div>
  );
}
