import test, { afterEach, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { authorize, analyzeExam } from '../src/server/grade.ts';
import { POST } from '../src/app/api/grade+api.ts';
const oldFetch = globalThis.fetch,
  originalToken = process.env.API_ACCESS_TOKEN,
  originalKey = process.env.OPENAI_API_KEY;
const token = 'test-only-token-never-for-production-123456';
beforeEach(() => {
  process.env.API_ACCESS_TOKEN = token;
  process.env.OPENAI_API_KEY = 'test-only-not-real';
});
afterEach(() => {
  globalThis.fetch = oldFetch;
  if (originalToken === undefined) delete process.env.API_ACCESS_TOKEN;
  else process.env.API_ACCESS_TOKEN = originalToken;
  if (originalKey === undefined) delete process.env.OPENAI_API_KEY;
  else process.env.OPENAI_API_KEY = originalKey;
});
test('API rejects unauthorized requests before making any AI calls', async () => {
  let calls = 0;
  globalThis.fetch = async () => {
    calls++;
    throw new Error('must not run');
  };
  const res = await POST(
    new Request('https://test.invalid/api/grade', {
      method: 'POST',
      body: '{}',
    }),
  );
  assert.equal(res.status, 401);
  assert.equal(calls, 0);
});
test('server refuses an unset or short access token', async () => {
  process.env.API_ACCESS_TOKEN = 'short';
  await assert.rejects(
    () => authorize(new Request('https://test.invalid')),
    (e) => e.status === 503,
  );
});
test('authorized token validates', async () => {
  await authorize(
    new Request('https://test.invalid', {
      headers: { Authorization: `Bearer ${token}` },
    }),
  );
});
test('invalid image is rejected without a paid call', async () => {
  let calls = 0;
  globalThis.fetch = async () => {
    calls++;
  };
  await assert.rejects(() =>
    analyzeExam({ imageBase64: 'not-an-image' }, new AbortController().signal),
  );
  assert.equal(calls, 0);
});
test('AI request enforces structured output and accepts a validated grade', async () => {
  const grade = {
    studentName: '',
    bookTitle: '',
    bookEdition: '',
    scope: '',
    issue: '',
    items: [
      {
        number: '1',
        question: '사과',
        answer: 'apple',
        verdict: 'correct',
        reason: '',
      },
    ],
  };
  globalThis.fetch = async (_url, options) => {
    const body = JSON.parse(options.body);
    assert.equal(body.store, false);
    assert.equal(body.text.format.strict, true);
    assert.match(body.instructions, /ONE valid meaning suffices/);
    return Response.json({
      status: 'completed',
      output: [
        { content: [{ type: 'output_text', text: JSON.stringify(grade) }] },
      ],
    });
  };
  assert.deepEqual(
    await analyzeExam(
      { imageBase64: '/9j/' + 'A'.repeat(40) },
      new AbortController().signal,
    ),
    grade,
  );
});
test('malformed AI results are not persisted as completed grades', async () => {
  globalThis.fetch = async () =>
    Response.json({
      status: 'completed',
      output: [{ content: [{ type: 'output_text', text: '{"items":[]}' }] }],
    });
  await assert.rejects(
    () =>
      analyzeExam(
        { imageBase64: '/9j/' + 'A'.repeat(40) },
        new AbortController().signal,
      ),
    (e) => e.status === 502,
  );
});

test('two sides are sent together in a single AI request with unique page labels', async () => {
  const photos = ['/9j/' + 'A'.repeat(40), '/9j/' + 'B'.repeat(40)];
  let calls = 0;
  globalThis.fetch = async (_url, options) => {
    calls++;
    const body = JSON.parse(options.body);
    const images = body.input[0].content.filter(
      (value) => value.type === 'input_image',
    );
    assert.equal(images.length, 2);
    assert.ok(images[0].image_url.endsWith(photos[0]));
    assert.ok(images[1].image_url.endsWith(photos[1]));
    const grade = {
      studentName: '',
      bookTitle: '',
      bookEdition: '',
      scope: '',
      issue: '',
      items: photos.map((_, i) => ({
        number: `${i + 1}쪽-1`,
        question: '뜻',
        answer: 'word',
        verdict: 'correct',
        reason: '',
      })),
    };
    return Response.json({
      status: 'completed',
      output: [
        { content: [{ type: 'output_text', text: JSON.stringify(grade) }] },
      ],
    });
  };
  const result = await analyzeExam(
    { imagesBase64: photos },
    new AbortController().signal,
  );
  assert.equal(calls, 1);
  assert.deepEqual(
    result.items.map((x) => x.number),
    ['1쪽-1', '2쪽-1'],
  );
});
test('invalid, duplicate, too many and oversized batches never make a paid request', async () => {
  let calls = 0;
  globalThis.fetch = async () => {
    calls++;
    throw new Error('must not call');
  };
  const jpeg = '/9j/' + 'A'.repeat(40);
  for (const input of [
    { imagesBase64: [] },
    { imagesBase64: [jpeg, 'bad'] },
    { imagesBase64: [jpeg, jpeg] },
    { imagesBase64: Array(9).fill(jpeg) },
    { imagesBase64: [jpeg], imageBase64: jpeg },
  ]) {
    await assert.rejects(() =>
      analyzeExam(input, new AbortController().signal),
    );
  }
  await assert.rejects(
    () =>
      analyzeExam(
        {
          imagesBase64: [
            '/9j/' + 'A'.repeat(8_000_000),
            '/9j/' + 'B'.repeat(8_000_000),
            '/9j/' + 'C'.repeat(8_000_000),
          ],
        },
        new AbortController().signal,
      ),
    (e) => e.status === 413,
  );
  assert.equal(calls, 0);
});
test('missing page results receive an explicit issue, never unconditional all-correct', async () => {
  globalThis.fetch = async () =>
    Response.json({
      status: 'completed',
      output: [
        {
          content: [
            {
              type: 'output_text',
              text: JSON.stringify({
                studentName: '',
                bookTitle: '',
                bookEdition: '',
                scope: '',
                issue: '',
                items: [
                  {
                    number: '1쪽-1',
                    question: '뜻',
                    answer: 'word',
                    verdict: 'correct',
                    reason: '',
                  },
                ],
              }),
            },
          ],
        },
      ],
    });
  const result = await analyzeExam(
    { imagesBase64: ['/9j/' + 'A'.repeat(40), '/9j/' + 'B'.repeat(40)] },
    new AbortController().signal,
  );
  assert.match(result.issue, /2쪽/);
});

test('an already cancelled upload returns instead of waiting on an endless body', async () => {
  const controller = new AbortController();
  controller.abort();
  let cancelled = false;
  const body = new ReadableStream({
    cancel() {
      cancelled = true;
    },
  });
  const response = await POST(
    new Request('https://test.invalid/api/grade', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
      body,
      duplex: 'half',
      signal: controller.signal,
    }),
  );
  assert.equal(response.status, 408);
  assert.equal(cancelled, true);
});
test('Expo API rejects a streamed oversized batch without a Content-Length header', async () => {
  let calls = 0;
  globalThis.fetch = async () => {
    calls++;
    throw new Error('must not run');
  };
  let chunks = 0;
  const body = new ReadableStream({
    pull(controller) {
      if (chunks++ < 5) controller.enqueue(new Uint8Array(5_000_000));
      else controller.close();
    },
  });
  const response = await POST(
    new Request('https://test.invalid/api/grade', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
      body,
      duplex: 'half',
    }),
  );
  assert.equal(response.status, 413);
  assert.equal(calls, 0);
});
