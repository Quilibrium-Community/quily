import assert from 'node:assert/strict';
import { test } from 'node:test';
import { POST } from './route';

test('answer feedback requires notes and fresh verification before creating an issue', async (t) => {
  process.env.GITHUB_FEEDBACK_TOKEN = 'fixture-token';
  process.env.GITHUB_REPO = 'fixture/quily';
  process.env.TURNSTILE_SECRET_KEY = 'fixture-secret';
  const issueUrl = 'https://github.com/fixture/quily/issues/1';
  let issueRequests = 0;
  const verifiedTokens = new Set<string>();

  t.mock.method(globalThis, 'fetch', async (url: string, init: RequestInit) => {
    if (new URL(url).hostname === 'challenges.cloudflare.com') {
      const token = (init.body as URLSearchParams).get('response') ?? '';
      const success = token.startsWith('fresh-') && !verifiedTokens.has(token);
      if (success) verifiedTokens.add(token);
      return Response.json({ success });
    }

    assert.equal(url, 'https://api.github.com/repos/fixture/quily/issues');
    assert.equal(new Headers(init.headers).get('Authorization'), 'Bearer fixture-token');
    const issue = JSON.parse(init.body as string);
    assert.match(issue.body, /Answer Feedback \(via Web\)/);
    assert.match(issue.body, /^    @fixture The limit is different\.$/m);
    if (issueRequests !== 1) {
      assert.doesNotMatch(issue.body, /Original question|What is the limit\?/);
    } else {
      assert.match(issue.body, /### Original question:\n\n    What is the limit\?\n    @fixture/);
    }
    assert.match(issue.body, /^    The limit is 10\.$/m);
    assert.deepEqual(issue.labels, ['bot-behavior', 'auto-reported']);
    issueRequests++;
    return issueRequests <= 2
      ? Response.json({ html_url: issueUrl }, { status: 201 })
      : Response.json({}, { status: 500 });
  });

  function report(notes: string, verificationToken: string, question?: string) {
    return POST(new Request('http://localhost/api/answer-feedback', {
      method: 'POST',
      body: JSON.stringify({
        notes,
        question,
        answer: 'The limit is 10.',
        verificationToken,
      }),
    }));
  }

  const notes = '  @fixture The limit is different.  ';
  assert.equal((await report('   ', 'fresh-1')).status, 400);
  assert.equal((await report('The limit is different. !!!', 'fresh-1')).status, 400);
  assert.equal((await report(notes, '')).status, 403);
  assert.equal((await report(notes, 'rejected')).status, 403);
  assert.equal((await report(notes, 'fresh-1', '   ')).status, 400);
  assert.equal(issueRequests, 0);

  const result = await report(notes, 'fresh-1');
  assert.equal(result.status, 200);
  assert.deepEqual(await result.json(), { url: issueUrl });
  assert.equal((await report(notes, 'fresh-1')).status, 403);
  assert.equal(issueRequests, 1);

  assert.equal((await report(notes, 'fresh-2', 'What is the limit?\n@fixture')).status, 200);
  assert.equal((await report(notes, 'fresh-3')).status, 502);
  delete process.env.GITHUB_FEEDBACK_TOKEN;
  assert.equal((await report(notes, 'fresh-4')).status, 503);
  assert.equal(issueRequests, 3);
});
