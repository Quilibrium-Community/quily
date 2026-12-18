'use client';

import { useChatFontSize, type ChatFontSize } from '@/src/hooks/useChatFontSize';
import { Icon } from '@/src/components/ui/Icon';

const OPTIONS: { value: ChatFontSize; label: string; iconSize: number }[] = [
  { value: 'small', label: 'Smaller', iconSize: 14 },
  { value: 'medium', label: 'Follow device', iconSize: 18 },
  { value: 'large', label: 'Larger', iconSize: 22 },
];

export function ChatFontSizeSettings() {
  const { size, setSize, scale } = useChatFontSize();
  return (
    <fieldset className="min-w-0">
      <legend className="px-1 text-base font-semibold text-text-primary lg:px-0">Message text size</legend>
      <p className="mt-2 mb-3 px-1 text-sm text-text-secondary lg:px-0">
        Text follows your device settings. Adjust it here for your conversations.
      </p>
      <div className="grid gap-2 lg:grid-cols-3">
        {OPTIONS.map((option) => (
          <button
            key={option.value}
            type="button"
            aria-pressed={size === option.value}
            onClick={() => setSize(option.value)}
            className={`flex min-h-11 min-w-11 items-center gap-3 rounded-full border px-4 py-2 text-left text-base font-medium
              focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent lg:justify-center lg:rounded-lg lg:px-3 lg:py-3 lg:text-center lg:text-sm
              ${size === option.value ? 'border-accent bg-accent/10 text-text-primary' : 'border-border bg-bg-elevated text-text-secondary hover:bg-hover-strong lg:bg-transparent'}`}
          >
            <span aria-hidden="true" className="grid w-6 shrink-0 place-items-center">
              <Icon name="type" size={option.iconSize} />
            </span>
            <span>{option.label}</span>
            {size === option.value && <Icon name="check" size={18} className="ml-auto shrink-0 text-accent lg:hidden" />}
          </button>
        ))}
      </div>
      <div className="mt-4 rounded-xl bg-bg-muted p-4 lg:rounded-lg lg:border lg:border-border lg:bg-transparent">
        <p className="mb-3 ml-auto w-fit max-w-full rounded-2xl rounded-br-md bg-bg-inset px-3 py-2 leading-relaxed text-text-primary"
          style={{ fontSize: `calc(0.9375rem * ${scale})` }}>
          Where should I start?
        </p>
        <p className="leading-relaxed text-text-primary" style={{ fontSize: `calc(1.0625rem * ${scale})` }}>
          Start with the Quilibrium documentation. It covers the protocol, its tools, and how to run a node.
        </p>
      </div>
    </fieldset>
  );
}
