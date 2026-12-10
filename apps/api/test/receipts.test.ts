import { once } from 'node:events';
import { createServer, type IncomingMessage, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { normalizeExtraction } from '../src/receipts/normalize.ts';
import type { ReceiptExtraction } from '../src/receipts/receipt.schema.ts';
import { sniffMediaType } from '../src/receipts/receipts.service.ts';
import { configWith, login, phone, resetDb, setupApp, type TestContext } from './helpers.ts';
import { friendsGroup, type Scenario } from './scenario.ts';

const JPEG = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(200, 1)]);
const PDF = Buffer.from('%PDF-1.7\n1 0 obj <<>> endobj\n%%EOF');

const receipt = (over: Partial<ReceiptExtraction> = {}): ReceiptExtraction => ({
  is_receipt: true,
  merchant: 'Toit Brewpub',
  date: '2026-11-28',
  currency: 'INR',
  subtotal: '2,000.00',
  tax: '180.50',
  total: '2180.50',
  items: [
    { description: 'Pizza', quantity: '2', amount: '1200' },
    { description: 'Lemonade', quantity: null, amount: '800.00' },
  ],
  unreadable_notes: null,
  ...over,
});

describe('normalizeExtraction', () => {
  it('turns printed values into exact decimal strings and a reviewable draft', () => {
    const d = normalizeExtraction(receipt(), '2026-12-01');
    expect(d).toMatchObject({ title: 'Toit Brewpub', amount: '2180.50', expenseDate: '2026-11-28', subtotal: '2000.00', tax: '180.50', warnings: [] });
    expect(d.note).toBe('2 × Pizza – ₹1200.00\nLemonade – ₹800.00');
  });

  it('never invents values: unreadable or missing fields become null with a warning', () => {
    const d = normalizeExtraction(receipt({ total: 'about 2k', date: '28/11/26', items: [] }), '2026-12-01');
    expect(d.amount).toBeNull();
    expect(d.expenseDate).toBeNull();
    expect(d.warnings.join(' ')).toMatch(/total couldn't be read/);
    expect(d.warnings.join(' ')).toMatch(/date couldn't be read/);
  });

  it('flags items that do not add up, future dates and foreign currency', () => {
    const d = normalizeExtraction(receipt({ items: [{ description: 'Pizza', quantity: null, amount: '100' }], date: '2026-12-25' }), '2026-12-01');
    expect(d.warnings.join(' ')).toMatch(/don't add up/);
    expect(d.expenseDate).toBeNull();
    const usd = normalizeExtraction(receipt({ currency: 'usd' }), '2026-12-01');
    expect(usd.amount).toBeNull();
    expect(usd.warnings[0]).toMatch(/USD/);
  });

  it('identifies files by their bytes', () => {
    expect(sniffMediaType(JPEG)).toBe('image/jpeg');
    expect(sniffMediaType(PDF)).toBe('application/pdf');
    expect(sniffMediaType(Buffer.from('<svg></svg>'))).toBeNull();
  });
});

/** A local stand-in for the Messages API, so the real SDK request/parse path runs without network or keys. */
class StubAi {
  server!: Server;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- arbitrary JSON captured from the SDK, inspected by the assertions
  requests: { url: string; headers: IncomingMessage['headers']; body: Record<string, any> }[] = [];
  /** One-off replies served before `reply`, in order. */
  queue: { status: number; body: unknown }[] = [];
  reply: { status: number; body: unknown } = { status: 200, body: null };

  async start() {
    this.server = createServer(async (req, res) => {
      const chunks: Buffer[] = [];
      for await (const c of req) chunks.push(c as Buffer);
      this.requests.push({ url: req.url ?? '', headers: req.headers, body: JSON.parse(Buffer.concat(chunks).toString()) });
      const reply = this.queue.shift() ?? this.reply;
      res.writeHead(reply.status, { 'content-type': 'application/json' });
      res.end(JSON.stringify(reply.body));
    });
    this.server.listen(0, '127.0.0.1');
    await once(this.server, 'listening');
    return `http://127.0.0.1:${(this.server.address() as AddressInfo).port}`;
  }
  answer(extraction: ReceiptExtraction, stop_reason = 'end_turn') {
    this.reply = {
      status: 200,
      body: {
        id: 'msg_test', type: 'message', role: 'assistant', model: 'stub-model', stop_reason, stop_sequence: null,
        content: stop_reason === 'refusal' ? [] : [{ type: 'text', text: JSON.stringify(extraction) }],
        usage: { input_tokens: 10, output_tokens: 10 },
      },
    };
  }
  geminiAnswer(extraction: unknown, finishReason = 'STOP') {
    this.reply = { status: 200, body: { candidates: [{ content: { role: 'model', parts: [{ text: JSON.stringify(extraction) }] }, finishReason }] } };
  }
  fail(status: number) {
    this.reply = { status, body: { type: 'error', error: { type: 'authentication_error', message: 'invalid x-api-key' } } };
  }
}

describe('receipt extraction API', () => {
  const ai = new StubAi();
  let ctx: TestContext;
  let s: Scenario;
  const url = () => `/api/v1/groups/${s.groupId}/receipts/extract`;

  beforeAll(async () => {
    const base = await ai.start();
    ctx = await setupApp(undefined, configWith({ AI_PROVIDER: 'anthropic', AI_API_KEY: 'sk-test-not-real', AI_BASE_URL: base, AI_DAILY_LIMIT_PER_USER: '3' }));
  });
  afterAll(async () => {
    await ctx.app.close();
    ai.server.close();
  });
  beforeEach(async () => {
    await resetDb(ctx.prisma);
    ai.requests = [];
    ai.answer(receipt());
    s = await friendsGroup(ctx);
  });

  it('returns a draft for review and saves nothing', async () => {
    const res = await s.neha.post(url()).attach('file', JPEG, { filename: 'bill.jpg', contentType: 'image/jpeg' }).expect(200);
    expect(res.body.draft).toMatchObject({ title: 'Toit Brewpub', amount: '2180.50', expenseDate: '2026-11-28' });
    // The draft holds receipt fields only: no payer, participants or split.
    expect(Object.keys(res.body.draft)).not.toEqual(expect.arrayContaining(['payers', 'participants', 'shares', 'splitType']));
    expect(await ctx.prisma.expense.count()).toBe(0);

    const [req] = ai.requests;
    // The configured key is what authenticates the call (current SDKs send it as a bearer token).
    expect([req.headers['x-api-key'], req.headers.authorization]).toContain(req.headers['x-api-key'] ? 'sk-test-not-real' : 'Bearer sk-test-not-real');
    expect(req.headers['anthropic-beta']).toContain('server-side-fallback-2026-07-01');
    expect(req.body.model).toBe('claude-opus-5-5');
    expect(req.body.fallbacks).toBe('default');
    expect(req.body.output_config.format.type).toBe('json_schema');
    expect(req.body.output_config.format.schema.required).toEqual(expect.arrayContaining(['total', 'items', 'is_receipt']));
    expect(req.body.messages[0].content[0]).toMatchObject({ type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: JPEG.toString('base64') } });

    const log = await ctx.prisma.auditLog.findFirstOrThrow({ where: { action: 'RECEIPT_EXTRACTED' } });
    expect(JSON.stringify(log.data)).not.toMatch(/Toit|2180/); // records usage, not receipt contents
  });

  it('sends PDFs as document blocks', async () => {
    await s.rahul.post(url()).attach('file', PDF, { filename: 'bill.pdf', contentType: 'application/pdf' }).expect(200);
    expect(ai.requests[0].body.messages[0].content[0]).toMatchObject({ type: 'document', source: { media_type: 'application/pdf' } });
  });

  it('checks group membership and the file before calling the AI', async () => {
    const outsider = await login(ctx, phone(), 'Outsider');
    await outsider.post(url()).attach('file', JPEG, 'bill.jpg').expect(404);
    const bad = await s.rahul.post(url()).attach('file', Buffer.from('<svg onload=alert(1)>'), { filename: 'x.jpg', contentType: 'image/jpeg' }).expect(400);
    expect(bad.body.code).toBe('UNSUPPORTED_FILE');
    const big = await s.rahul.post(url()).attach('file', Buffer.concat([JPEG, Buffer.alloc(5 * 1024 * 1024)]), 'big.jpg').expect(400);
    expect(big.body.code).toBe('FILE_TOO_LARGE');
    await s.rahul.post(url()).expect(400);
    expect(ai.requests).toHaveLength(0);
  });

  it('reports unreadable, refused and non-receipt results without fabricating a draft', async () => {
    ai.answer(receipt({ is_receipt: false }));
    expect((await s.rahul.post(url()).attach('file', JPEG, 'a.jpg').expect(422)).body.code).toBe('NOT_A_RECEIPT');
    ai.answer(receipt(), 'refusal');
    expect((await s.rahul.post(url()).attach('file', JPEG, 'a.jpg').expect(422)).body.code).toBe('RECEIPT_UNREADABLE');
  });

  it('turns provider failures into a calm 503 and never leaks provider details', async () => {
    ai.fail(401);
    const res = await s.rahul.post(url()).attach('file', JPEG, 'a.jpg').expect(503);
    expect(res.body.code).toBe('AI_UNAVAILABLE');
    expect(JSON.stringify(res.body)).not.toMatch(/x-api-key|sk-test/);
  });

  it('enforces a per-user daily limit, counting only successful scans', async () => {
    for (let i = 0; i < 3; i++) await s.rahul.post(url()).attach('file', JPEG, 'a.jpg').expect(200);
    await s.rahul.post(url()).attach('file', JPEG, 'a.jpg').expect(429);
    await s.neha.post(url()).attach('file', JPEG, 'a.jpg').expect(200);
  });
});

describe('receipt extraction with Gemini', () => {
  const ai = new StubAi();
  let ctx: TestContext;
  let s: Scenario;
  const url = () => `/api/v1/groups/${s.groupId}/receipts/extract`;

  beforeAll(async () => {
    const base = await ai.start();
    ctx = await setupApp(undefined, configWith({ AI_PROVIDER: 'gemini', AI_API_KEY: 'gm-test-not-real', AI_BASE_URL: base }));
  });
  afterAll(async () => {
    await ctx.app.close();
    ai.server.close();
  });
  beforeEach(async () => {
    await resetDb(ctx.prisma);
    ai.requests = [];
    ai.queue = [];
    ai.geminiAnswer(receipt());
    s = await friendsGroup(ctx);
  });

  it('sends the image with a JSON schema and returns the same reviewable draft', async () => {
    const res = await s.neha.post(url()).attach('file', JPEG, { filename: 'bill.jpg', contentType: 'image/jpeg' }).expect(200);
    expect(res.body.draft).toMatchObject({ title: 'Toit Brewpub', amount: '2180.50', expenseDate: '2026-11-28' });
    expect(await ctx.prisma.expense.count()).toBe(0);
    const [req] = ai.requests;
    expect(req.headers['x-goog-api-key']).toBe('gm-test-not-real');
    expect(req.body.contents[0].parts[0]).toEqual({ inlineData: { mimeType: 'image/jpeg', data: JPEG.toString('base64') } });
    expect(req.body.generationConfig.responseMimeType).toBe('application/json');
    expect(req.body.generationConfig.responseJsonSchema.required).toEqual(expect.arrayContaining(['total', 'items', 'is_receipt']));
    expect(JSON.stringify(req.body.systemInstruction)).toContain('return null');
  });

  it('rejects output that does not match the schema, and safety stops', async () => {
    ai.geminiAnswer({ merchant: 'x', total: 12.5 });
    expect((await s.rahul.post(url()).attach('file', JPEG, 'a.jpg').expect(422)).body.code).toBe('RECEIPT_UNREADABLE');
    ai.geminiAnswer(receipt(), 'SAFETY');
    expect((await s.rahul.post(url()).attach('file', JPEG, 'a.jpg').expect(422)).body.code).toBe('RECEIPT_UNREADABLE');
  });

  it('falls back to the lighter model when the main one is overloaded', async () => {
    const busy = { status: 503, body: { error: { code: 503, status: 'UNAVAILABLE', message: 'high demand' } } };
    ai.queue = [busy, busy]; // the SDK retries once, then the fallback model is tried
    const res = await s.rahul.post(url()).attach('file', JPEG, 'a.jpg').expect(200);
    expect(res.body.draft.amount).toBe('2180.50');
    expect(ai.requests.map((r) => r.url.match(/models\/([^:]+)/)?.[1])).toEqual(['gemini-3.5-flash', 'gemini-3.5-flash', 'gemini-3.5-flash-lite']);
  });

  it('maps a rejected key to a calm 503', async () => {
    ai.fail(403);
    const res = await s.rahul.post(url()).attach('file', JPEG, 'a.jpg').expect(503);
    expect(res.body.code).toBe('AI_UNAVAILABLE');
    expect(JSON.stringify(res.body)).not.toContain('gm-test');
  });
});

describe('receipt extraction when AI is not configured', () => {
  let ctx: TestContext;
  beforeAll(async () => {
    ctx = await setupApp();
  });
  afterAll(() => ctx.app.close());

  it('says so instead of guessing', async () => {
    await resetDb(ctx.prisma);
    const s = await friendsGroup(ctx);
    expect((await s.rahul.get('/api/v1/receipts/availability').expect(200)).body).toEqual({ enabled: false });
    const res = await s.rahul.post(`/api/v1/groups/${s.groupId}/receipts/extract`).attach('file', JPEG, 'a.jpg').expect(503);
    expect(res.body.code).toBe('AI_UNAVAILABLE');
  });
});
