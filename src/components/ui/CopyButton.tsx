'use client';

import { useState, useEffect, useRef } from 'react';
import { Icon } from '@/src/components/ui/Icon';

interface CopyButtonProps {
  text: string;
  className?: string;
  size?: 'sm' | 'md' | 'lg';
  variant?: 'default' | 'ghost' | 'minimal';
}

/**
 * Copy button with visual feedback.
 * Shows the copy result beside the button.
 *
 * Props:
 * - text: Content to copy
 * - className: Additional CSS classes
 * - size: Button size (sm = 16px icons, md = 20px icons)
 * - variant: default (with background), ghost (hover-reveal for fine pointers), or minimal
 */
export function CopyButton({
  text,
  className = '',
  size = 'md',
  variant = 'default'
}: CopyButtonProps) {
  const [feedback, setFeedback] = useState('');
  const feedbackTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const copying = useRef(false);

  useEffect(() => () => {
    if (feedbackTimer.current) clearTimeout(feedbackTimer.current);
  }, []);

  const handleCopy = async () => {
    if (copying.current) return;
    copying.current = true;
    let copied = false;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
        copied = true;
      } else {
        copied = copyWithoutClipboardApi(text);
      }
    } catch {
      copied = false;
    } finally {
      copying.current = false;
    }

    if (feedbackTimer.current) clearTimeout(feedbackTimer.current);
    setFeedback(copied ? 'Copied' : 'Couldn’t copy');
    feedbackTimer.current = setTimeout(() => setFeedback(''), 2500);
  };

  const copied = feedback === 'Copied';
  const iconSize = size === 'sm' ? 16 : size === 'lg' ? 20 : 20;

  const baseStyles = 'rounded-md transition-opacity focus-visible:outline-2 focus-visible:outline-accent cursor-pointer flex items-center justify-center';
  // Mobile: ensure minimum 44px touch target, desktop: compact
  const paddingStyles = variant === 'minimal'
    ? 'p-2.5 sm:p-0 min-w-11 min-h-11 sm:min-w-0 sm:min-h-0'
    : 'min-w-11 min-h-11 p-2.5 sm:pointer-fine:min-w-0 sm:pointer-fine:min-h-0 sm:pointer-fine:p-1.5';
  const variantStyles = variant === 'ghost'
    ? 'absolute bg-bg-elevated text-text-primary hover:bg-hover-strong sm:pointer-fine:opacity-0 sm:pointer-fine:group-hover:opacity-100 sm:pointer-fine:focus-visible:opacity-100 sm:pointer-fine:data-[feedback=true]:opacity-100'
    : variant === 'minimal'
      ? 'relative hover:text-gray-600 dark:hover:text-gray-300 hover:bg-surface/10 dark:hover:bg-surface/15 sm:hover:bg-transparent sm:dark:hover:bg-transparent'
      : 'relative bg-gray-700 dark:bg-gray-600 hover:bg-gray-600 dark:hover:bg-gray-500';

  return (
    <>
      <button
        type="button"
        onClick={handleCopy}
        className={`${baseStyles} ${paddingStyles} ${variantStyles} ${className}`}
        aria-label="Copy to clipboard"
        title={feedback ? undefined : 'Copy to clipboard'}
        data-feedback={Boolean(feedback)}
      >
        {copied ? (
          <Icon
            name="check"
            size={iconSize}
            className="text-success sm:w-5 sm:h-5"
          />
        ) : (
          <Icon
            name="copy"
            size={iconSize}
            className={`sm:w-5 sm:h-5 ${variant === 'minimal' ? 'text-gray-400 dark:text-gray-500' : variant === 'default' ? 'text-gray-300 dark:text-gray-400' : ''}`}
          />
        )}
        {feedback && (
          <span aria-hidden="true" className={`floating-surface pointer-events-none absolute top-1/2 z-10 -translate-y-1/2 whitespace-nowrap rounded-md px-2 py-1 text-sm font-medium text-text-primary shadow-sm sm:text-xs ${variant === 'ghost' ? 'right-full mr-1' : 'left-full ml-1'}`}>
            {feedback}
          </span>
        )}
      </button>
      <span role="status" className="sr-only">{feedback}</span>
    </>
  );
}

function copyWithoutClipboardApi(text: string) {
  const previousFocus = document.activeElement;
  const field = document.createElement('textarea');
  field.value = text;
  field.readOnly = true;
  field.style.cssText = 'position:fixed;top:0;left:0;opacity:0;font-size:16px';
  document.body.appendChild(field);
  try {
    field.select();
    field.setSelectionRange(0, text.length);
    return document.execCommand('copy');
  } finally {
    field.remove();
    if (previousFocus instanceof HTMLElement) previousFocus.focus({ preventScroll: true });
  }
}
