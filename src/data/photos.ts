import { Directory, File, Paths } from 'expo-file-system';
function directory() {
  const folder = new Directory(Paths.document, 'exam-photos');
  folder.create({ intermediates: true, idempotent: true });
  return folder;
}
export async function keepPhoto(uri: string, id: string): Promise<string> {
  const dest = new File(directory(), `${id}.jpg`);
  new File(uri).copy(dest);
  return dest.uri;
}
export async function photoBase64(uri: string): Promise<string> {
  return new File(uri).base64();
}
export async function importPhoto(value: string, id: string): Promise<string> {
  const file = new File(directory(), `${id}.jpg`);
  file.write(value, { encoding: 'base64' });
  return file.uri;
}
export function removePhoto(uri: string) {
  const file = new File(uri);
  if (file.exists) file.delete();
}
