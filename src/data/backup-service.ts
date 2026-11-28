import { randomUUID } from 'expo-crypto';
import { assert, examPhotos, type State } from '@/domain/model';
import {
  encodeBackup,
  restoreBackupPhotos,
  type Backup,
} from '@/domain/backup-format';
import { importPhoto, photoBase64, removePhoto } from './photos';
export { readBackup, type Backup } from '@/domain/backup-format';
export async function makeBackup(state: State): Promise<string> {
  const photos: Record<string, string[]> = {};
  let length = 0;
  for (const exam of state.exams) {
    photos[exam.id] = [];
    for (const uri of examPhotos(exam)) {
      const base64 = await photoBase64(uri);
      length += base64.length;
      assert(
        length < 65000000,
        '사진을 포함한 백업이 너무 커요. 현재 버전은 65MB 미만까지 지원합니다.',
      );
      photos[exam.id].push(base64);
    }
  }
  return encodeBackup(state, photos);
}
export async function prepareRestore(backup: Backup) {
  return restoreBackupPhotos(
    backup,
    (value) => importPhoto(value, randomUUID()),
    removePhoto,
  );
}
