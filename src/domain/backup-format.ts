import { assert, examPhotos, parseState, type State } from './model.ts';
import { MAX_PHOTO_BASE64_LENGTH } from './grading-limits.ts';
export type Backup = {
  format: 'academy-mate-backup';
  version: 2;
  createdAt: string;
  data: State;
  photos: Record<string, string[]>;
};
export function encodeBackup(
  state: State,
  photos: Record<string, string[]>,
): string {
  return JSON.stringify({
    format: 'academy-mate-backup',
    version: 2,
    createdAt: new Date().toISOString(),
    data: {
      ...state,
      exams: state.exams.map((exam) => ({
        ...exam,
        photoUri: '',
        photoUris: examPhotos(exam).map(() => ''),
      })),
    },
    photos,
  } satisfies Backup);
}
export function readBackup(json: string): Backup {
  assert(json.length <= 75000000, '백업 파일이 너무 커요.');
  let raw;
  try {
    raw = JSON.parse(json);
  } catch {
    throw new Error('JSON 백업 파일이 아니에요.');
  }
  assert(
    raw &&
      raw.format === 'academy-mate-backup' &&
      [1, 2].includes(raw.version) &&
      raw.photos &&
      typeof raw.photos === 'object' &&
      !Array.isArray(raw.photos),
    '더배움터 백업 파일이 아니에요.',
  );
  const data = parseState(raw.data),
    photos: Record<string, string[]> = {};
  for (const exam of data.exams) {
    const values =
      raw.version === 1 ? [raw.photos[exam.id]] : raw.photos[exam.id];
    assert(
      Array.isArray(values) &&
        values.length === examPhotos(exam).length &&
        values.every(
          (value) =>
            typeof value === 'string' &&
            value.length <= MAX_PHOTO_BASE64_LENGTH &&
            /^\/9j\/[A-Za-z0-9+/=\r\n]+$/.test(value),
        ),
      '시험지 사진이 누락되거나 올바르지 않아요.',
    );
    photos[exam.id] = values;
  }
  return {
    format: 'academy-mate-backup',
    version: 2,
    createdAt: raw.createdAt,
    data,
    photos,
  };
}
export async function restoreBackupPhotos(
  backup: Backup,
  writePhoto: (base64: string) => Promise<string>,
  removePhoto: (uri: string) => void,
): Promise<{ state: State; cleanup: () => void }> {
  const written: string[] = [];
  const cleanup = () =>
    written.forEach((uri) => {
      try {
        removePhoto(uri);
      } catch {
        /* Preserve original records. */
      }
    });
  try {
    const exams = [];
    for (const exam of backup.data.exams) {
      const photoUris = [];
      for (const base64 of backup.photos[exam.id]) {
        const uri = await writePhoto(base64);
        written.push(uri);
        photoUris.push(uri);
      }
      exams.push({ ...exam, photoUri: photoUris[0], photoUris });
    }
    return { state: parseState({ ...backup.data, exams }), cleanup };
  } catch (error) {
    cleanup();
    throw error;
  }
}
