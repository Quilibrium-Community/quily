import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { before, test, type TestContext } from 'node:test';
import type { UIMessage } from 'ai';
import { JSDOM } from 'jsdom';
import { DEFAULT_OPENROUTER_CHAT_MODEL } from '@/src/lib/openrouter';
import {
  hasImageAttachment,
  IMAGE_DATA_PREFIX,
  IMAGE_MEDIA_TYPE,
  MAX_IMAGE_BYTES,
  messagesForChatRequest,
  removeImageBytes,
} from '@/src/lib/chat/imageAttachment';

const jpeg = '/9j/2wBDAAYEBQYFBAYGBQYHBwYIChAKCgkJChQODwwQFxQYGBcUFhYaHSUfGhsjHBYWICwgIyYnKSopGR8tMC0oMCUoKSj/2wBDAQcHBwoIChMKChMoGhYaKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCj/wAARCAAIAAgDASIAAhEBAxEB/8QAFQABAQAAAAAAAAAAAAAAAAAAAAf/xAAUEAEAAAAAAAAAAAAAAAAAAAAA/8QAFQEBAQAAAAAAAAAAAAAAAAAABgj/xAAUEQEAAAAAAAAAAAAAAAAAAAAA/9oADAMBAAIRAxEAPwCdABykX//Z';
const imageUrl = IMAGE_DATA_PREFIX + jpeg;
const picture = { type: 'file', mediaType: IMAGE_MEDIA_TYPE, url: imageUrl } as const;
const question = 'How do I troubleshoot the Quilibrium node in this screenshot?';
const user: UIMessage = { id: 'one', role: 'user', parts: [{ type: 'text', text: question }, picture] };
const reply: UIMessage = { id: 'two', role: 'assistant', parts: [{ type: 'text', text: 'Start with the logs.' }] };
const followUp: UIMessage = { id: 'three', role: 'user', parts: [{ type: 'text', text: 'Where are the logs?' }] };
const model = DEFAULT_OPENROUTER_CHAT_MODEL;
const fixtureOrigin = 'https://quily-images.invalid';
let post: typeof import('./route').POST;

before(async () => {
  Object.assign(process.env, {
    NEXT_PUBLIC_SUPABASE_URL: fixtureOrigin,
    SUPABASE_SERVICE_ROLE_KEY: 'fixture-key',
    OPENROUTER_API_KEY: 'fixture-free',
    FREE_MODE_DEFAULT_MODEL: model,
  });
  ({ POST: post } = await import('./route'));
});

function request(messages: UIMessage[], fields: Record<string, unknown> = {}) {
  return post(new Request('http://localhost/api/chat', {
    method: 'POST',
    headers: { 'content-type': 'application/json', cookie: 'turnstile_verified=true' },
    body: JSON.stringify({ messages, ...fields }),
  }));
}

function mockProviders(t: TestContext, failureStatus?: number) {
  const outbound: { url: string; key: string | null; body: Record<string, any> }[] = [];
  t.mock.method(globalThis, 'fetch', async (input: RequestInfo | URL, init?: RequestInit) => {
    const req = new Request(input, init);
    const url = new URL(req.url);
    const body = req.method === 'POST' ? await req.json() : {};
    outbound.push({ url: url.pathname, key: req.headers.get('authorization'), body });
    if (url.origin === fixtureOrigin) return Response.json([]);
    assert.equal(url.origin, 'https://openrouter.ai');
    if (url.pathname === '/api/v1/credits') {
      return Response.json({ data: { total_credits: 1, total_usage: 0 } });
    }
    if (url.pathname === '/api/v1/embeddings') {
      return Response.json({
        object: 'list',
        model: body.model,
        data: [{ object: 'embedding', index: 0, embedding: [1, 0, 0] }],
        usage: { prompt_tokens: 1, total_tokens: 1 },
      });
    }
    assert.equal(url.pathname, '/api/v1/chat/completions');
    if (failureStatus) {
      return Response.json({ error: { message: 'Fixture provider failure for ' + imageUrl } }, { status: failureStatus });
    }
    const base = { id: 'fixture', model, created: 1 };
    const chunks = [
      { ...base, choices: [{ index: 0, delta: { role: 'assistant', content: 'Start by checking the node logs.' }, finish_reason: null }] },
      { ...base, choices: [{ index: 0, delta: {}, finish_reason: 'stop' }] },
    ];
    return new Response(chunks.map(chunk => `data: ${JSON.stringify(chunk)}\n\n`).join('') + 'data: [DONE]\n\n', {
      headers: { 'content-type': 'text/event-stream' },
    });
  });
  return outbound;
}

