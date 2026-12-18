import assert from 'node:assert/strict';
import { createHash, randomUUID } from 'node:crypto';
import { DefaultChatTransport, readUIMessageStream, type UIMessage } from 'ai';
import { parseStreamResponse } from '../stream-parser';
import type { EvidenceFixture } from './fixtures';
import { DRAFT_REVIEW_MARKER } from '../../../src/lib/rag/followUpParser';
import { ANSWER_ONLY_INSTRUCTION, ANSWER_WITH_DRAFT_REVIEW_INSTRUCTIONS } from '../../../src/lib/rag/visibleText';

const fixtureOrigin = 'https://quily-regression.invalid';
const chatEndpoint = 'https://openrouter.ai/api/v1/chat/completions';
const chutesModel = 'fixture-chat';
const chutesChatEndpoint = `https://${chutesModel}.chutes.ai/v1/chat/completions`;

interface Generation {
  requestedModel: string;
  servedModel: string;
  promptSha256: string;
  hasDraftReviewInstructions: boolean;
  routing: unknown;
  cost?: number;
}

type FixtureMode = (
  { answer: string; statusFetch?: (url: URL) => Response | undefined; deterministic?: boolean; discordImageUrl?: string; streamChunkSize?: number; webProvider?: 'openrouter' | 'chutes' }
  | { apiKey: string }
) & { previousQuestion?: string; withoutDraftReviewInstruction?: boolean; readWebMessage?: boolean };

function configureEnvironment(apiKey: string, model: string) {
  Object.assign(process.env, {
    NEXT_PUBLIC_SUPABASE_URL: fixtureOrigin,
    SUPABASE_SERVICE_ROLE_KEY: 'fixture-key',
    NEXT_PUBLIC_FREE_MODE: 'true',
    OPENROUTER_API_KEY: apiKey,
    BOT_LLM_PROVIDER: 'openrouter',
    BOT_MODEL: model,
    BOT_FALLBACK_MODELS: model,
    MAX_MESSAGE_LENGTH: '2000',
    DISCORD_DAILY_LIMIT: '500',
  });
  delete process.env.GITHUB_TOKEN;
  delete process.env.COHERE_API_KEY;
  delete process.env.DISCORD_QUILY_CHANNEL_ID;
}

// These are the production entry points. Import after configuring Supabase's
// singleton so all retrieval traffic can be kept on the fixture transport.
async function runWeb(fixture: EvidenceFixture, model: string, previousQuestion?: string, useChutes = false, readMessage = false) {
  const { POST } = await import('../../../app/api/chat/route');
  const messages = previousQuestion
    ? [{ role: 'user', content: previousQuestion }, { role: 'assistant', content: 'Here is how the design works.' }]
    : [];
  messages.push({ role: 'user', content: fixture.query });
  const response = await POST(new Request('http://localhost/api/chat', {
    method: 'POST',
    headers: { 'content-type': 'application/json', cookie: 'turnstile_verified=true' },
    body: JSON.stringify(useChutes
      ? { provider: 'chutes', model: chutesModel, messages, chutesApiKey: 'cpk_fixture' }
      : { model, messages }),
    signal: AbortSignal.timeout(60_000),
  }));
  assert.equal(response.status, 200, 'Web route failed');
  let webMessage: UIMessage | undefined;
  if (readMessage) {
    const transport = new DefaultChatTransport({ fetch: async () => response.clone() });
    const stream = await transport.sendMessages({
      chatId: 'fixture', trigger: 'submit-message', messageId: undefined, messages: [], abortSignal: undefined,
    });
    for await (const message of readUIMessageStream({ stream, terminateOnError: true })) webMessage = message;
  }
  return { web: await parseStreamResponse(response), webMessage };
}

async function runDiscord(fixture: EvidenceFixture, previousQuestion?: string, imageUrl?: string) {
  const { registerMentionHandler } = await import('../../../bot/src/handlers/mention');
  const { addExchange, getHistory } = await import('../../../bot/src/utils/memory');
  let receive: ((message: unknown) => Promise<void>) | undefined;
  const user = { id: '123' };
  const client = {
    user,
    on(event: string, handler: typeof receive) {
      assert.equal(event, 'messageCreate');
      receive = handler;
    },
  };
  registerMentionHandler(client as unknown as Parameters<typeof registerMentionHandler>[0]);
  assert.ok(receive, 'Discord handler did not register');
  const messages: string[] = [];
  const send = async (message: string) => { messages.push(message); };
  const authorId = randomUUID();
  const attachments = imageUrl
    ? [{
        url: imageUrl,
        name: new URL(imageUrl).pathname.split('/').at(-1),
        size: 1024,
        contentType: new URL(imageUrl).pathname.endsWith('.gif') ? 'image/gif' : 'image/png',
      }]
    : [];
  if (previousQuestion) addExchange(authorId, 'fixture-channel', previousQuestion, 'Here is how the design works.');
  await receive({
    author: { id: authorId, username: 'fixture-user', bot: false },
    channelId: 'fixture-channel',
    channel: { send },
    content: `<@${user.id}> ${fixture.query}`,
    mentions: { has: (mentioned: typeof user) => mentioned === user },
    // Fixture attachments contain no text files.
    attachments: { size: attachments.length, values: () => attachments.values(), filter: () => ({ size: 0 }) },
    reply: send,
  });
  return {
    text: getHistory(authorId, 'fixture-channel').at(-1)?.content ?? '',
    messages,
  };
}

