import test, { beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { request as httpRequest } from 'node:http';
import {
  checkSecrets,
  createGradingServer,
  readConfig,
} from '../server/http.mjs';

const realFetch = globalThis.fetch;
const originalToken = process.env.API_ACCESS_TOKEN,
  originalKey = process.env.OPENAI_API_KEY;
const token = 'test-only-personal-access-token-1234567890';
const sample = { imageBase64: '/9j/' + 'A'.repeat(40) };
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
function aiResponse() {
  return Response.json({
    status: 'completed',
    output: [
      { content: [{ type: 'output_text', text: JSON.stringify(grade) }] },
    ],
  });
}
beforeEach(() => {
  process.env.API_ACCESS_TOKEN = token;
  process.env.OPENAI_API_KEY = 'test-only-not-real';
});
afterEach(() => {
  globalThis.fetch = realFetch;
  if (originalToken === undefined) delete process.env.API_ACCESS_TOKEN;
  else process.env.API_ACCESS_TOKEN = originalToken;
  if (originalKey === undefined) delete process.env.OPENAI_API_KEY;
  else process.env.OPENAI_API_KEY = originalKey;
});
async function start(t, overrides = {}) {
  const server = createGradingServer({ ...readConfig({}), ...overrides });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  t.after(
    () =>
      new Promise((resolve) => {
        server.close(resolve);
        server.closeAllConnections();
      }),
  );
  return `http://127.0.0.1:${server.address().port}`;
}
function options(body = sample) {
  return {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
  };
}

test('server configuration fails closed for missing secrets and invalid limits', () => {
  assert.throws(() => checkSecrets({}), /OPENAI_API_KEY/);
  assert.throws(
    () =>
      checkSecrets({
        OPENAI_API_KEY: 'test-only-key',
        API_ACCESS_TOKEN: 'short',
      }),
    /API_ACCESS_TOKEN/,
  );
  assert.doesNotThrow(() =>
    checkSecrets({ OPENAI_API_KEY: 'test-only-key', API_ACCESS_TOKEN: token }),
  );
  assert.throws(
    () => readConfig({ MAX_CONCURRENT_GRADES: '0' }),
    /MAX_CONCURRENT_GRADES/,
  );
  assert.throws(() => readConfig({ PORT: 'NaN' }), /PORT/);
});
test('health check contains no credentials and never contacts AI', async (t) => {
  const base = await start(t);
  globalThis.fetch = () => {
    throw new Error('No paid call expected');
  };
  const response = await realFetch(`${base}/healthz`);
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), {
    status: 'ok',
    service: 'deobaemteo-grading',
  });
  assert.equal(response.headers.get('cache-control'), 'no-store');
  assert.equal((await realFetch(`${base}/missing`)).status, 404);
  assert.equal((await realFetch(`${base}/api/grade`)).status, 405);
});
test('HTTP grading authenticates before validation or paid calls', async (t) => {
  const base = await start(t);
  let calls = 0;
  globalThis.fetch = async () => {
    calls++;
    return aiResponse();
  };
  const unauthorized = await realFetch(`${base}/api/grade`, {
    method: 'POST',
    body: 'bad',
  });
  assert.equal(unauthorized.status, 401);
  assert.equal(calls, 0);
  const success = await realFetch(`${base}/api/grade`, options());
  assert.equal(success.status, 200);
  assert.deepEqual(await success.json(), { grade });
  assert.equal(calls, 1);
});
test('malformed JSON, invalid photos and wrong content type never reach AI', async (t) => {
  const base = await start(t);
  let calls = 0;
  globalThis.fetch = async () => {
    calls++;
    return aiResponse();
  };
  const badJson = options();
  badJson.body = '{';
  assert.equal((await realFetch(`${base}/api/grade`, badJson)).status, 400);
  assert.equal(
    (await realFetch(`${base}/api/grade`, options({ imageBase64: 'bad' })))
      .status,
    400,
  );
  const badType = options();
  badType.headers['Content-Type'] = 'text/plain';
  assert.equal((await realFetch(`${base}/api/grade`, badType)).status, 415);
  assert.equal(calls, 0);
});
test('chunked oversized uploads are rejected even without Content-Length', async (t) => {
  const base = await start(t);
  let calls = 0;
  globalThis.fetch = async () => {
    calls++;
    return aiResponse();
  };
  const response = await new Promise((resolve, reject) => {
    const req = httpRequest(
      `${base}/api/grade`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
      },
      (res) => {
        res.resume();
        res.on('end', () => resolve(res.statusCode));
      },
    );
    req.on('error', reject);
    for (let i = 0; i < 25; i++) req.write(Buffer.alloc(1_000_000, 65));
    req.end();
  });
  assert.equal(response, 413);
  assert.equal(calls, 0);
});
test('rate and daily caps stop additional AI calls and expose Retry-After', async (t) => {
  for (const limits of [{ windowLimit: 1 }, { dailyLimit: 1 }]) {
    const base = await start(t, limits);
    let calls = 0;
    globalThis.fetch = async () => {
      calls++;
      return aiResponse();
    };
    assert.equal((await realFetch(`${base}/api/grade`, options())).status, 200);
    const response = await realFetch(`${base}/api/grade`, options());
    assert.equal(response.status, 429);
    assert.ok(Number(response.headers.get('retry-after')) > 0);
    assert.equal(calls, 1);
  }
});
test('concurrency slot is released after an upstream failure', async (t) => {
  const base = await start(t, { concurrency: 1 });
  let release, arrived;
  const entered = new Promise((resolve) => {
    arrived = resolve;
  });
  globalThis.fetch = async () => {
    arrived();
    return new Promise((resolve) => {
      release = resolve;
    });
  };
  const first = realFetch(`${base}/api/grade`, options());
  await entered;
  assert.equal((await realFetch(`${base}/api/grade`, options())).status, 503);
  release(Response.json({ error: 'mock failure' }, { status: 500 }));
  assert.equal((await first).status, 502);
  globalThis.fetch = async () => aiResponse();
  assert.equal((await realFetch(`${base}/api/grade`, options())).status, 200);
});
