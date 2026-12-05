import { MoodCategory } from '../types/music';

export function formatDuration(totalSeconds: number): string {
  if (!Number.isFinite(totalSeconds) || totalSeconds < 0) return '0:00';
  const mins = Math.floor(totalSeconds / 60);
  const secs = Math.floor(totalSeconds % 60);
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

export function getMoodLabel(mood: MoodCategory): string {
  switch (mood) {
    case 'night':
      return 'سهر';
    case 'relax':
      return 'استرخاء';
    case 'focus':
      return 'تركيز';
    case 'energy':
      return 'طاقة';
    case 'workout':
      return 'تمرين';
    default:
      return 'مختارات';
  }
}