// OpenRouter receives the system prompt as plain text or as cache-control parts.
function promptText(content: unknown): string {
  if (typeof content === 'string') return content;
  if (Array.isArray(content)) return content.map((part) => (part as { text?: string }).text ?? '').join('');
  return '';
}

function mockCompletion(model: string, answer: string, stream: boolean, streamChunkSize = answer.length || 1) {
  const base = { id: 'fixture-generation', model, created: 1 };
  if (!stream) {
    return Response.json({
      ...base,
      choices: [{ index: 0, message: { role: 'assistant', content: answer }, finish_reason: 'stop' }],
    });
  }

  const chunks = [
    ...Array.from({ length: Math.ceil(answer.length / streamChunkSize) }, (_, index) => ({
      ...base,
      choices: [{ index: 0, delta: { role: 'assistant', content: answer.slice(index * streamChunkSize, (index + 1) * streamChunkSize) }, finish_reason: null }],
    })),
    { ...base, choices: [{ index: 0, delta: {}, finish_reason: 'stop' }] },
  ];
  return new Response(chunks.map(chunk => `data: ${JSON.stringify(chunk)}\n\n`).join('') + 'data: [DONE]\n\n', {
    headers: { 'content-type': 'text/event-stream' },
  });
}

async function readGeneration(response: Response, streaming: boolean): Promise<{ servedModel: string; cost?: number }> {
  let servedModel = '';
  let cost: number | undefined;
  if (!response.ok) return { servedModel };
  if (!streaming) {
    const data = await response.json();
    return { servedModel: data.model ?? '', cost: data.usage?.cost };
  }
  for (const line of (await response.text()).split('\n')) {
    if (!line.startsWith('data:')) continue;
    const data = line.slice(5).trim();
    if (data && data !== '[DONE]') {
      const chunk = JSON.parse(data);
      if (chunk.model && chunk.choices?.length) servedModel ||= chunk.model;
      if (typeof chunk.usage?.cost === 'number') cost = chunk.usage.cost;
    }
  }
  return { servedModel, cost };
}

