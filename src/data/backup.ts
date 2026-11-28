import * as DocumentPicker from 'expo-document-picker';
import * as Sharing from 'expo-sharing';
import { File, Paths } from 'expo-file-system';
export async function shareBackup(json: string) {
  const file = new File(
    Paths.cache,
    `academy-mate-${new Date().toISOString().slice(0, 10)}.json`,
  );
  file.write(json);
  if (!(await Sharing.isAvailableAsync()))
    throw new Error('이 기기에서 공유를 사용할 수 없어요.');
  await Sharing.shareAsync(file.uri, {
    mimeType: 'application/json',
    dialogTitle: '백업 파일을 안전한 위치에 저장하세요',
  });
}
export async function pickBackup(): Promise<string | null> {
  const result = await DocumentPicker.getDocumentAsync({
    type: ['application/json', 'text/plain', 'application/octet-stream'],
    copyToCacheDirectory: true,
  });
  if (result.canceled) return null;
  const file = new File(result.assets[0].uri);
  if (file.size > 75000000)
    throw new Error('백업 파일이 너무 커요. 최대 75MB까지 복원할 수 있어요.');
  return file.text();
}
