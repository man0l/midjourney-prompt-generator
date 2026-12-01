import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { GET, POST } from './optimize';

const { getUser, rpc, completionsCreate, clientOpts } = vi.hoisted(() => ({
  getUser: vi.fn(),
  rpc: vi.fn(),
  completionsCreate: vi.fn(),
  clientOpts: [] as Array<Record<string, unknown>>,
}));

vi.mock('@supabase/supabase-js', () => ({
  createClient: vi.fn(() => ({ auth: { getUser }, rpc })),
}));

vi.mock('openai', () => ({
  default: class MockOpenAI {
    chat = { completions: { create: completionsCreate } };
    constructor(opts: Record<string, unknown>) {
      clientOpts.push(opts);
    }
  },
}));

const USER_ID = '11111111-1111-4111-8111-111111111111';

function makeRequest(body: unknown, headers: Record<string, string> = {}) {
  return new Request('https://example.com/api/optimize', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...headers },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  });
}

const callRoute = (req: Request) =>
  POST({ request: req } as unknown as Parameters<typeof POST>[0]);

/** Wire mocks so auth + credits + OpenAI all succeed. */
function happyPath({ reserved = 2 } = {}) {
  getUser.mockResolvedValue({ data: { user: { id: USER_ID } }, error: null });
  rpc.mockImplementation(async (fn: string) =>
    fn === 'use_credit'
      ? { data: reserved, error: null }
      : { data: reserved + 1, error: null }, // refund_credit
  );
  completionsCreate.mockResolvedValue({
    choices: [{ message: { content: 'an optimized prompt' } }],
  });
}

describe('POST /api/optimize — guard rails', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubEnv('OPENAI_API_KEY', 'sk-test');
    vi.stubEnv('PUBLIC_SUPABASE_URL', 'https://fake.supabase.co');
    vi.stubEnv('PUBLIC_SUPABASE_ANON_KEY', 'anon-key');
  });

  afterEach(() => vi.unstubAllEnvs());

  it('rejects requests with no Authorization header before touching Supabase or OpenAI', async () => {
    const res = await callRoute(makeRequest({ prompt: 'a cat' }));
    expect(res.status).toBe(401);
    expect(getUser).not.toHaveBeenCalled();
    expect(completionsCreate).not.toHaveBeenCalled();
  });

  it('rejects a fabricated Bearer token — header presence is not enough', async () => {
    getUser.mockResolvedValue({ data: { user: null }, error: { message: 'Invalid JWT' } });

    const res = await callRoute(
      makeRequest({ prompt: 'a cat' }, { Authorization: 'Bearer not-a-real-token' }),
    );

    expect(res.status).toBe(401);
    expect(getUser).toHaveBeenCalled();
    expect(completionsCreate).not.toHaveBeenCalled();
  });

  it('returns 400 for a missing prompt even when authenticated', async () => {
    happyPath();
    const res = await callRoute(
      makeRequest({ prompt: '   ' }, { Authorization: 'Bearer good' }),
    );
    expect(res.status).toBe(400);
    expect(completionsCreate).not.toHaveBeenCalled();
  });

  it('returns 400 for invalid JSON body', async () => {
    happyPath();
    const res = await callRoute(makeRequest('{not json', { Authorization: 'Bearer good' }));
    expect(res.status).toBe(400);
  });

  it('returns 402 out_of_credits and never calls OpenAI when the balance is zero', async () => {
    getUser.mockResolvedValue({ data: { user: { id: USER_ID } }, error: null });
    rpc.mockResolvedValue({ data: -1, error: null });

    const res = await callRoute(makeRequest({ prompt: 'a cat' }, { Authorization: 'Bearer good' }));

    expect(res.status).toBe(402);
    const body = await res.json();
    expect(body.error).toBe('out_of_credits');
    expect(rpc).toHaveBeenCalledWith('use_credit', { p_user_id: USER_ID });
    expect(completionsCreate).not.toHaveBeenCalled();
  });

  it('returns 500 and skips OpenAI when the credit RPC itself fails', async () => {
    getUser.mockResolvedValue({ data: { user: { id: USER_ID } }, error: null });
    rpc.mockResolvedValue({ data: null, error: { message: 'boom' } });

    const res = await callRoute(makeRequest({ prompt: 'a cat' }, { Authorization: 'Bearer good' }));

    expect(res.status).toBe(500);
    expect(completionsCreate).not.toHaveBeenCalled();
  });
});

