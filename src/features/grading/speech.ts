import * as Speech from 'expo-speech';
import { loadSettings } from '@/data/settings';
import { speechSummary, type Grade } from '@/domain/model';
export async function speakGrade(
  grade: Grade,
  force = false,
  onError?: () => void,
) {
  if (!force && (await loadSettings()).muted) return;
  await Speech.stop();
  const summary = speechSummary(grade);
  Speech.speak(summary.slice(0, 3500), {
    language: 'ko-KR',
    rate: 0.95,
    onError: () => onError?.(),
  });
}
