'use client';

import { useRouter } from 'next/navigation';
import { ConversationSearch } from '@/src/components/sidebar/ConversationSearch';

export default function SearchPage() {
  const router = useRouter();

  return (
    <div className="mx-auto flex min-h-0 w-full max-w-3xl flex-1 flex-col pt-[env(safe-area-inset-top)]"
      onKeyDown={(event) => {
        if (event.key === 'Escape' && !event.defaultPrevented) router.push('/');
      }}>
      <h1 className="sr-only">Search chats</h1>
      <ConversationSearch autoFocus onClose={() => router.push('/')} />
    </div>
  );
}
