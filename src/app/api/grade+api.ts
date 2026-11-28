import { MAX_GRADE_BODY_BYTES } from '../../domain/grading-limits.ts';
import { analyzeExam, authorize, GradeError } from '../../server/grade.ts';
export async function POST(request: Request) {
  const controller = new AbortController(),
    cancel = () => controller.abort();
  const timer = setTimeout(cancel, 180000);
  request.signal.addEventListener('abort', cancel, { once: true });
  if (request.signal.aborted) cancel();
  try {
    await authorize(request);
    if (Number(request.headers.get('content-length')) > MAX_GRADE_BODY_BYTES)
      throw new GradeError('사진 용량이 너무 커요.', 413);
    const reader = request.body?.getReader();
    const decoder = new TextDecoder();
    let bytes = 0,
      raw = '';
    const stopReading = () => {
      void reader?.cancel().catch(() => {});
    };
    controller.signal.addEventListener('abort', stopReading, { once: true });
    if (controller.signal.aborted) stopReading();
    try {
      if (reader) {
        while (true) {
          const chunk = await reader.read();
          if (chunk.done) break;
          bytes += chunk.value.byteLength;
          if (bytes > MAX_GRADE_BODY_BYTES) {
            void reader.cancel().catch(() => {});
            throw new GradeError('사진 용량이 너무 커요.', 413);
          }
          raw += decoder.decode(chunk.value, { stream: true });
        }
        raw += decoder.decode();
      }
      if (controller.signal.aborted)
        throw new GradeError('채점 시간이 초과됐거나 중단됐어요.', 408);
    } finally {
      controller.signal.removeEventListener('abort', stopReading);
      reader?.releaseLock();
    }
    let body;
    try {
      body = JSON.parse(raw);
    } catch {
      throw new GradeError('요청 형식이 올바르지 않아요.');
    }
    const grade = await analyzeExam(body, controller.signal);
    return Response.json(
      { grade },
      { headers: { 'Cache-Control': 'no-store' } },
    );
  } catch (error) {
    return Response.json(
      {
        error:
          error instanceof GradeError
            ? error.message
            : controller.signal.aborted
              ? '채점 시간이 초과됐어요. 다시 시도해 주세요.'
              : '채점 중 오류가 발생했어요. 다시 시도해 주세요.',
      },
      {
        status: error instanceof GradeError ? error.status : 502,
        headers: { 'Cache-Control': 'no-store' },
      },
    );
  } finally {
    clearTimeout(timer);
    request.signal.removeEventListener('abort', cancel);
  }
}
