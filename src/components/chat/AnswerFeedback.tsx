'use client';

import * as Dialog from '@radix-ui/react-dialog';
import { useCallback, useId, useRef, useState, type FormEvent } from 'react';
import { Turnstile } from '@/src/components/Turnstile';
import { Icon } from '@/src/components/ui/Icon';
import { Tooltip } from '@/src/components/ui/Tooltip';
import {
  MAX_FEEDBACK_ANSWER_LENGTH,
  MAX_FEEDBACK_NOTE_LENGTH,
  MAX_FEEDBACK_QUESTION_LENGTH,
  MIN_FEEDBACK_NOTE_WORDS,
  countFeedbackNoteWords,
} from '@/src/lib/answerFeedback';

export function AnswerFeedback({ answer, question }: { answer: string; question?: string }) {
  const isDevelopment = process.env.NODE_ENV === 'development';
  const notesId = useId();
  const [open, setOpen] = useState(false);
  const [notes, setNotes] = useState('');
  const [includeQuestion, setIncludeQuestion] = useState(true);
  const reportQuestion = question?.trim().slice(0, MAX_FEEDBACK_QUESTION_LENGTH).trimEnd() || undefined;
  const hasEnoughWords = countFeedbackNoteWords(notes) >= MIN_FEEDBACK_NOTE_WORDS;
  const [issueUrl, setIssueUrl] = useState('');
  const [previewSent, setPreviewSent] = useState(false);
  const submitted = Boolean(issueUrl) || previewSent;
  const [error, setError] = useState('');
  const [verificationError, setVerificationError] = useState(false);
  const [sending, setSending] = useState(false);
  const requestPending = useRef(false);
  const [verificationToken, setVerificationToken] = useState<string | null>(isDevelopment ? '' : null);
  const [resetSignal, setResetSignal] = useState(0);
  const onVerificationExpired = useCallback(() => setVerificationToken(null), []);
  const onVerificationError = useCallback(() => {
    setVerificationToken(null);
    setVerificationError(true);
  }, []);
  const onVerified = useCallback((token: string) => {
    setVerificationToken(token);
    setVerificationError(false);
  }, []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmedNotes = notes.trim();
    if (!hasEnoughWords || verificationToken === null || requestPending.current || submitted) return;

    requestPending.current = true;
    setSending(true);
    setError('');
    try {
      const response = await fetch('/api/answer-feedback', {
        method: 'POST',
        signal: AbortSignal.timeout(25_000),
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          notes: trimmedNotes,
          answer: answer.slice(0, MAX_FEEDBACK_ANSWER_LENGTH),
          question: includeQuestion ? reportQuestion : undefined,
          verificationToken,
        }),
      });
      const result = await response.json();
      if (!response.ok) {
        setError(result.message || result.error || 'Could not send feedback. Please try again.');
        return;
      }
      if (result.preview) {
        setPreviewSent(true);
      } else {
        setIssueUrl(result.url);
      }
      setNotes('');
    } catch {
      setError('Could not confirm submission. Check GitHub before sending again.');
    } finally {
      requestPending.current = false;
      setSending(false);
      if (verificationToken) {
        setVerificationToken(null);
        setResetSignal((signal) => signal + 1);
      }
    }
  }

  const triggerLabel = issueUrl ? 'View answer report' : 'Report this answer';

  return (
    <Dialog.Root open={open} onOpenChange={(nextOpen) => {
      if (requestPending.current) return;
      setOpen(nextOpen);
      if (nextOpen) setIncludeQuestion(true);
      setVerificationToken(isDevelopment ? '' : null);
      setPreviewSent(false);
      setError('');
      setVerificationError(false);
      setResetSignal(0);
    }}>
      <Tooltip content={triggerLabel}>
        <Dialog.Trigger asChild>
          <button
            type="button"
            aria-label={triggerLabel}
            className="flex size-11 cursor-pointer items-center justify-center rounded hover:bg-hover focus-visible:ring-2 focus-visible:ring-accent pointer-fine:sm:size-8"
          >
            <Icon name={issueUrl ? 'check' : 'thumbs-down'} size={20} className={issueUrl ? 'text-green-400' : 'text-gray-400 dark:text-gray-500'} />
          </button>
        </Dialog.Trigger>
      </Tooltip>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/60" />
        <Dialog.Content className="fixed inset-x-0 top-[calc(var(--app-top,0px)+var(--app-height,100dvh))] z-50 max-h-[calc(var(--app-height,100dvh)-1rem)] -translate-y-full overflow-y-auto rounded-t-xl floating-surface p-4 pb-[max(1rem,env(safe-area-inset-bottom))] text-text-primary shadow-xl sm:inset-x-auto sm:left-1/2 sm:top-[calc(var(--app-top,0px)+var(--app-height,100dvh)/2)] sm:w-full sm:max-w-md sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-xl sm:p-6 dark:max-sm:bg-bg-elevated">
          <Dialog.Title className="text-lg font-semibold text-text-primary">
            {previewSent ? 'Test submission complete' : issueUrl ? 'Feedback sent' : 'Report this answer'}
          </Dialog.Title>
          <Dialog.Description className="mt-2 text-base text-text-secondary sm:text-sm">
            {previewSent
              ? 'The local form accepted your report. No GitHub issue was created.'
              : issueUrl
                ? 'Your feedback is available on GitHub.'
                : isDevelopment
                  ? 'Try the feedback form locally without creating a GitHub issue.'
                  : 'Quily’s answer and your notes will be posted in a public GitHub issue.'}
          </Dialog.Description>
          {submitted ? (
            <div className="mt-4 flex flex-wrap items-center justify-end gap-2">
              <Dialog.Close asChild>
                <button type="button" className="min-h-11 rounded-lg border border-border px-4 text-base sm:text-sm">Close</button>
              </Dialog.Close>
              {issueUrl && <a href={issueUrl} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center px-2 text-base underline sm:text-sm">
                View GitHub issue
              </a>}
            </div>
          ) : (
            <form onSubmit={submit} className="mt-4 space-y-3">
              <label htmlFor={notesId} className="block text-base font-medium text-text-primary sm:text-sm">
                What was wrong? (at least {MIN_FEEDBACK_NOTE_WORDS} words)
              </label>
              <textarea
                id={notesId}
                required
                rows={4}
                maxLength={MAX_FEEDBACK_NOTE_LENGTH}
                value={notes}
                onChange={(event) => setNotes(event.target.value)}
                disabled={sending}
                className="w-full scroll-mb-16 rounded-lg border border-border bg-bg-base p-3 text-base text-text-primary focus-visible:ring-2 focus-visible:ring-accent"
                onFocus={(event) => {
                  const field = event.currentTarget;
                  if (window.matchMedia('(pointer: coarse)').matches) {
                    setTimeout(() => {
                      if (field === document.activeElement) field.scrollIntoView({ block: 'end' });
                    }, 300);
                  }
                }}
              />
              {reportQuestion && (
                <label className="flex min-h-11 cursor-pointer items-center gap-2 text-base text-text-primary sm:text-sm">
                  <input
                    type="checkbox"
                    checked={includeQuestion}
                    disabled={sending}
                    onChange={(event) => setIncludeQuestion(event.target.checked)}
                    className="size-4 shrink-0 accent-accent focus-visible:ring-2 focus-visible:ring-accent"
                  />
                  Include my question in the public report
                </label>
              )}
              {!isDevelopment && <Turnstile inline verified={verificationToken !== null} onVerify={onVerified} onExpire={onVerificationExpired} onError={onVerificationError} resetSignal={resetSignal} />}
              {verificationToken === null && !verificationError && (
                <p role="status" className="text-base text-text-muted sm:text-sm">Waiting for verification…</p>
              )}
              {verificationError && <p role="alert" className="text-base text-text-primary sm:text-sm">Verification could not load. Reopen this form to try again.</p>}
              {error && <p role="alert" className="text-base text-text-primary sm:text-sm">{error}</p>}
              <div className="flex flex-wrap justify-end gap-2">
                <Dialog.Close asChild>
                  <button type="button" disabled={sending} className="min-h-11 rounded-lg border border-border px-4 text-base disabled:opacity-50 sm:text-sm">Cancel</button>
                </Dialog.Close>
                <button
                  type="submit"
                  disabled={!hasEnoughWords || verificationToken === null || sending}
                  className="min-h-11 rounded-lg bg-accent px-4 text-base font-medium text-white disabled:opacity-50 sm:text-sm"
                >
                  {sending ? 'Sending…' : isDevelopment ? 'Send test feedback' : 'Send feedback'}
                </button>
              </div>
            </form>
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
