import { createServer } from 'node:http';
import { authorize, GradeError } from '../src/server/grade.ts';
import { POST } from '../src/app/api/grade+api.ts';

import { MAX_GRADE_BODY_BYTES as MAX_BODY } from '../src/domain/grading-limits.ts';
function integer(env, name, fallback, max) {
  const value = Number(env[name] || fallback);
  if (!Number.isSafeInteger(value) || value < 1 || value > max)
    throw new Error(`${name}은 1~${max} 범위의 정수여야 합니다.`);
  return value;
}
export function readConfig(env = process.env) {
  return {
    port: integer(env, 'PORT', 3000, 65535),
    host: env.HOST || '0.0.0.0',
    windowLimit: integer(env, 'RATE_LIMIT_MAX', 20, 10000),
    windowMs: integer(env, 'RATE_LIMIT_WINDOW_SECONDS', 600, 86400) * 1000,
    dailyLimit: integer(env, 'DAILY_REQUEST_LIMIT', 200, 100000),
    concurrency: integer(env, 'MAX_CONCURRENT_GRADES', 2, 20),
  };
}
export function checkSecrets(env = process.env) {
  if (
    !env.OPENAI_API_KEY?.trim() ||
    /여기에|YOUR_|replace|^sk-\.\.\./i.test(env.OPENAI_API_KEY)
  )
    throw new Error(
      '서버의 OPENAI_API_KEY에 실제 OpenAI API 키를 설정해 주세요.',
    );
  if (
    !env.API_ACCESS_TOKEN ||
    env.API_ACCESS_TOKEN.trim() !== env.API_ACCESS_TOKEN ||
    env.API_ACCESS_TOKEN.length < 32 ||
    /여기에|YOUR_|replace/i.test(env.API_ACCESS_TOKEN)
  )
    throw new Error(
      '서버의 API_ACCESS_TOKEN에 공백 없는 임의 문자열을 32자 이상 설정해 주세요.',
    );
}

function json(res, status, body, headers = {}) {
  if (res.destroyed || res.writableEnded) return;
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
    ...headers,
  });
  res.end(JSON.stringify(body));
}

// Bounded buffering even when Content-Length is absent or misleading.
function readBody(req) {
  return new Promise((resolve, reject) => {
    let bytes = 0;
    const chunks = [];
    const timeout = setTimeout(
      () => fail(new GradeError('사진 업로드 시간이 초과됐어요.', 408)),
      15000,
    );
    const cleanup = () => {
      clearTimeout(timeout);
      req.off('data', data);
      req.off('end', end);
      req.off('aborted', aborted);
      req.off('error', fail);
    };
    const fail = (error) => {
      cleanup();
      req.resume();
      reject(error);
    };
    const aborted = () => fail(new GradeError('업로드가 중단됐어요.', 400));
    const data = (chunk) => {
      bytes += chunk.length;
      if (bytes > MAX_BODY) {
        fail(new GradeError('사진 용량이 너무 커요.', 413));
        return;
      }
      chunks.push(chunk);
    };
    const end = () => {
      cleanup();
      resolve(Buffer.concat(chunks, bytes));
    };
    req.on('data', data);
    req.once('end', end);
    req.once('aborted', aborted);
    req.once('error', fail);
  });
}

export function createGradingServer(config = readConfig()) {
  let active = 0,
    windowStart = Date.now(),
    windowCount = 0;
  let day = new Date().toISOString().slice(0, 10),
    dayCount = 0;
  const server = createServer(async (req, res) => {
    req.on('error', () => {}); // Socket errors are also handled by the upload/close paths.
    let acquired = false;
    const controller = new AbortController();
    const disconnect = () => {
      if (!res.writableEnded) controller.abort();
    };
    res.once('close', disconnect);
    try {
      const path = new URL(req.url || '/', 'http://server.local').pathname;
      if (path === '/healthz' && req.method === 'GET') {
        json(res, 200, { status: 'ok', service: 'deobaemteo-grading' });
        return;
      }
      if (path !== '/api/grade') {
        json(res, 404, { error: '주소를 확인해 주세요.' });
        return;
      }
      if (req.method !== 'POST') {
        json(res, 405, { error: 'POST 요청만 가능합니다.' }, { Allow: 'POST' });
        return;
      }
      const headers = new Headers();
      if (typeof req.headers.authorization === 'string')
        headers.set('authorization', req.headers.authorization);
      // Authenticate before buffering photos, reserving capacity, or contacting AI.
      await authorize(
        new Request('http://server.local/api/grade', { headers }),
      );
      if (
        (req.headers['content-type'] || '')
          .split(';')[0]
          .trim()
          .toLowerCase() !== 'application/json'
      )
        throw new GradeError(
          'Content-Type은 application/json이어야 합니다.',
          415,
        );
      if (Number(req.headers['content-length']) > MAX_BODY)
        throw new GradeError('사진 용량이 너무 커요.', 413);
      const now = Date.now(),
        today = new Date(now).toISOString().slice(0, 10);
      if (now - windowStart >= config.windowMs) {
        windowStart = now;
        windowCount = 0;
      }
      if (today !== day) {
        day = today;
        dayCount = 0;
      }
      if (windowCount >= config.windowLimit || dayCount >= config.dailyLimit) {
        const retry =
          dayCount >= config.dailyLimit
            ? Math.ceil(
                (Date.parse(`${today}T00:00:00Z`) + 86400000 - now) / 1000,
              )
            : Math.max(
                1,
                Math.ceil((windowStart + config.windowMs - now) / 1000),
              );
        json(
          res,
          429,
          {
            error:
              '서버 채점 요청 한도에 도달했어요. 잠시 후 다시 시도해 주세요.',
          },
          { 'Retry-After': String(retry), Connection: 'close' },
        );
        return;
      }
      if (active >= config.concurrency) {
        json(
          res,
          503,
          {
            error: '다른 시험지를 채점하고 있어요. 잠시 후 다시 시도해 주세요.',
          },
          { 'Retry-After': '5', Connection: 'close' },
        );
        return;
      }
      active++;
      acquired = true;
      windowCount++;
      dayCount++;
      const body = await readBody(req);
      headers.set('content-type', 'application/json');
      const response = await POST(
        new Request('http://server.local/api/grade', {
          method: 'POST',
          headers,
          body,
          signal: controller.signal,
        }),
      );
      if (!res.destroyed) {
        res.writeHead(response.status, Object.fromEntries(response.headers));
        res.end(await response.text());
      }
    } catch (error) {
      json(
        res,
        error instanceof GradeError ? error.status : 500,
        {
          error:
            error instanceof GradeError
              ? error.message
              : '서버 처리 중 오류가 발생했어요.',
        },
        { Connection: 'close' },
      );
    } finally {
      if (acquired) active--;
      res.off('close', disconnect);
    }
  });
  server.headersTimeout = 10000;
  server.requestTimeout = 20000;
  server.timeout = 210000;
  server.keepAliveTimeout = 5000;
  server.on('clientError', (_error, socket) => {
    if (socket.writable)
      socket.end('HTTP/1.1 400 Bad Request\r\nConnection: close\r\n\r\n');
  });
  return server;
}