describe('POST /api/optimize — functionality', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    clientOpts.length = 0;
    vi.stubEnv('OPENROUTER_API_KEY', 'sk-or-test');
    vi.stubEnv('OPENAI_API_KEY', '');
    vi.stubEnv('PUBLIC_SUPABASE_URL', 'https://fake.supabase.co');
    vi.stubEnv('PUBLIC_SUPABASE_ANON_KEY', 'anon-key');
  });

  afterEach(() => vi.unstubAllEnvs());

  /** POST returns 202 + jobId; generation runs in the background, so poll GET. */
  async function runJob(body: unknown) {
    const res = await callRoute(makeRequest(body, { Authorization: 'Bearer good' }));
    expect(res.status).toBe(202);
    const { jobId } = await res.json();
    for (let i = 0; i < 50; i++) {
      const poll = await GET({
        request: new Request(`https://example.com/api/optimize?id=${jobId}`),
      } as unknown as Parameters<typeof GET>[0]);
      const data = await poll.json();
      if (data.status !== 'pending') return { status: poll.status, data };
      await new Promise((r) => setTimeout(r, 5));
    }
    throw new Error('job never finished');
  }

  it('generates an optimized prompt and reports the remaining balance', async () => {
    happyPath({ reserved: 2 });

    const { status, data } = await runJob({ prompt: 'a cat' });

    expect(status).toBe(200);
    expect(data.optimized).toBe('an optimized prompt');
    expect(data.creditsRemaining).toBe(2);
    expect(completionsCreate).toHaveBeenCalledTimes(1);
  });

  it('routes through OpenRouter with an openai/ model id', async () => {
    happyPath();

    await runJob({ prompt: 'a cat' });

    expect(clientOpts[0]).toMatchObject({ apiKey: 'sk-or-test', baseURL: 'https://openrouter.ai/api/v1' });
    const [payload] = completionsCreate.mock.calls[0];
    expect(payload.model).toBe('openai/gpt-5.4-nano');
    expect(payload.max_tokens).toBe(2000);
  });

  it('falls back to OpenAI directly when OPENROUTER_API_KEY is unset', async () => {
    vi.stubEnv('OPENROUTER_API_KEY', '');
    vi.stubEnv('OPENAI_API_KEY', 'sk-test');
    happyPath();

    await runJob({ prompt: 'a cat' });

    expect(clientOpts[0]).toMatchObject({ apiKey: 'sk-test' });
    expect(clientOpts[0].baseURL).toBeUndefined();
    expect(completionsCreate.mock.calls[0][0].model).toBe('gpt-5.4-nano');
  });

  it('returns 500 when neither key is configured', async () => {
    vi.stubEnv('OPENROUTER_API_KEY', '');
    happyPath();

    const res = await callRoute(makeRequest({ prompt: 'a cat' }, { Authorization: 'Bearer good' }));

    expect(res.status).toBe(500);
    expect(rpc).not.toHaveBeenCalled();
  });

  it('reserves the credit BEFORE calling the model', async () => {
    happyPath();

    await runJob({ prompt: 'a cat' });

    const creditCall = rpc.mock.calls.findIndex((c) => c[0] === 'use_credit');
    expect(creditCall).toBeGreaterThanOrEqual(0);
    expect(rpc.mock.invocationCallOrder[creditCall]).toBeLessThan(
      completionsCreate.mock.invocationCallOrder[0],
    );
  });

  it('refunds the reserved credit when generation fails, responding 502', async () => {
    happyPath();
    completionsCreate.mockRejectedValue(new Error('model exploded'));

    const { status, data } = await runJob({ prompt: 'a cat' });

    expect(status).toBe(502);
    expect(data.error).toBe('model exploded');
    const refundCall = rpc.mock.calls.findIndex((c) => c[0] === 'refund_credit');
    expect(refundCall).toBeGreaterThanOrEqual(0);
    expect(rpc.mock.invocationCallOrder[refundCall]).toBeGreaterThan(
      completionsCreate.mock.invocationCallOrder[0],
    );
  });

  it('falls back to the midjourney system prompt for unknown toolTypes', async () => {
    happyPath();

    const { status } = await runJob({ prompt: 'a cat', toolType: 'does-not-exist' });

    expect(status).toBe(200);
    const [payload] = completionsCreate.mock.calls[0];
    expect(payload.messages[0].content).toContain('Midjourney prompt expert');
  });

  it('uses the matching system prompt for a known toolType', async () => {
    happyPath();

    await runJob({ prompt: 'todo app', toolType: 'cursor' });

    const [payload] = completionsCreate.mock.calls[0];
    expect(payload.messages[0].content).toContain('Cursor AI prompt expert');
  });
});