export async function runFixture(
  fixture: EvidenceFixture,
  model: string,
  mode: FixtureMode,
) {
  configureEnvironment('apiKey' in mode ? mode.apiKey : 'fixture-key', model);
  const originalFetch = globalThis.fetch;
  const generations = { web: [] as Array<Promise<Generation>>, discord: [] as Array<Promise<Generation>> };
  const violations: string[] = [];
  const imageUrl = 'discordImageUrl' in mode ? mode.discordImageUrl : undefined;
  const useChutes = 'webProvider' in mode && mode.webProvider === 'chutes';
  const isGif = imageUrl ? new URL(imageUrl).pathname.endsWith('.gif') : false;
  const reject = (message: string): never => {
    violations.push(message);
    throw new Error(message);
  };

  // The Supabase client delegates to global fetch at request time. Only the
  // candidate completion endpoint can reach the network, and only in live mode.
  globalThis.fetch = async (input, init) => {
    const request = new Request(input, init);
    const url = new URL(request.url);
    if (isGif && request.url === imageUrl) {
      // Two 2×1 frames, red followed by blue.
      return new Response(Buffer.from('R0lGODlhAgABAIEAAP8AAAAAAAAAAAAAACH/C05FVFNDQVBFMi4wAwEAAAAh+QQACgAAACwAAAAAAgABAAAIBQABAAgIACH5BAEKAAEALAAAAAACAAEAgQAA/wAAAAAAAAAAAAgFAAEACAgAOw==', 'base64'));
    }
    if ('statusFetch' in mode) {
      const status = mode.statusFetch?.(url);
      if (status) return status;
    }
    if (request.url === `${fixtureOrigin}/rest/v1/rpc/match_document_chunks_chutes`) {
      return Response.json(fixture.documents);
    }
    if (url.origin === fixtureOrigin && url.pathname === '/rest/v1/document_chunks_chutes') {
      return Response.json([]);
    }
    if (useChutes && request.url === 'https://api.chutes.ai/users/me/quotas') return Response.json({});
    if (request.url === 'https://openrouter.ai/api/v1/embeddings' ||
        (useChutes && url.hostname.endsWith('.chutes.ai') && url.pathname === '/v1/embeddings')) {
      const { model: embeddingModel } = await request.clone().json();
      return Response.json({
        object: 'list',
        model: embeddingModel,
        data: [{ object: 'embedding', index: 0, embedding: [1, 0, 0] }],
        usage: { prompt_tokens: 1, total_tokens: 1 },
      });
    }
    const chutesRequest = useChutes && request.url === chutesChatEndpoint;
    if (request.url !== chatEndpoint && !chutesRequest) {
      return reject(`Unexpected request to ${url.origin}${url.pathname}`);
    }

    const payload = await request.clone().json();
    const expectedModel = chutesRequest ? chutesModel : model;
    if (!chutesRequest && payload.model !== expectedModel) return reject(`Expected ${expectedModel}, requested ${String(payload.model)}`);
    const systemMessage = payload.messages.find((message: { role: string }) => message.role === 'system');
    let systemPrompt = promptText(systemMessage?.content);
    let outgoing = request;
    if (!systemPrompt) return reject('Missing system prompt');
    if (mode.withoutDraftReviewInstruction) {
      // Change only the experimental instruction at the transport boundary.
      // Both arms use the same routes, evidence, options, and history.
      const strip = (text: string) => text.replace(ANSWER_WITH_DRAFT_REVIEW_INSTRUCTIONS, ANSWER_ONLY_INSTRUCTION);
      if (typeof systemMessage.content === 'string') {
        systemMessage.content = strip(systemMessage.content);
      } else {
        for (const part of systemMessage.content) {
          if (typeof part.text === 'string') part.text = strip(part.text);
        }
      }
      const baselinePrompt = promptText(systemMessage.content);
      if (baselinePrompt === systemPrompt || baselinePrompt.includes(DRAFT_REVIEW_MARKER)) {
        return reject('Could not isolate the draft-review instruction for the baseline prompt');
      }
      systemPrompt = baselinePrompt;
      const headers = new Headers(request.headers);
      headers.delete('content-length');
      outgoing = new Request(request, { headers, body: JSON.stringify(payload) });
    }
    const surface = payload.stream ? 'web' : 'discord';
    if (surface === 'discord' && imageUrl) {
      const content = payload.messages.at(-1)?.content;
      const imageInput = Array.isArray(content)
        ? content.find((part) => part?.type === 'image_url')?.image_url?.url
        : undefined;
      if (isGif ? !imageInput?.startsWith('data:image/png;base64,iVBORw0KGgo') : imageInput !== imageUrl) {
        return reject('Discord completion did not receive the expected image input');
      }
      if (isGif) {
        const png = Buffer.from(imageInput.slice('data:image/png;base64,'.length), 'base64');
        if (png.readUInt32BE(16) !== 2 || png.readUInt32BE(20) !== 1) {
          return reject('Discord GIF conversion did not preserve the dimensions of a single frame');
        }
      }
      if (payload.tools?.length) return reject('Discord image request included issue-filing tools');
    }
    if (generations[surface].length >= 2) return reject(`Too many ${surface} completion requests`);
    const response = 'answer' in mode
      ? mockCompletion(expectedModel, mode.answer, Boolean(payload.stream), mode.streamChunkSize)
      : await originalFetch(outgoing);
    generations[surface].push(readGeneration(response.clone(), Boolean(payload.stream)).then(
      generation => ({
        ...generation,
        requestedModel: payload.model,
        promptSha256: createHash('sha256').update(systemPrompt).digest('hex'),
        hasDraftReviewInstructions: systemPrompt.includes(DRAFT_REVIEW_MARKER),
        routing: payload.provider,
      }),
      () => ({ requestedModel: payload.model, servedModel: '', promptSha256: '', hasDraftReviewInstructions: false, routing: payload.provider }),
    ));
    return response;
  };

  try {
    const previousQuestion = 'previousQuestion' in mode ? mode.previousQuestion : undefined;
    if (useChutes) process.env.NEXT_PUBLIC_FREE_MODE = 'false';
    const { web, webMessage } = await runWeb(fixture, model, previousQuestion, useChutes, mode.readWebMessage);
    process.env.NEXT_PUBLIC_FREE_MODE = 'true';
    const discord = await runDiscord(fixture, previousQuestion, imageUrl);
    assert.deepEqual(violations, []);
    const webGenerations = await Promise.all(generations.web);
    const discordGenerations = await Promise.all(generations.discord);
    for (const attempts of [webGenerations, discordGenerations]) {
      if ('deterministic' in mode && mode.deterministic) {
        assert.equal(attempts.length, 0, 'Verified status reached the free-form model');
      } else {
        assert.ok(attempts.length, 'No candidate generation ran');
        assert.ok(attempts.at(-1)?.servedModel, 'Provider did not identify the serving model');
      }
    }
    return { web, webMessage, discord, webGenerations, discordGenerations };
  } finally {
    globalThis.fetch = originalFetch;
    process.env.NEXT_PUBLIC_FREE_MODE = 'true';
  }
}
