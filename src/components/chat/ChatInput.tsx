'use client';

import { useState, useRef, useEffect, FormEvent, KeyboardEvent, type ChangeEvent } from 'react';
import { Icon } from '@/src/components/ui/Icon';
import { Tooltip } from '@/src/components/ui/Tooltip';
import type { ChatImage } from '@/src/lib/chat/imageAttachment';
import { IMAGE_ACCEPT, prepareChatImage } from '@/src/lib/chat/prepareImage';

/** Maximum characters allowed in a single message (~1,000 tokens) */
const MAX_LENGTH = 4000;

export interface ChatInputProps {
  onSubmit: (text: string, image?: ChatImage) => void;
  onStop: () => void;
  isStreaming: boolean;
  disabled: boolean;
  disabledMessage?: string;
  supportsImages: boolean;
  activeImage?: ChatImage;
  onClearActiveImage: () => void;
  onRetryImage?: () => void;
  /** When true, renders without outer padding/background for embedding in empty state */
  embedded?: boolean;
}

/**
 * Chat input form with submit and stop functionality.
 *
 * - Submit button when not streaming
 * - Stop button (red) when streaming
 * - Input disabled during streaming
 * - Fixed at bottom of chat area
 */
export function ChatInput({
  onSubmit,
  onStop,
  isStreaming,
  disabled,
  disabledMessage,
  supportsImages,
  activeImage,
  onClearActiveImage,
  onRetryImage,
  embedded = false,
}: ChatInputProps) {
  const [input, setInput] = useState('');
  const [image, setImage] = useState<ChatImage>();
  const [imageError, setImageError] = useState('');
  const [preparingImage, setPreparingImage] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  // On touch screens Enter inserts a newline (sending goes through the button,
  // like messaging apps); on desktop Enter sends.
  const [isCoarsePointer, setIsCoarsePointer] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    const mq = window.matchMedia('(pointer: coarse)');
    setIsCoarsePointer(mq.matches);
    const onChange = (e: MediaQueryListEvent) => setIsCoarsePointer(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  // Auto-resize textarea based on content
  useEffect(() => {
    const textarea = textareaRef.current;
    if (textarea) {
      // Reset height to auto to get the correct scrollHeight
      textarea.style.height = 'auto';
      // Set height to scrollHeight (content height)
      const newHeight = textarea.scrollHeight;
      textarea.style.height = `${newHeight}px`;
      // max-h-48 grows with the device's text size, so compare computed pixels.
      textarea.style.overflowY = newHeight > parseFloat(getComputedStyle(textarea).maxHeight) ? 'auto' : 'hidden';
    }
  }, [input]);

  // Scroll input into view when focused on mobile (keyboard may hide it)
  const handleFocus = () => {
    // Small delay to let the mobile keyboard finish animating
    setTimeout(() => {
      // Scroll with extra margin to give breathing room above keyboard
      // The scroll-margin-bottom on the textarea provides the spacing
      textareaRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
    }, 300);
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (canSend && !isStreaming) {
      onSubmit(input.trim(), image);
      setInput('');
      setImage(undefined);
      setImageError('');
    }
  };

  const handleImageChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    setPreparingImage(true);
    setImageError('');
    try {
      setImage(await prepareChatImage(file));
    } catch (error) {
      setImageError(error instanceof Error ? error.message : 'This image could not be prepared.');
    } finally {
      setPreparingImage(false);
    }
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    // Submit on Enter (without Shift) OR Ctrl/Cmd+Enter.
    // On touch devices plain Enter inserts a newline instead.
    const isModifierEnter = (e.ctrlKey || e.metaKey) && e.key === 'Enter';
    const isPlainEnter = e.key === 'Enter' && !e.shiftKey && !isCoarsePointer;

    if (!e.nativeEvent.isComposing && (isModifierEnter || isPlainEnter)) {
      e.preventDefault();
      handleSubmit(e as unknown as FormEvent);
    }
  };

  const placeholderText = disabled
    ? disabledMessage || 'Enter your API key to start chatting...'
    : isStreaming
      ? 'Waiting for response...'
      : 'Ask a question about Quilibrium...';

  const hasText = input.trim().length > 0;
  const charCount = input.length;
  const isOverLimit = charCount > MAX_LENGTH;
  const canSend = hasText && !disabled && !isOverLimit && !preparingImage && (!image || supportsImages);
  const showCounter = charCount >= MAX_LENGTH * 0.8;
  const isWarning = charCount >= MAX_LENGTH * 0.9;

  // Sizes - larger when embedded in welcome screen, original size in normal chat.
  // On mobile the send button is always >= 44px (touch target), shrinking to the
  // original size from sm: upward so desktop is unchanged.
  const buttonSize = embedded ? 'h-11 w-11 sm:h-10 sm:w-10' : 'h-11 w-11 sm:h-8 sm:w-8';
  const buttonWrapPad = embedded ? 'p-1.5 sm:p-2' : 'p-1 sm:p-2';
  const iconSize = embedded ? 'w-5 h-5' : 'w-5 h-5 sm:w-4 sm:h-4';
  const textareaSize = embedded ? 'py-4 min-h-14' : 'py-3.5 sm:py-3 min-h-13 sm:min-h-12';
  const showPicker = supportsImages;

  const inputField = (
    <div className={`relative flex items-end rounded-xl border bg-input-bg shadow-input transition-all
                    ${disabled
                      ? 'border-border-strong'
                      : 'border-border-strong focus-within:bg-input-bg-focus focus-within:border-border-focus focus-within:shadow-input-focus'}`}>
      {showPicker && (
        <div className={`shrink-0 ${buttonWrapPad} pr-2`}>
          <input ref={fileInputRef} type="file" accept={IMAGE_ACCEPT} hidden onChange={handleImageChange} />
          <Tooltip content={image ? 'Replace attached image' : 'Attach an image'}>
            <button
              type="button"
              aria-label={image ? 'Replace attached image' : 'Attach an image'}
              onClick={() => fileInputRef.current?.click()}
              disabled={disabled || isStreaming || preparingImage}
              className={`${buttonSize} flex items-center justify-center rounded-lg text-text-muted
                         enabled:cursor-pointer enabled:hover:text-text-base focus-visible:ring-2 focus-visible:ring-input-focus
                         disabled:cursor-not-allowed disabled:text-text-subtle`}
            >
              <svg aria-hidden="true" className="size-5" viewBox="0 0 24 24" fill="none" stroke="currentColor"
                strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M21.4 11.6l-9.2 9.2a5.5 5.5 0 0 1-7.8-7.8l9.3-9.2a3.7 3.7 0 0 1 5.2 5.2l-9 9a1.8 1.8 0 0 1-2.6-2.6l8.4-8.4" />
              </svg>
            </button>
          </Tooltip>
        </div>
      )}
      <textarea
        ref={textareaRef}
        value={input}
        onChange={(e) => setInput(e.target.value)}
        onKeyDown={handleKeyDown}
        onFocus={handleFocus}
        placeholder={placeholderText}
        maxLength={MAX_LENGTH}
        disabled={disabled || isStreaming}
        rows={1}
        aria-label="Message"
        className={`min-w-0 flex-1 resize-none bg-transparent pr-2 text-base text-text-base
                   placeholder-text-subtle
                   focus:outline-none
                   disabled:cursor-not-allowed
                   max-h-48 overflow-hidden input-scrollbar
                   scroll-mb-16 ${showPicker ? 'pl-0' : 'pl-3 sm:pl-4'} ${textareaSize}`}
      />

      <div className={`shrink-0 ${buttonWrapPad} self-end`}>
        {isStreaming ? (
          <button
            type="button"
            onClick={onStop}
            className="px-4 sm:px-3 py-1.5 min-h-11 sm:min-h-0 sm:h-8 rounded-lg
                       bg-btn-danger hover:bg-btn-danger-hover cursor-pointer
                       text-white text-sm font-medium transition-colors
                       focus:outline-none focus:ring-2 focus:ring-error focus:ring-offset-2 focus:ring-offset-gray-50 dark:focus:ring-offset-gray-900
                       flex items-center justify-center gap-1.5"
            aria-label="Stop generation"
          >
            <svg
              className="w-3.5 h-3.5"
              fill="currentColor"
              viewBox="0 0 24 24"
            >
              <rect x="6" y="6" width="12" height="12" rx="2" />
            </svg>
            <span>Stop</span>
          </button>
        ) : (
          <button
            type="submit"
            disabled={!canSend}
            className={`${buttonSize} rounded-lg transition-all
                       focus:outline-none focus:ring-2 focus:ring-input-focus focus:ring-offset-2 focus:ring-offset-bg-muted
                       flex items-center justify-center
                       ${canSend
                         ? 'bg-gradient-to-br from-gradient-from to-gradient-to hover:from-gradient-from-hover hover:to-gradient-to-hover text-white cursor-pointer'
                         : 'bg-btn-secondary text-text-subtle cursor-not-allowed'
                       }`}
            aria-label="Send message"
          >
            <svg
              className={iconSize}
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M5 10l7-7m0 0l7 7m-7-7v18"
              />
            </svg>
          </button>
        )}
      </div>
    </div>
  );

  const previewImage = image ?? (isStreaming ? undefined : activeImage);

  const handleRemoveImage = () => {
    if (image) {
      setImage(undefined);
      setImageError('');
    } else {
      onClearActiveImage();
    }
  };

  const attachment = (
    <>
      {previewImage && (
        <div className="relative mb-2 w-fit">
          <img
            src={previewImage.url}
            alt={image ? 'Selected image' : 'Image attached to follow-up questions'}
            className="h-14 w-14 shrink-0 rounded object-contain"
          />
          <button
            type="button"
            aria-label={image ? 'Remove attached image' : 'Remove image from follow-up questions'}
            disabled={preparingImage}
            onClick={handleRemoveImage}
            className="group absolute -right-4 -top-4 grid size-11 place-items-center rounded-full
                       enabled:cursor-pointer focus-visible:outline-none disabled:cursor-not-allowed"
          >
            <span className="grid size-6 place-items-center rounded-full border border-border-strong
                             bg-bg-elevated text-text-base shadow-sm group-enabled:group-hover:bg-btn-secondary
                             group-focus-visible:ring-2 group-focus-visible:ring-input-focus">
              <Icon name="x" size={14} />
            </span>
          </button>
        </div>
      )}
      {onRetryImage && !image && !isStreaming && (
        <button
          type="button"
          onClick={onRetryImage}
          disabled={disabled || preparingImage}
          className="mb-2 min-h-11 cursor-pointer rounded-lg border border-border-strong px-3 text-base focus-visible:ring-2 focus-visible:ring-input-focus disabled:cursor-not-allowed sm:text-sm"
        >
          Retry with image
        </button>
      )}
      {preparingImage && <p role="status" className="mb-2 text-sm sm:text-xs">Preparing image…</p>}
      {(imageError || (image && !supportsImages)) && (
        <p role="alert" className="mb-2 text-base text-error sm:text-sm">
          {imageError || 'Remove the image or select DeepSeek V4.1 Flash 1214 on OpenRouter.'}
        </p>
      )}
    </>
  );

  const charCounter = showCounter ? (
    <div className={`text-right text-xs mt-1 mr-1 tabular-nums ${isWarning ? 'text-error' : 'text-text-subtle'}`}>
      {charCount.toLocaleString()} / {MAX_LENGTH.toLocaleString()}
    </div>
  ) : null;

  // When embedded in empty state, render just the input (no disclaimers)
  if (embedded) {
    return (
      <form onSubmit={handleSubmit} className="w-full max-w-xl">
        {attachment}
        {inputField}
        {charCounter}
      </form>
    );
  }

  return (
    <div className="shrink-0 bg-bg-base px-2 pt-2 pb-[max(1rem,env(safe-area-inset-bottom))] sm:px-4 sm:pt-4 sm:pb-10">
      <form onSubmit={handleSubmit} className="max-w-3xl mx-auto">
        {attachment}
        {inputField}
        {charCounter}
      </form>
    </div>
  );
}
