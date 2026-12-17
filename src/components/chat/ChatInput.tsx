'use client';

import { useState, useRef, useEffect, FormEvent, KeyboardEvent, type ChangeEvent } from 'react';
import { Icon } from '@/src/components/ui/Icon';
import { Tooltip } from '@/src/components/ui/Tooltip';
import type { ChatImage } from '@/src/lib/chat/imageAttachment';
import { IMAGE_ACCEPT, prepareChatImage } from '@/src/lib/chat/prepareImage';
import { chatDrafts } from '@/src/lib/chat/viewMemory';

/** Maximum characters allowed in a single message (~1,000 tokens) */
const MAX_LENGTH = 4000;

export interface ChatInputProps {
  onSubmit: (text: string, image?: ChatImage) => boolean;
  draftId: string | null;
  onStop: () => void;
  isStreaming: boolean;
  disabled: boolean;
  disabledMessage?: string;
  supportsImages: boolean;
  activeImage?: ChatImage;
  onClearActiveImage: () => void;
  onRetryImage?: () => void;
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
  draftId,
  onStop,
  isStreaming,
  disabled,
  disabledMessage,
  supportsImages,
  activeImage,
  onClearActiveImage,
  onRetryImage,
}: ChatInputProps) {
  const [input, setInput] = useState(() => chatDrafts.get(draftId)?.text ?? '');
  const [image, setImage] = useState(() => chatDrafts.get(draftId)?.image);
  const [imageError, setImageError] = useState('');
  const [preparingImage, setPreparingImage] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const imagePreparation = useRef<AbortController | null>(null);
  const focusTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  // On touch screens Enter inserts a newline (sending goes through the button,
  // like messaging apps); on desktop Enter sends.
  const [isCoarsePointer, setIsCoarsePointer] = useState(false);
  const [isCompact, setIsCompact] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const questionPlaceholder = isCompact ? 'Ask Quily…' : 'Ask a question about Quilibrium...';
  const placeholderText = disabled
    ? disabledMessage || 'Enter your API key to start chatting...'
    : isStreaming
      ? 'Waiting for response...'
      : questionPlaceholder;

  useEffect(() => () => {
    imagePreparation.current?.abort();
    if (focusTimer.current) clearTimeout(focusTimer.current);
  }, []);

  useEffect(() => {
    const pointer = window.matchMedia('(pointer: coarse)');
    const desktop = window.matchMedia('(min-width: 64rem)');
    const syncPointer = () => setIsCoarsePointer(pointer.matches);
    const syncViewport = () => setIsCompact(!desktop.matches);
    syncPointer();
    syncViewport();
    pointer.addEventListener('change', syncPointer);
    desktop.addEventListener('change', syncViewport);
    return () => {
      pointer.removeEventListener('change', syncPointer);
      desktop.removeEventListener('change', syncViewport);
    };
  }, []);

  // Both draft text and placeholders can wrap as the available width changes.
  useEffect(() => {
    const textarea = textareaRef.current;
    if (!textarea) return;
    const resize = () => {
      textarea.style.height = 'auto';
      textarea.style.height = `${textarea.scrollHeight}px`;
      textarea.style.overflowY = textarea.scrollHeight > textarea.clientHeight ? 'auto' : 'hidden';
    };
    resize();
    window.addEventListener('resize', resize);
    window.visualViewport?.addEventListener('resize', resize);
    return () => {
      window.removeEventListener('resize', resize);
      window.visualViewport?.removeEventListener('resize', resize);
    };
  }, [input, placeholderText, supportsImages]);

  // Scroll input into view when focused on mobile (keyboard may hide it)
  const handleFocus = () => {
    if (!isCoarsePointer) return;
    if (focusTimer.current) clearTimeout(focusTimer.current);
    focusTimer.current = setTimeout(() => {
      const field = textareaRef.current;
      if (field && field === document.activeElement) {
        field.scrollIntoView({ block: 'end' });
      }
    }, 300);
  };

  const handleSubmit = (e: FormEvent | KeyboardEvent<HTMLTextAreaElement>) => {
    e.preventDefault();
    if (canSend && !isStreaming && onSubmit(input.trim(), image)) {
      chatDrafts.delete(draftId);
      setInput('');
      setImage(undefined);
      setImageError('');
    }
  };

  const handleImageChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    imagePreparation.current?.abort();
    const preparation = new AbortController();
    imagePreparation.current = preparation;
    setPreparingImage(true);
    setImageError('');
    try {
      const nextImage = await prepareChatImage(file);
      if (preparation.signal.aborted) return;
      setImage(nextImage);
      chatDrafts.set(draftId, { text: chatDrafts.get(draftId)?.text ?? '', image: nextImage });
    } catch (error) {
      if (!preparation.signal.aborted) setImageError(error instanceof Error ? error.message : 'This image could not be prepared.');
    } finally {
      if (!preparation.signal.aborted) setPreparingImage(false);
    }
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    // Submit on Enter (without Shift) OR Ctrl/Cmd+Enter.
    // On touch devices plain Enter inserts a newline instead.
    const isModifierEnter = (e.ctrlKey || e.metaKey) && e.key === 'Enter';
    const isPlainEnter = e.key === 'Enter' && !e.shiftKey && !isCoarsePointer;

    if (!e.nativeEvent.isComposing && (isModifierEnter || isPlainEnter)) {
      e.preventDefault();
      handleSubmit(e);
    }
  };

  const hasText = input.trim().length > 0;
  const charCount = input.length;
  const isOverLimit = charCount > MAX_LENGTH;
  const canSend = hasText && !disabled && !isOverLimit && !preparingImage && (!image || supportsImages);
  const showCounter = charCount >= MAX_LENGTH * 0.8;
  const isWarning = charCount >= MAX_LENGTH * 0.9;

  const buttonSize = 'size-11';
  const buttonWrapPad = 'p-1.5';
  const showPicker = supportsImages;

  const inputField = (
    <div className="composer-surface relative flex items-end rounded-3xl border border-border-strong bg-input-bg shadow-input transition-colors motion-reduce:transition-none">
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
        onChange={(e) => {
          const text = e.target.value;
          setInput(text);
          if (text || image) chatDrafts.set(draftId, { text, image });
          else chatDrafts.delete(draftId);
        }}
        onKeyDown={handleKeyDown}
        onFocus={handleFocus}
        placeholder={placeholderText}
        maxLength={MAX_LENGTH}
        disabled={disabled || isStreaming}
        rows={1}
        aria-label="Message"
        className={`min-w-0 flex-1 resize-none bg-transparent pr-2 text-base text-text-base
                   placeholder-text-subtle
                   caret-input-focus focus:outline-none
                   disabled:cursor-not-allowed
                   min-h-14 max-h-[min(12rem,calc(var(--app-height,100dvh)*0.3))] overflow-hidden py-4 input-scrollbar
                   scroll-mb-16 ${showPicker ? 'pl-0' : 'pl-4'}`}
      />

      <div className={`shrink-0 ${buttonWrapPad} self-end`}>
        {isStreaming ? (
          <button
            type="button"
            onClick={onStop}
            className="px-3 py-1.5 min-h-11 rounded-full
                       bg-btn-danger hover:bg-btn-danger-hover cursor-pointer
                       text-white text-base sm:text-sm font-medium transition-colors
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
            className={`${buttonSize} rounded-full transition-colors
                       focus:outline-none focus:ring-2 focus:ring-input-focus focus:ring-offset-2 focus:ring-offset-bg-muted
                       flex items-center justify-center
                       ${canSend
                         ? 'bg-gradient-to-br from-gradient-from to-gradient-to text-white shadow-md shadow-accent/30 hover:brightness-110 active:scale-95 cursor-pointer'
                         : 'bg-btn-secondary text-text-subtle cursor-not-allowed'
                       }`}
            aria-label="Send message"
          >
            <svg
              className="size-5"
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
      if (input) chatDrafts.set(draftId, { text: input });
      else chatDrafts.delete(draftId);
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

  return (
    <div className="chat-composer shrink-0 bg-bg-base px-3 pt-2 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:px-6 sm:pt-3 lg:pb-5">
      <form onSubmit={handleSubmit} className="max-w-3xl mx-auto">
        {attachment}
        {inputField}
        {charCounter}
      </form>
    </div>
  );
}
