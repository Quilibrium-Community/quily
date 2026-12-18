'use client';

import { useEffect } from 'react';

/**
 * Keeps the CSS variable --app-height aligned with the actually-visible viewport
 * height (window.visualViewport), keyboard included.
 *
 * The keyboard can shrink and pan the visual viewport while the layout viewport
 * stays unchanged. Size and position the fixed app shell using those measurements.
 *
 * .h-screen-safe (globals.css) uses var(--app-height, 100dvh): without JS or
 * without visualViewport it degrades to 100dvh.
 */
export function useVisualViewportSync() {
  useEffect(() => {
    const vv = window.visualViewport;
    if (!vv) return;

    const root = document.documentElement;

    const sync = () => {
      // During pinch-zoom the visual height shrinks because of the zoom, not the
      // keyboard: leave the layout untouched.
      if (vv.scale > 1.01) return;
      root.style.setProperty('--app-height', `${vv.height}px`);
      // Follow browser panning without scrolling the document during keyboard transitions.
      const top = Math.max(0, vv.offsetTop);
      root.style.setProperty('--app-top', `${top}px`);
      root.style.setProperty('--app-bottom-inset', `${Math.max(0, root.clientHeight - top - vv.height)}px`);
    };

    sync();
    vv.addEventListener('resize', sync);
    vv.addEventListener('scroll', sync);
    window.addEventListener('resize', sync);
    window.addEventListener('pageshow', sync);
    return () => {
      vv.removeEventListener('resize', sync);
      vv.removeEventListener('scroll', sync);
      window.removeEventListener('resize', sync);
      window.removeEventListener('pageshow', sync);
      root.style.removeProperty('--app-height');
      root.style.removeProperty('--app-top');
      root.style.removeProperty('--app-bottom-inset');
    };
  }, []);
}
