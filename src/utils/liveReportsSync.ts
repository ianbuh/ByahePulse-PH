export interface SharedLiveReport {
  kind: 'queue' | 'flood';
  targetId: string;
  statusValue: string;
  note?: string;
  confirmations: number;
  updatedAtIso: string;
}

const DEFAULT_WORKER_URL = 'https://byahepulse-api.paul-faustino1424.workers.dev';
const REPORTS_BASE_URL = process.env.EXPO_PUBLIC_REPORTS_URL?.trim() || DEFAULT_WORKER_URL;

export async function fetchSharedLiveReports(): Promise<SharedLiveReport[]> {
  if (!REPORTS_BASE_URL) return [];
  try {
    const res = await fetch(`${REPORTS_BASE_URL.replace(/\/$/, '')}/reports`, {
      cache: 'no-store',
    });
    if (!res.ok) return [];
    const data = (await res.json()) as { reports?: SharedLiveReport[] };
    return Array.isArray(data.reports) ? data.reports : [];
  } catch {
    return [];
  }
}

export async function pushSharedLiveReport(payload: {
  kind: 'queue' | 'flood';
  targetId: string;
  statusValue: string;
  note?: string;
}): Promise<boolean> {
  if (!REPORTS_BASE_URL) return false;
  try {
    const res = await fetch(`${REPORTS_BASE_URL.replace(/\/$/, '')}/reports`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    return res.ok;
  } catch {
    return false;
  }
}
