import { checkSecrets, createGradingServer, readConfig } from './http.mjs';

try {
  checkSecrets();
  const config = readConfig();
  const server = createGradingServer(config);
  server.on('error', (error) => {
    console.error(
      error.code === 'EADDRINUSE'
        ? `PORT ${config.port}가 이미 사용 중입니다.`
        : '채점 서버를 시작하지 못했습니다.',
    );
    process.exitCode = 1;
  });
  server.listen(config.port, config.host, () => {
    console.info(`더배움터 채점 서버 시작: 포트 ${config.port}`);
    console.info('상태 확인: GET /healthz · 채점: POST /api/grade');
  });
  const stop = () => {
    server.close(() => process.exit(0));
    server.closeIdleConnections();
    setTimeout(() => process.exit(1), 100000).unref();
  };
  process.once('SIGTERM', stop);
  process.once('SIGINT', stop);
} catch (error) {
  console.error(
    error instanceof Error ? error.message : '서버 환경변수를 확인해 주세요.',
  );
  process.exitCode = 1;
}
