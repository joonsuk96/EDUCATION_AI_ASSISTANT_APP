export type Settings = { url: string; token: string; muted: boolean };
export const defaultSettings: Settings = {
  url: process.env.EXPO_PUBLIC_API_URL || '',
  token: '',
  muted: false,
};
export async function loadSettings(): Promise<Settings> {
  const raw = sessionStorage.getItem('academy-mate-settings');
  return raw
    ? { ...defaultSettings, ...JSON.parse(raw), url: defaultSettings.url }
    : defaultSettings;
}
export async function saveSettings(value: Settings) {
  sessionStorage.setItem(
    'academy-mate-settings',
    JSON.stringify({ ...value, url: defaultSettings.url }),
  );
}
