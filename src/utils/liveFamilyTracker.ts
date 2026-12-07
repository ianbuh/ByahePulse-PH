export interface LiveFamilyPosition {
  active: boolean;
  token: string;
  lat: number;
  lng: number;
  dest: string;
  destLat?: number | null;
  destLng?: number | null;
  etaMins?: number;
  distanceKm?: number;
  updatedAtMs?: number;
  ageSecs?: number;
}

const DEFAULT_WORKER_URL = 'https://byahepulse-api.paul-faustino1424.workers.dev';

const TRACKER_BASE_URL =
  process.env.EXPO_PUBLIC_TRACKER_URL?.trim() ||
  process.env.EXPO_PUBLIC_REPORTS_URL?.trim() ||
  DEFAULT_WORKER_URL;

export function hasLiveTrackerBackend(): boolean {
  return TRACKER_BASE_URL.length > 0;
}

export async function pushLiveFamilyPosition(
  token: string,
  payload: {
    lat: number;
    lng: number;
    dest: string;
    destLat?: number | null;
    destLng?: number | null;
    etaMins?: number;
    distanceKm?: number;
  }
): Promise<boolean> {
  if (!TRACKER_BASE_URL || !token) return false;
  try {
    const res = await fetch(
      `${TRACKER_BASE_URL.replace(/\/$/, '')}/track/${encodeURIComponent(token)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      }
    );
    return res.ok;
  } catch {
    return false;
  }
}

export async function fetchLiveFamilyPosition(
  token: string
): Promise<LiveFamilyPosition | null> {
  if (!TRACKER_BASE_URL || !token) return null;
  try {
    const res = await fetch(
      `${TRACKER_BASE_URL.replace(/\/$/, '')}/track/${encodeURIComponent(token)}?t=${Date.now()}`,
      { cache: 'no-store' }
    );
    if (!res.ok) return null;
    const data = (await res.json()) as LiveFamilyPosition;
    if (!data?.active || !Number.isFinite(data.lat) || !Number.isFinite(data.lng)) {
      return { active: false, token, lat: 0, lng: 0, dest: '' };
    }
    return data;
  } catch {
    return null;
  }
}

export async function stopLiveFamilySession(token: string): Promise<void> {
  if (!TRACKER_BASE_URL || !token) return;
  try {
    await fetch(
      `${TRACKER_BASE_URL.replace(/\/$/, '')}/track/${encodeURIComponent(token)}`,
      { method: 'DELETE' }
    );
  } catch {
    // Ignore
  }
}
