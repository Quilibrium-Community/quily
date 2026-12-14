import { z } from 'zod';
import { createGitHubIssue } from '@/bot/src/utils/githubIssues';
import {
  MAX_FEEDBACK_ANSWER_LENGTH,
  MAX_FEEDBACK_NOTE_LENGTH,
  MAX_FEEDBACK_QUESTION_LENGTH,
  MIN_FEEDBACK_NOTE_WORDS,
  countFeedbackNoteWords,
} from '@/src/lib/answerFeedback';
import { verifyTurnstileToken } from '@/src/lib/turnstile';

const feedbackSchema = z.object({
  notes: z.string().max(MAX_FEEDBACK_NOTE_LENGTH).trim().min(1),
  answer: z.string().max(MAX_FEEDBACK_ANSWER_LENGTH).trim().min(1),
  question: z.string().max(MAX_FEEDBACK_QUESTION_LENGTH).trim().min(1).optional(),
  verificationToken: z.string().max(2_048),
});

export async function POST(request: Request) {
  const feedback = feedbackSchema.safeParse(await request.json().catch(() => null));
  if (!feedback.success) {
    return Response.json({ error: 'Enter a note about what was wrong with the answer.' }, { status: 400 });
  }
  if (countFeedbackNoteWords(feedback.data.notes) < MIN_FEEDBACK_NOTE_WORDS) {
    return Response.json({ error: `Enter at least ${MIN_FEEDBACK_NOTE_WORDS} words about what was wrong.` }, { status: 400 });
  }

  if (process.env.NODE_ENV === 'development') {
    return Response.json({ preview: true });
  }

  const token = process.env.GITHUB_FEEDBACK_TOKEN;
  const verificationRequired = process.env.NODE_ENV === 'production' || Boolean(process.env.TURNSTILE_SECRET_KEY);
  if (!token || (verificationRequired && !process.env.TURNSTILE_SECRET_KEY)) {
    return Response.json({ error: 'Answer reporting is currently unavailable.' }, { status: 503 });
  }

  const { notes, answer, question, verificationToken } = feedback.data;
  if (verificationRequired && !(await verifyTurnstileToken(verificationToken)).success) {
    return Response.json({ error: 'Verification failed. Please try again.' }, { status: 403 });
  }

  try {
    const url = await createGitHubIssue({
      title: 'Quily web answer feedback',
      correction: notes,
      discordUsername: 'Web user',
      quilyAnswer: answer,
      originalQuestion: question,
      kind: 'behavior',
      source: 'web',
    }, token);
    return Response.json({ url });
  } catch {
    console.error('[answer-feedback] GitHub issue creation failed');
    return Response.json({ error: 'Could not create the GitHub issue. Please try again.' }, { status: 502 });
  }
}
