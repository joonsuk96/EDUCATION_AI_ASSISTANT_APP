if (process.env.EAS_BUILD_PROFILE === 'personal') {
  let url;
  try {
    url = new URL(process.env.EXPO_PUBLIC_API_URL || '');
  } catch {}
  if (
    !url ||
    url.protocol !== 'https:' ||
    /(^|\.)(localhost|invalid|example\.com)$/.test(url.hostname) ||
    /^(127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(url.hostname) ||
    url.pathname !== '/' ||
    url.search ||
    url.hash ||
    url.username ||
    url.password
  ) {
    console.error(
      '설치용 APK 빌드에는 production 환경의 EXPO_PUBLIC_API_URL에 실제 배포된 HTTPS 서버 기본 주소가 필요합니다. /api/grade는 붙이지 마세요.',
    );
    process.exitCode = 1;
  }
}
