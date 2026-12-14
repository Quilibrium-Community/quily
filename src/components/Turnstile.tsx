'use client';

import { useEffect, useRef } from 'react';

declare global {
  interface Window {
    turnstile?: {
      render: (
        container: HTMLElement,
        options: {
          sitekey: string;
          callback: (token: string) => void;
          'error-callback'?: () => void;
          'expired-callback'?: () => void;
          theme?: 'light' | 'dark' | 'auto';
          size?: 'normal' | 'compact' | 'flexible';
          appearance?: 'always' | 'execute' | 'interaction-only';
          'refresh-expired'?: 'auto' | 'manual' | 'never';
        }
      ) => string;
      reset: (widgetId: string) => void;
      remove: (widgetId: string) => void;
      getResponse: (widgetId: string) => string | undefined;
    };
  }
}

let scriptLoad: Promise<void> | undefined;

function loadTurnstile() {
  if (window.turnstile) return Promise.resolve();
  scriptLoad ??= new Promise<void>((resolve, reject) => {
    const script = document.createElement('script');
    const fail = () => {
      clearTimeout(timeout);
      script.remove();
      scriptLoad = undefined;
      reject(new Error('Turnstile script did not load'));
    };
    const timeout = setTimeout(fail, 15_000);
    script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
    script.async = true;
    script.onload = () => {
      if (!window.turnstile) {
        fail();
        return;
      }
      clearTimeout(timeout);
      resolve();
    };
    script.onerror = fail;
    document.head.appendChild(script);
  });
  return scriptLoad;
}

interface TurnstileProps {
  onVerify: (token: string) => void;
  verified: boolean;
  onError?: () => void;
  onExpire?: () => void;
  /** Increment to request a fresh token (tokens are single-use). */
  resetSignal?: number;
  inline?: boolean;
}

/**
 * Cloudflare Turnstile widget component.
 *
 * Uses 'interaction-only' appearance:
 * - Normal users: Verification happens automatically in background, callback fires immediately
 * - Suspicious users (VPN, etc): Checkbox appears, callback fires after they complete it
 *
 * The widget stays mounted so it can refresh after verification.
 */
export function Turnstile({ onVerify, verified, onError, onExpire, resetSignal = 0, inline = false }: TurnstileProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const widgetIdRef = useRef<string | null>(null);
  const siteKey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;

  useEffect(() => {
    if (!siteKey) {
      onVerify('');
      return;
    }

    let active = true;
    loadTurnstile().catch((error) => {
      if (active && !inline) onVerify('');
      throw error;
    }).then(() => {
      if (!active || !containerRef.current || !window.turnstile) return;
      widgetIdRef.current = window.turnstile.render(containerRef.current, {
        sitekey: siteKey,
        callback: onVerify,
        'error-callback': onError,
        'expired-callback': onExpire,
        theme: 'auto',
        size: inline ? 'compact' : 'normal',
        appearance: 'interaction-only',
        'refresh-expired': 'auto',
      });
    }).catch((error) => {
      if (!active) return;
      console.error('[Turnstile] Failed to initialize widget:', error);
      onError?.();
    });

    return () => {
      active = false;
      if (widgetIdRef.current && window.turnstile) {
        try {
          window.turnstile.remove(widgetIdRef.current);
        } catch (error) {
          console.error('[Turnstile] Widget cleanup failed:', error);
        }
        widgetIdRef.current = null;
      }
    };
  }, [siteKey, onVerify, onError, onExpire, inline]);

  // After each send the spent token is useless, so fetch a new one. This keeps
  // chat working even when the browser drops the turnstile_verified cookie.
  useEffect(() => {
    if (resetSignal === 0 || !widgetIdRef.current || !window.turnstile) return;
    try {
      window.turnstile.reset(widgetIdRef.current);
    } catch (err) {
      console.error('[Turnstile] Reset failed:', err);
      onError?.();
    }
  }, [resetSignal, onError]);

  if (!siteKey) {
    return null;
  }

  return (
    <div
      ref={containerRef}
      className={verified ? 'hidden' : 'flex shrink-0 justify-center'}
      aria-label="Security verification"
    />
  );
}
