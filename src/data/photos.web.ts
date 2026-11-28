export async function keepPhoto(uri: string, _id: string): Promise<string> {
  const blob = await (await fetch(uri)).blob();
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}
export async function photoBase64(uri: string): Promise<string> {
  return uri.split(',')[1] || '';
}
export async function importPhoto(value: string, _id: string): Promise<string> {
  return `data:image/jpeg;base64,${value}`;
}
export function removePhoto(_uri: string) {
  /* Images are owned by their localStorage record. */
}
