'use client';

import { useEffect, useState, useCallback } from 'react';
import { ChatContainer } from '@/src/components/chat/ChatContainer';
import { Turnstile } from '@/src/components/Turnstile';
import { useLocalStorage } from '@/src/hooks/useLocalStorage';
import { useConversationStore } from '@/src/stores/conversationStore';
import { RECOMMENDED_MODELS } from '@/src/lib/openrouter';
import { getDefaultProvider } from '@/src/lib/providers';
import { ChatSkeleton } from '@/src/components/ui/Skeleton';
import { useChutesSession } from '@/src/hooks/useChutesSession';
import { useTurnstileSession } from '@/src/hooks/useTurnstileSession';

/**
 * Main chat page integrating sidebar and chat components.
 *
 * Layout: Sidebar (w-72) | Chat (flex-1)
 *
 * State management:
 * - apiKey: useLocalStorage for persistence
 * - model: useLocalStorage for persistence
 * - activeId: Zustand conversation store
 *
 * Hydration:
 * - Shows loading skeleton until both stores hydrated
 * - Prevents hydration mismatch from localStorage values
 *
 * Turnstile bot protection:
 * - Turnstile state lives HERE (not in ChatContainer) so it persists
 *   across chat switches. ChatContainer remounts when chatRevision changes,
 *   but this page component does not.
 */
const isFreeMode = process.env.NEXT_PUBLIC_FREE_MODE === 'true';
// The chat API already accepts requests without a token in development.
const requiresTurnstile = process.env.NODE_ENV !== 'development';

export default function HomePage() {
  // API key and model from localStorage
  const [providerId, setProviderId, providerHydrated] = useLocalStorage<string>(
    'selected-provider',
    getDefaultProvider().id
  );
  const [apiKey, setApiKey, apiKeyHydrated] = useLocalStorage<string>(
    'openrouter-api-key',
    ''
  );
  const [openrouterModel, , openrouterModelHydrated] = useLocalStorage<string>(
    'openrouter-model',
    RECOMMENDED_MODELS[0].id
  );
  const [chutesModel, , chutesModelHydrated] = useLocalStorage<string>(
    'chutes-model',
    process.env.NEXT_PUBLIC_CHUTES_DEFAULT_MODEL || ''
  );

  // Chutes session state for access checking
  const { isSignedIn: isChutesSignedIn, loading: chutesLoading } = useChutesSession();

  // Active conversation from Zustand store
  const activeId = useConversationStore((state) => state.activeId);
  const chatRevision = useConversationStore((state) => state.chatRevision);
  const hasHydrated = useConversationStore((state) => state._hasHydrated);

  // Check if user already has a verified Turnstile session cookie.
  // The cookie is HttpOnly so the client can't read it directly.
  const { verified: hasExistingSession, loading: turnstileLoading } = useTurnstileSession(requiresTurnstile);

  // Turnstile bot protection state (lives here to persist across chat switches)
  // - null = waiting for verification (input disabled)
  // - string (even empty) = verified (input enabled)
  const [turnstileToken, setTurnstileToken] = useState<string | null>(null);

  // When session check confirms existing cookie, skip the widget entirely
  useEffect(() => {
    if (!turnstileLoading && hasExistingSession) {
      setTurnstileToken(''); // empty string = verified (no fresh token needed)
    }
  }, [turnstileLoading, hasExistingSession]);

  const handleTurnstileVerify = useCallback((token: string) => {
    setTurnstileToken(token);
  }, []);

  // Tokens are single-use: once one is sent, ask the widget for a fresh one.
  const [turnstileResetSignal, setTurnstileResetSignal] = useState(0);
  const handleTurnstileTokenUsed = useCallback(() => {
    setTurnstileToken(null);
    setTurnstileResetSignal((n) => n + 1);
  }, []);

  const handleTurnstileExpire = useCallback(() => {
    setTurnstileToken(null);
  }, []);

  // Wait for all stores to hydrate before rendering
  const isHydrated =
    providerHydrated &&
    apiKeyHydrated &&
    openrouterModelHydrated &&
    chutesModelHydrated &&
    hasHydrated;

  // In free mode, auto-set provider to openrouter (server uses OPENROUTER_API_KEY)
  useEffect(() => {
    if (isFreeMode && isHydrated && providerId !== 'openrouter') {
      setProviderId('openrouter');
    }
  }, [isHydrated, providerId, setProviderId]);

  // Check which providers have valid credentials
  // In free mode, openrouter is always accessible (server uses its own key)
  const hasOpenRouterAccess = isFreeMode || apiKey.length > 0;
  const hasChutesAccess = isChutesSignedIn && Boolean(chutesModel);

  // Auto-fallback: if selected provider has no access but the other does, switch
  useEffect(() => {
    if (!isHydrated || chutesLoading) return;

    const selectedHasAccess =
      providerId === 'openrouter' ? hasOpenRouterAccess : hasChutesAccess;
    const otherHasAccess =
      providerId === 'openrouter' ? hasChutesAccess : hasOpenRouterAccess;

    // If selected provider lacks access but the other one has it, auto-switch
    if (!selectedHasAccess && otherHasAccess) {
      const newProvider = providerId === 'openrouter' ? 'chutes' : 'openrouter';
      setProviderId(newProvider);
    }
  }, [
    isHydrated,
    chutesLoading,
    providerId,
    hasOpenRouterAccess,
    hasChutesAccess,
    setProviderId,
  ]);

  const activeModel = providerId === 'chutes' ? chutesModel : openrouterModel;

  // Show skeleton until localStorage is hydrated, Turnstile session check completes,
  // AND Chutes session check completes. This prevents flash of "Verifying..." or
  // ProviderSetup when returning from OAuth.
  // In free mode, skip waiting for chutesLoading (no OAuth check needed)
  if (!isHydrated || turnstileLoading || (!isFreeMode && providerId === 'chutes' && chutesLoading)) {
    return <ChatSkeleton />;
  }

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="min-h-0 flex-1">
        <ChatContainer
          key={chatRevision}
          providerId={providerId}
          onProviderChange={setProviderId}
          apiKey={apiKey}
          onApiKeyChange={setApiKey}
          model={activeModel}
          conversationId={activeId}
          turnstileToken={requiresTurnstile ? turnstileToken : ''}
          onTurnstileTokenUsed={handleTurnstileTokenUsed}
        />
      </div>

      {/* Turnstile widget lives here (outside keyed ChatContainer) so it
          persists across chat switches. Uses 'interaction-only' appearance:
          most users never see it. Server sets session cookie after first
          successful verification. Skip entirely if session cookie exists. */}
      {requiresTurnstile && !hasExistingSession && (
        <Turnstile
          onVerify={handleTurnstileVerify}
          verified={turnstileToken !== null}
          onExpire={handleTurnstileExpire}
          resetSignal={turnstileResetSignal}
        />
      )}

    </div>
  );
}