test('Free Mode sends image bytes only to the pinned answer model with privacy routing', async t => {
  process.env.NEXT_PUBLIC_FREE_MODE = 'true';
  const outbound = mockProviders(t);
  const response = await request([user], { model: 'stale-model', provider: 'chutes', apiKey: 'fixture-byo' });
  assert.equal(response.status, 200);
  const stream = await response.text();
  assert.match(stream, /node logs/);
  assert.doesNotMatch(stream, /base64/);
  const completion = outbound.find(call => call.url.endsWith('/chat/completions'));
  assert.ok(completion);
  assert.equal(completion.key, 'Bearer fixture-free');
  assert.equal(completion.body.model, model);
  assert.equal(completion.body.provider.zdr, true);
  assert.equal(completion.body.provider.data_collection, 'deny');
  assert.deepEqual(completion.body.messages.at(-1), {
    role: 'user',
    content: [{ type: 'text', text: question }, { type: 'image_url', image_url: { url: imageUrl } }],
  });
  const embeddings = outbound.filter(call => call.url.endsWith('/embeddings'));
  assert.ok(embeddings.length);
  assert.ok(JSON.stringify(embeddings).includes(question));
  assert.ok(!JSON.stringify(outbound.filter(call => call !== completion)).includes(jpeg));
});

test('OpenRouter BYOK sends the latest live image with a text follow-up', async t => {
  process.env.NEXT_PUBLIC_FREE_MODE = 'false';
  const outbound = mockProviders(t);
  const response = await request([user, reply, followUp], { model, apiKey: 'fixture-byo' });
  assert.match(await response.text(), /node logs/);
  const completion = outbound.find(call => call.url.endsWith('/chat/completions'));
  assert.ok(completion);
  assert.equal(completion.key, 'Bearer fixture-byo');
  assert.equal(completion.body.messages.at(-3).content[1].image_url.url, imageUrl);
  assert.equal(completion.body.messages.at(-1).content, 'Where are the logs?');
});

test('invalid images and unsupported models fail before calling a provider', async t => {
  process.env.NEXT_PUBLIC_FREE_MODE = 'false';
  const outbound = mockProviders(t);
  const fields = { model, apiKey: 'fixture-byo' };
  const withFile = (url: string): UIMessage => ({ ...user, parts: [user.parts[0], { ...picture, url }] });
  const wrongDimensions = Buffer.from(jpeg, 'base64');
  wrongDimensions.writeUInt16BE(1601, wrongDimensions.indexOf(Buffer.from([0xff, 0xc0])) + 7);
  const bytes = Buffer.from(jpeg, 'base64');
  const truncated = Buffer.concat([bytes.subarray(0, bytes.indexOf(Buffer.from([0xff, 0xda]))), Buffer.from([0xff, 0xd9])]);
  for (const [messages, options, status] of [
    [[user], { ...fields, provider: 'chutes' }, 400],
    [[user], { ...fields, model: 'other-model' }, 400],
    [[user, { ...user, id: 'another' }], fields, 400],
    [[{ ...user, role: 'assistant' }], fields, 400],
    [[withFile('https://example.invalid/image.jpg')], fields, 400],
    [[withFile(imageUrl + '=')], fields, 400],
    [[withFile(IMAGE_DATA_PREFIX + truncated.toString('base64'))], fields, 400],
    [[withFile(IMAGE_DATA_PREFIX + wrongDimensions.toString('base64'))], fields, 400],
    [[withFile(IMAGE_DATA_PREFIX + Buffer.alloc(MAX_IMAGE_BYTES + 1).toString('base64'))], fields, 413],
    [[{ ...user, parts: [picture] }], fields, 400],
    [[{ ...user, parts: [{ type: 'text', text: '/stats' }, picture] }], fields, 400],
  ] as const) {
    assert.equal((await request([...messages] as UIMessage[], options)).status, status);
  }
  assert.equal(outbound.length, 0);
});

