export function GET() {
  const ready = Boolean(
    process.env.OPENAI_API_KEY?.trim() &&
      process.env.API_ACCESS_TOKEN &&
      process.env.API_ACCESS_TOKEN.length >= 32,
  );
  return Response.json(
    { status: ready ? 'ok' : 'not-configured', service: 'deobaemteo-grading' },
    { status: ready ? 200 : 503, headers: { 'Cache-Control': 'no-store' } },
  );
}
