import { FloodLevel, QueueStatus } from '../types';

export const QUEUE_META: Record<
  QueueStatus,
  {
    label: string;
    shortLabel: string;
    bg: string;
    text: string;
    dot: string;
    defaultWait: number;
  }
> = {
  smooth: {
    label: 'Smooth',
    shortLabel: 'Smooth',
    bg: '#DCFCE7',
    text: '#166534',
    dot: '#22C55E',
    defaultWait: 6,
  },
  moderate: {
    label: 'Moderate Line',
    shortLabel: 'Moderate',
    bg: '#FEF3C7',
    text: '#92400E',
    dot: '#F59E0B',
    defaultWait: 16,
  },
  long: {
    label: 'Long Line / Full',
    shortLabel: 'Long Line',
    bg: '#FEE2E2',
    text: '#991B1B',
    dot: '#EF4444',
    defaultWait: 35,
  },
  none: {
    label: 'No Units / Cut Trip',
    shortLabel: 'No Units',
    bg: '#E2E8F0',
    text: '#334155',
    dot: '#475569',
    defaultWait: 50,
  },
};

export const FLOOD_META: Record<
  FloodLevel,
  { label: string; bg: string; text: string; dot: string }
> = {
  clear: {
    label: 'Passable / Dry',
    bg: '#DCFCE7',
    text: '#166534',
    dot: '#22C55E',
  },
  gutter: {
    label: 'Gutter-Deep',
    bg: '#FEF3C7',
    text: '#92400E',
    dot: '#F59E0B',
  },
  knee: {
    label: 'Knee-Deep (Avoid)',
    bg: '#FFEDD5',
    text: '#9A3412',
    dot: '#F97316',
  },
  impassable: {
    label: 'Impassable',
    bg: '#FEE2E2',
    text: '#991B1B',
    dot: '#EF4444',
  },
};

export function formatTimeAgo(iso: string): string {
  const diffMs = Date.now() - new Date(iso).getTime();
  const mins = Math.max(0, Math.floor(diffMs / 60_000));
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.floor(hrs / 24)}d ago`;
}