test('provider failures keep the image out of error streams', async t => {
  process.env.NEXT_PUBLIC_FREE_MODE = 'true';
  mockProviders(t, 404);
  const response = await request([user]);
  const stream = await response.text();
  assert.match(stream, /eligible image endpoint/);
  assert.ok(!stream.includes(jpeg));
});

test('upstream credit errors provide actionable copy without exposing the image', async t => {
  process.env.NEXT_PUBLIC_FREE_MODE = 'false';
  mockProviders(t, 402);
  const response = await request([user], { model, apiKey: 'fixture-byo' });
  const stream = await response.text();
  assert.match(stream, /OpenRouter account has run out of credits/);
  assert.ok(!stream.includes(jpeg));
});

test('new attachments replace earlier pixels and reopening preserves only the marker', () => {
  const newer = { ...user, id: 'four', parts: [followUp.parts[0], { ...picture, url: 'newest' }] };
  const outgoing = messagesForChatRequest([user, reply, newer], true);
  assert.ok(!JSON.stringify(outgoing).includes(jpeg));
  assert.equal(outgoing[2], newer);
  assert.ok(hasImageAttachment(outgoing[0]));
  assert.ok(!JSON.stringify(messagesForChatRequest([user, reply, newer], false)).includes('newest'));

  const markerOnly = removeImageBytes(newer);
  assert.ok(hasImageAttachment(markerOnly));
  assert.equal(markerOnly.parts.length, 1);
  assert.ok(!JSON.stringify(messagesForChatRequest([user, reply, markerOnly, followUp], true)).includes(jpeg));
});

