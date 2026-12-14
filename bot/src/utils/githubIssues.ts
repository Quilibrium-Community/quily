export type CreateIssueParams = {
  title: string;
  correction: string;
  discordUsername: string;
  quilyAnswer: string;
  /** Discord message link to the original bot answer, if available */
  discordMessageLink?: string;
  /** "knowledge" (default) for factual corrections; "behavior" for bot misbehavior reports */
  kind?: 'knowledge' | 'behavior';
} & (
  | { source: 'web'; originalQuestion?: string }
  | { source?: undefined; originalQuestion: string }
);

/**
 * Create a GitHub issue via the REST API.
 * Returns the issue HTML URL on success.
 * Throws on failure (caller should catch and log).
 */
export async function createGitHubIssue(
  params: CreateIssueParams,
  token = process.env.GITHUB_TOKEN,
): Promise<string> {
  const repo = process.env.GITHUB_REPO || 'Quilibrium-Community/quily';

  if (!token) {
    throw new Error('GITHUB_TOKEN not configured');
  }

  const discordLink = params.discordMessageLink
    ? `\n\n[View original message on Discord](${params.discordMessageLink})`
    : '';

  const isBehavior = params.kind === 'behavior';
  const heading = params.source === 'web'
    ? 'Answer Feedback (via Web)'
    : isBehavior ? 'Bot Behavior Report (via Discord)' : 'Correction (via Discord)';
  const userSectionTitle = isBehavior ? 'What the user reported:' : 'What the user corrected:';
  const primaryLabel = isBehavior ? 'bot-behavior' : 'knowledge-update';
  const footer = params.source === 'web'
    ? '*This issue was automatically created by Quily from a web answer report.*'
    : isBehavior
    ? '*This issue was automatically created by Quily from a Discord bot-behavior report.*'
    : '*This issue was automatically created by Quily from a Discord correction.*';

  // Indent web reports as code so submitted text cannot insert issue mentions
  // or render remote images in the public issue.
  const formatText = (text: string) => text.replace(
    /^/gm,
    params.source === 'web' ? '    ' : '> ',
  );
  const questionSection = params.source === 'web' && !params.originalQuestion
    ? ''
    : `\n\n### Original question:\n\n${formatText(params.originalQuestion ?? '')}`;
  const body = `## ${heading}

**Reported by:** ${params.discordUsername}

### What Quily said:

${formatText(params.quilyAnswer)}

### ${userSectionTitle}

${formatText(params.correction)}${questionSection}
${discordLink}
---
${footer}`;

  const response = await fetch(`https://api.github.com/repos/${repo}/issues`, {
    method: 'POST',
    signal: AbortSignal.timeout(10_000),
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: 'application/vnd.github+json',
      'Content-Type': 'application/json',
      'X-GitHub-Api-Version': '2022-11-28',
    },
    body: JSON.stringify({
      title: params.title,
      body,
      labels: [primaryLabel, 'auto-reported'],
    }),
  });

  if (!response.ok) {
    const errorBody = await response.text();
    throw new Error(`GitHub API error ${response.status}: ${errorBody}`);
  }

  const data = (await response.json()) as { html_url: string };
  return data.html_url;
}
