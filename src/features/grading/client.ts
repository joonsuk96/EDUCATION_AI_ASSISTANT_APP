import { parseGrade, type Grade } from '@/domain/model';
import {
  MAX_EXAM_PHOTOS,
  MAX_EXAM_BASE64_LENGTH,
} from '@/domain/grading-limits';
import { photoBase64 } from '@/data/photos';
import { loadSettings } from '@/data/settings';

export async function gradePhotos(
  uris: string[],
  signal: AbortSignal,
): Promise<Grade> {
  const settings = await loadSettings();
  if (!settings.token.trim())
    throw new Error(
      '설정에서 채점 서버 접속 토큰을 입력해 주세요. OpenAI 키는 서버에만 설정합니다.',
    );
  const base = settings.url.trim().replace(/\/$/, '');
  if (!base)
    throw new Error(
      '앱의 채점 서버가 아직 연결되지 않았어요. 서버 주소가 설정된 배포 버전이 필요합니다.',
    );
  if (
    base &&
    !/^https:\/\//.test(base) &&
    !/^http:\/\/(localhost|127\.0\.0\.1|10\.0\.2\.2|192\.168\.|10\.)/.test(base)
  )
    throw new Error('채점 서버는 HTTPS 주소를 사용해 주세요.');
  if (!uris.length || uris.length > MAX_EXAM_PHOTOS)
    throw new Error(`사진은 1~${MAX_EXAM_PHOTOS}장까지 채점할 수 있어요.`);
  const imagesBase64 = await Promise.all(uris.map(photoBase64));
  if (
    imagesBase64.reduce((sum, image) => sum + image.length, 0) >
    MAX_EXAM_BASE64_LENGTH
  )
    throw new Error(
      '사진 전체 용량이 너무 커요. 몇 장을 빼고 다시 시도해 주세요.',
    );
  const response = await fetch(`${base}/api/grade`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${settings.token.trim()}`,
    },
    body: JSON.stringify({ imagesBase64 }),
    signal,
  });
  let data;
  try {
    data = await response.json();
  } catch {
    throw new Error(
      '채점 서버 응답을 읽지 못했어요. 서버 주소를 확인해 주세요.',
    );
  }
  if (!response.ok)
    throw new Error(
      typeof data.error === 'string'
        ? data.error
        : '채점하지 못했어요. 잠시 후 다시 시도해 주세요.',
    );
  return parseGrade(data.grade);
}

export async function gradePhoto(
  uri: string,
  signal: AbortSignal,
): Promise<Grade> {
  return gradePhotos([uri], signal);
}