test('the Free Mode composer keeps image bytes and drafts private across chat changes', async t => {
  process.env.NEXT_PUBLIC_FREE_MODE = 'true';
  const dom = new JSDOM('<div id="chat"></div>', { url: 'http://localhost/' });
  const { window } = dom;
  const globals = {
    window,
    document: window.document,
    navigator: window.navigator,
    localStorage: window.localStorage,
    HTMLElement: window.HTMLElement,
    Node: window.Node,
    CustomEvent: window.CustomEvent,
    MutationObserver: window.MutationObserver,
    getComputedStyle: window.getComputedStyle.bind(window),
    IntersectionObserver: class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
    createImageBitmap: async () => ({ width: 8, height: 8, close() {} }),
    IS_REACT_ACT_ENVIRONMENT: true,
  };
  for (const [key, value] of Object.entries(globals)) {
    const descriptor = Object.getOwnPropertyDescriptor(globalThis, key);
    Object.defineProperty(globalThis, key, { value, writable: true, configurable: true });
    t.after(() => {
      if (descriptor) Object.defineProperty(globalThis, key, descriptor);
      else Reflect.deleteProperty(globalThis, key);
    });
  }
  Object.defineProperty(window, 'matchMedia', {
    value: () => ({ matches: true, addEventListener() {}, removeEventListener() {} }),
  });
  Object.defineProperty(window.HTMLCanvasElement.prototype, 'getContext', {
    value: () => ({ fillRect() {}, drawImage() {} }),
  });
  Object.defineProperty(window.HTMLCanvasElement.prototype, 'toDataURL', { value: () => imageUrl });
  window.localStorage.setItem('welcome-effects', 'false');
  window.localStorage.setItem('selected-provider', JSON.stringify('openrouter'));

  const bodies: { messages: UIMessage[]; model?: string }[] = [];
  let resolveConfig: (response: Response) => void = () => {};
  const config = new Promise<Response>(resolve => { resolveConfig = resolve; });
  const unexpectedRequests: string[] = [];
  let pendingReply: ReadableStream<Uint8Array> | undefined;
  t.mock.method(globalThis, 'fetch', async (url: string, init?: RequestInit) => {
    if (url === '/api/bot-config') return (await config).clone();
    if (url === '/api/auth/chutes/status') return Response.json({ available: false });
    if (url === '/api/chat') {
      bodies.push(JSON.parse(String(init?.body)));
      return new Response(pendingReply ?? 'data: [DONE]\n\n', { headers: { 'content-type': 'text/event-stream' } });
    }
    // Iconify can ask its CDN for icons in the DOM test. Keep it offline.
    if (String(url).startsWith('https://api.iconify.design/')) return new Response(null, { status: 404 });
    unexpectedRequests.push(String(url));
    return new Response(null, { status: 404 });
  });

  const { act, createElement } = await import('react');
  const { createRoot } = await import('react-dom/client');
  const { TooltipProvider } = await import('@/src/components/ui/Tooltip');
  const extensions = createRequire(process.cwd() + '/package.json').extensions;
  extensions['.css'] = () => {};
  t.after(() => { delete extensions['.css']; });
  const { ChatContainer } = await import('@/src/components/chat/ChatContainer');
  const { useConversationStore } = await import('@/src/stores/conversationStore');
  const element = window.document.querySelector('#chat')!;
  const root = createRoot(element);
  const button = (label: string) => element.querySelector<HTMLButtonElement>(`button[aria-label="${label}"]`);
  let mount = 0;
  const renderChat = (conversationId: string | null) =>
    act(async () => root.render(createElement(TooltipProvider, null, createElement(ChatContainer, {
      key: ++mount,
      providerId: 'openrouter',
      onProviderChange() {},
      apiKey: '',
      onApiKeyChange() {},
      model: 'stale-model',
      conversationId,
      turnstileToken: '',
    }))));

  try {
    await renderChat(null);
    assert.equal(button('Attach an image'), null);
    await act(async () => resolveConfig(Response.json({ model })));
    assert.ok(button('Attach an image'));

    const rotate = button('Show more example questions');
    assert.ok(rotate);
    const exampleList = window.document.getElementById(rotate.getAttribute('aria-controls')!);
    assert.ok(exampleList);
    const firstExamples = exampleList.textContent;
    await act(async () => rotate.click());
    assert.notEqual(exampleList.textContent, firstExamples);
    assert.match(exampleList.textContent ?? '', /consensus/);
    assert.equal(exampleList.querySelectorAll('button:not([aria-controls])').length, 3);
    assert.equal(rotate.previousElementSibling, rotate.parentElement?.querySelector('button:not([aria-controls])'));
    assert.equal(bodies.length, 0);

    const picker = element.querySelector<HTMLInputElement>('input[type=file]')!;
    const file = new window.File([Buffer.from(jpeg, 'base64')], 'screenshot.jpg', { type: IMAGE_MEDIA_TYPE });
    Object.defineProperty(picker, 'files', { value: [file] });
    await act(async () => picker.dispatchEvent(new window.Event('change', { bubbles: true })));
    assert.ok(element.querySelector('img[alt="Selected image"]'));
    assert.ok(button('Send message')?.disabled, 'An image needs a question');

    const fill = async (text: string) => {
      const textarea = element.querySelector('textarea')!;
      const setValue = Object.getOwnPropertyDescriptor(window.HTMLTextAreaElement.prototype, 'value')?.set;
      await act(async () => {
        setValue?.call(textarea, text);
        textarea.dispatchEvent(new window.Event('input', { bubbles: true }));
      });
    };
    const submit = async (text: string) => {
      await fill(text);
      assert.equal(button('Send message')?.disabled, false);
      await act(async () => button('Send message')?.click());
    };
    await submit(question);
    assert.match(JSON.stringify(bodies[0].messages), /data:image\/jpeg;base64/);
    assert.equal(bodies[0].model, undefined, 'Free Mode image requests use the server model');
    assert.equal(useConversationStore.getState().getActiveConversation()?.messages[0].hadImage, true);
    assert.ok(!JSON.stringify(Object.values(window.localStorage)).includes(jpeg));
    assert.equal(element.querySelector('.chat-composer img'), null, 'Sending clears the composer preview');
    assert.ok(element.querySelector('[data-chat-message] img[alt="Attached image"]'));

    await submit('Where are the logs?');
    assert.match(JSON.stringify(bodies[1].messages), /data:image\/jpeg;base64/);
    assert.equal(element.querySelector('.chat-composer img'), null, 'Follow-ups do not restore the preview');
    const clear = button('Remove image from follow-up questions');
    assert.ok(clear);
    assert.ok(clear.closest('[data-chat-message]'));
    await act(async () => clear.click());
    await submit('Where is the documentation?');
    assert.ok(!JSON.stringify(bodies[2].messages).includes(jpeg));

    const original = useConversationStore.getState().activeId!;
    await fill('Draft for the image chat');
    await renderChat(null);
    assert.equal(element.querySelector('textarea')?.value, '');
    await fill('Draft for another chat');
    const newPicker = element.querySelector<HTMLInputElement>('input[type=file]')!;
    Object.defineProperty(newPicker, 'files', { value: [file] });
    await act(async () => newPicker.dispatchEvent(new window.Event('change', { bubbles: true })));
    assert.ok(element.querySelector('img[alt="Selected image"]'));
    const examples = Array.from(element.querySelectorAll('button')).find((candidate) => candidate.textContent === 'Examples');
    assert.ok(examples);
    await act(async () => examples.click());
    assert.equal(bodies[3].messages.at(-1)?.parts[0]?.type, 'text');
    assert.deepEqual(bodies[3].messages.at(-1)?.parts[0], { type: 'text', text: '/examples' });
    assert.ok(!JSON.stringify(bodies[3].messages).includes('Draft for another chat'));
    assert.ok(!JSON.stringify(bodies[3].messages).includes(jpeg));
    await renderChat(null);
    assert.equal(element.querySelector('textarea')?.value, 'Draft for another chat');
    assert.ok(element.querySelector('img[alt="Selected image"]'));
    window.localStorage.setItem('show-example-questions', 'false');
    await renderChat(null);
    assert.equal(button('Show more example questions'), null);
    assert.doesNotMatch(element.textContent ?? '', /What is Quilibrium\?/);
    assert.match(element.textContent ?? '', /Help.*Examples.*Sources/);
    window.localStorage.removeItem('show-example-questions');
    const { default: SettingsPage } = await import('@/app/settings/page');
    const { SidebarProvider } = await import('@/src/contexts/SidebarContext');
    const renderSettings = () => act(async () => root.render(createElement(SidebarProvider, null, createElement(SettingsPage))));
    const shortcutsSwitch = () => Array.from(element.querySelectorAll<HTMLButtonElement>('[role="switch"]'))
      .find((candidate) => candidate.textContent?.trim() === 'Homepage shortcuts');
    await renderSettings();
    assert.equal(shortcutsSwitch()?.getAttribute('aria-checked'), 'true');
    await act(async () => shortcutsSwitch()?.click());
    assert.equal(shortcutsSwitch()?.getAttribute('aria-checked'), 'false');
    await renderChat(null);
    assert.ok(button('Show more example questions'));
    for (const label of ['Help', 'Examples', 'Sources']) {
      assert.ok(!Array.from(element.querySelectorAll('button')).some((candidate) => candidate.textContent === label));
    }
    await renderSettings();
    assert.equal(shortcutsSwitch()?.getAttribute('aria-checked'), 'false');
    await act(async () => shortcutsSwitch()?.click());
    await renderChat(null);
    const hasShortcut = (label: string) => Array.from(element.querySelectorAll('button'))
      .some((candidate) => candidate.textContent === label);
    const shortcutLabels = ['Help', 'Examples', 'Sources'];
    assert.ok(shortcutLabels.every(hasShortcut));
    window.localStorage.setItem('show-homepage-shortcuts', 'false');
    await act(async () => window.dispatchEvent(new window.PageTransitionEvent('pageshow', { persisted: true })));
    assert.ok(!shortcutLabels.some(hasShortcut));
    assert.ok(button('Show more example questions'));
    window.localStorage.removeItem('show-homepage-shortcuts');
    await act(async () => window.dispatchEvent(new window.StorageEvent('storage', {
      key: 'show-homepage-shortcuts',
      storageArea: window.localStorage,
    })));
    assert.ok(shortcutLabels.every(hasShortcut));
    await renderChat(original);
    assert.equal(element.querySelector('textarea')?.value, 'Draft for the image chat');
    assert.ok(!JSON.stringify(Object.values(window.localStorage)).includes('Draft for'));

    let reply!: ReadableStreamDefaultController<Uint8Array>;
    let replyCancelled = false;
    pendingReply = new ReadableStream({
      start(controller) { reply = controller; },
      cancel() { replyCancelled = true; },
    });
    await submit('Keep this turn after switching');
    const history = () => useConversationStore.getState().conversations.find(({ id }) => id === original)?.messages;
    assert.equal(history()?.at(-1)?.content, 'Keep this turn after switching');
    await act(async () => {
      const chunks = [
        { type: 'start', messageId: 'partial-reply' },
        { type: 'text-start', id: 'text' },
        { type: 'text-delta', id: 'text', delta: 'Visible partial reply' },
      ];
      reply.enqueue(new TextEncoder().encode(chunks.map((part) => `data: ${JSON.stringify(part)}\n\n`).join('')));
    });
    assert.match(element.textContent ?? '', /Visible partial reply/);
    await renderChat(null);
    assert.equal(history()?.at(-1)?.content, 'Visible partial reply');
    // Leaving a chat stops its request, so no tokens are spent on an unseen answer.
    assert.equal(replyCancelled, true);
    assert.deepEqual(unexpectedRequests, []);

    await t.test('the development home page enables chat with a Turnstile key configured', async () => {
      const { NODE_ENV, NEXT_PUBLIC_TURNSTILE_SITE_KEY } = process.env;
      Object.assign(process.env, {
        NODE_ENV: 'development',
        NEXT_PUBLIC_TURNSTILE_SITE_KEY: 'fixture-site-key',
      });
      try {
        const { default: HomePage } = await import('@/app/page');
        await act(async () => useConversationStore.getState().setActive(null));
        await act(async () => root.render(createElement(TooltipProvider, null, createElement(HomePage))));
        const composer = element.querySelector<HTMLElement>('.chat-composer');
        assert.ok(composer);
        assert.equal(composer.querySelector('textarea')?.disabled, false);
        assert.doesNotMatch(composer.textContent ?? '', /This app is unofficial/);
        assert.equal(element.querySelector('[aria-label="Security verification"]'), null);
        assert.deepEqual(unexpectedRequests, []);
      } finally {
        if (NODE_ENV === undefined) Reflect.deleteProperty(process.env, 'NODE_ENV');
        else Object.assign(process.env, { NODE_ENV });
        if (NEXT_PUBLIC_TURNSTILE_SITE_KEY === undefined) delete process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;
        else process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY = NEXT_PUBLIC_TURNSTILE_SITE_KEY;
      }
    });

    await t.test('the app viewport expands again when the keyboard closes', async () => {
      const { useVisualViewportSync } = await import('@/src/hooks/useVisualViewportSync');
      const viewport = Object.assign(new window.EventTarget(), { height: 768, offsetTop: 0, scale: 1 });
      Object.defineProperty(window, 'visualViewport', { configurable: true, value: viewport });
      const documentRoot = window.document.documentElement;
      Object.defineProperty(documentRoot, 'clientHeight', { configurable: true, value: 768 });
      const { style } = documentRoot;
      function ViewportSync() {
        useVisualViewportSync();
        return null;
      }

      try {
        await act(async () => root.render(createElement(ViewportSync)));
        assert.equal(style.getPropertyValue('--app-height'), '768px');
        Object.assign(viewport, { height: 430, offsetTop: 36 });
        viewport.dispatchEvent(new window.Event('resize'));
        assert.equal(style.getPropertyValue('--app-height'), '430px');
        assert.equal(style.getPropertyValue('--app-top'), '36px');
        assert.equal(style.getPropertyValue('--app-bottom-inset'), '302px');

        Object.assign(viewport, { height: 768, offsetTop: 0 });
        window.dispatchEvent(new window.Event('resize'));
        assert.equal(style.getPropertyValue('--app-height'), '768px');
        assert.equal(style.getPropertyValue('--app-top'), '0px');
        assert.equal(style.getPropertyValue('--app-bottom-inset'), '0px');
      } finally {
        await act(async () => root.render(null));
        Reflect.deleteProperty(window, 'visualViewport');
        Reflect.deleteProperty(documentRoot, 'clientHeight');
      }
    });
  } finally {
    await act(async () => root.unmount());
    window.close();
  }
});
