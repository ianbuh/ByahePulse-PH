import AsyncStorage from '@react-native-async-storage/async-storage';
import { CommuteRouteOption, StepTransportMode } from './phGeocoder';

const GEMINI_KEY_STORAGE = '@byahepulse_gemini_api_key_v1';
const AI_PROXY_URL_STORAGE = '@byahepulse_ai_proxy_url_v1';
const AI_ROUTE_CACHE_STORAGE = '@byahepulse_ai_route_cache_v1';
const CACHE_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours
const MAX_CACHE_ENTRIES = 25;

interface CachedAiEntry {
  savedAtMs: number;
  options: CommuteRouteOption[];
}

export interface AiCommuteResult {
  options: CommuteRouteOption[];
  source: 'ai-live' | 'ai-cached';
}

export async function loadGeminiApiKey(): Promise<string> {
  const envKey = process.env.EXPO_PUBLIC_GEMINI_API_KEY?.trim();
  if (envKey) return envKey;
  try {
    const saved = await AsyncStorage.getItem(GEMINI_KEY_STORAGE);
    return saved?.trim() ?? '';
  } catch {
    return '';
  }
}

export async function saveGeminiApiKey(key: string): Promise<void> {
  try {
    const clean = key.trim();
    if (!clean) {
      await AsyncStorage.removeItem(GEMINI_KEY_STORAGE);
    } else {
      await AsyncStorage.setItem(GEMINI_KEY_STORAGE, clean);
    }
  } catch {
    // Ignore storage errors
  }
}

export async function loadAiProxyUrl(): Promise<string> {
  const envUrl = process.env.EXPO_PUBLIC_AI_PROXY_URL?.trim();
  if (envUrl) return envUrl;
  try {
    const saved = await AsyncStorage.getItem(AI_PROXY_URL_STORAGE);
    return saved?.trim() ?? '';
  } catch {
    return '';
  }
}

export async function saveAiProxyUrl(url: string): Promise<void> {
  try {
    const clean = url.trim();
    if (!clean) {
      await AsyncStorage.removeItem(AI_PROXY_URL_STORAGE);
    } else {
      await AsyncStorage.setItem(AI_PROXY_URL_STORAGE, clean);
    }
  } catch {
    // Ignore storage errors
  }
}

export async function clearAiRouteCache(): Promise<void> {
  try {
    await AsyncStorage.removeItem(AI_ROUTE_CACHE_STORAGE);
  } catch {
    // Ignore
  }
}

function buildCacheKey(
  fromLabel: string,
  toLabel: string,
  isStudent: boolean,
  isRailClosed: boolean
): string {
  const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  return `${norm(fromLabel)}|${norm(toLabel)}|${isStudent ? 'stu' : 'reg'}|${isRailClosed ? 'night' : 'day'}`;
}

async function readCachedRoute(key: string): Promise<CommuteRouteOption[] | null> {
  try {
    const raw = await AsyncStorage.getItem(AI_ROUTE_CACHE_STORAGE);
    if (!raw) return null;
    const map = JSON.parse(raw) as Record<string, CachedAiEntry>;
    const hit = map[key];
    if (!hit || !Array.isArray(hit.options) || hit.options.length === 0) return null;
    if (Date.now() - hit.savedAtMs > CACHE_TTL_MS) return null;
    return hit.options;
  } catch {
    return null;
  }
}

async function writeCachedRoute(key: string, options: CommuteRouteOption[]): Promise<void> {
  try {
    const raw = await AsyncStorage.getItem(AI_ROUTE_CACHE_STORAGE);
    const map: Record<string, CachedAiEntry> = raw ? JSON.parse(raw) : {};
    map[key] = { savedAtMs: Date.now(), options };

    // Keep cache lean (most recent 25 routes)
    const keys = Object.keys(map).sort(
      (a, b) => (map[b]?.savedAtMs ?? 0) - (map[a]?.savedAtMs ?? 0)
    );
    const trimmed: Record<string, CachedAiEntry> = {};
    for (const k of keys.slice(0, MAX_CACHE_ENTRIES)) {
      trimmed[k] = map[k];
    }
    await AsyncStorage.setItem(AI_ROUTE_CACHE_STORAGE, JSON.stringify(trimmed));
  } catch {
    // Ignore cache write errors
  }
}

function normalizeMode(raw: unknown): StepTransportMode {
  const m = String(raw ?? '').toLowerCase();
  if (m === 'rail' || m === 'train' || m === 'lrt' || m === 'mrt') return 'rail';
  if (m === 'walk') return 'walk';
  if (m === 'mc_taxi' || m === 'moveit' || m === 'move_it' || m === 'angkas' || m === 'moto') {
    return 'mc_taxi';
  }
  if (m === 'jeep' || m === 'jeepney' || m === 'uv' || m === 'trike') return 'jeep';
  return 'bus';
}

function parseValidatedOptions(
  rawText: string,
  isRailClosed: boolean
): CommuteRouteOption[] | null {
  const cleaned = rawText
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/```$/i, '')
    .trim();
  const parsed = JSON.parse(cleaned);
  if (!parsed || !Array.isArray(parsed.options) || parsed.options.length === 0) {
    return null;
  }

  const validated: CommuteRouteOption[] = [];
  for (let i = 0; i < Math.min(3, parsed.options.length); i++) {
    const opt = parsed.options[i];
    if (!opt || !Array.isArray(opt.steps) || opt.steps.length === 0) continue;
    const steps = opt.steps.slice(0, 6).map((s: Record<string, unknown>, idx: number) => ({
      stepNumber: idx + 1,
      mode: normalizeMode(s.mode),
      title: String(s.title ?? 'Board Transit').trim(),
      detail: String(s.detail ?? '').trim(),
      etaMins: Math.max(2, Math.min(360, Math.round(Number(s.etaMins) || 15))),
      farePhp: Math.max(0, Math.min(2000, Math.round(Number(s.farePhp) || 0))),
    }));
    const usesRail =
      Boolean(opt.usesRail) ||
      steps.some((s: { mode: StepTransportMode }) => s.mode === 'rail');
    validated.push({
      id: `ai-${String(opt.id ?? i)}`,
      label: String(opt.label ?? `Option ${i + 1}`).slice(0, 22),
      badge: String(opt.badge ?? 'SMART ROUTE').toUpperCase().slice(0, 18),
      usesRail,
      isAvailableNow: !usesRail || !isRailClosed,
      totalEtaMins: steps.reduce((sum: number, s: { etaMins: number }) => sum + s.etaMins, 0),
      totalFarePhp: steps.reduce((sum: number, s: { farePhp: number }) => sum + s.farePhp, 0),
      steps,
    });
  }
  return validated.length > 0 ? validated : null;
}

/**
 * Fetches 2-3 accurate PH multimodal commute options via:
 * 1. Instant 0ms local AI Route Cache (works even offline!)
 * 2. Optional Cloudflare Worker proxy (zero API key needed on friends' phones)
 * 3. Direct Google Gemini 2.5 Flash API (free tier key saved in Settings)
 * Gracefully returns null on offline/no-key/error so offline engine renders immediately.
 */
export async function fetchAiCommuteOptions(params: {
  fromLabel: string;
  toLabel: string;
  roadDistanceKm: number;
  isStudent: boolean;
  isRailClosed: boolean;
  isOffline: boolean;
}): Promise<AiCommuteResult | null> {
  const cacheKey = buildCacheKey(
    params.fromLabel,
    params.toLabel,
    params.isStudent,
    params.isRailClosed
  );

  // 1. Instant 0ms cache hit (works offline & saves free Gemini quota!)
  const cached = await readCachedRoute(cacheKey);
  if (cached) {
    return { options: cached, source: 'ai-cached' };
  }

  if (params.isOffline) return null;

  const [proxyUrl, apiKey] = await Promise.all([loadAiProxyUrl(), loadGeminiApiKey()]);
  if (!proxyUrl && !apiKey) return null;

  const fareProfile = params.isStudent
    ? 'Student / Senior / PWD (-20% statutory discount on PUVs)'
    : 'Regular adult commuter';
  const timeNote = params.isRailClosed
    ? 'LATE NIGHT (10:00 PM - 4:30 AM): LRT-1, MRT-3, and LRT-2 are CLOSED. Prioritize 24/7 buses, EDSA Carousel, night jeeps, and Move It.'
    : 'DAYTIME (4:30 AM - 10:00 PM): LRT-1, MRT-3, LRT-2, buses, Baby Buses, jeeps, UV Express, and Move It are all operating.';

  const prompt = `You are a veteran Filipino commuter and transit planner for Metro Manila (NCR), Region IV-A (CALABARZON), and Region III (Central Luzon).
Plan 2 to 3 realistic, accurate public commute options from "${params.fromLabel}" to "${params.toLabel}" (~${params.roadDistanceKm || 'unknown'} km).

Commuter fare mode: ${fareProfile}.
Time of travel: ${timeNote}

STRICT PH TRANSIT & NOV 2026 FARE RULES:
- Traditional Jeepney: ₱14 base (first 4 km) + ₱2.00/km. Modern Jeep: ₱17 base + ₱2.40/km.
- AC City Bus / EDSA Carousel: ₱18 base (first 5 km) + ₱2.98/km (PITX Gate 10 to One Ayala = ₱24 Reg).
- AC Provincial Bus: ₱18 base (first 5 km) + ₱2.45/km (Saulog Cavite City to PITX = ₱84 Reg).
- Cavite Baby Bus: ₱15 base, serves Cavite City/Noveleta/Kawit/Rosario/Tanza/Naic/SM Bacoor/Zapote Kabila (turns around at SM Bacoor / Zapote Kabila; does NOT go direct to PITX/Baclaran).
- Cavite to Laguna/Nuvali: go via Pala-Pala (SM Dasma) -> Governor's Dr UV Express -> Balibago Complex -> Nuvali modern jeep/trike, OR via Alabang VTX -> Balibago -> Nuvali (never unnecessary detour to PITX).
- Cavite City to Indang/CvSU: go via Tejero -> Trece Martires -> Indang/CvSU jeeps (never PITX).
- LRT-1: ₱16-₱52 Beep (Asia World PITX -> EDSA ₱22; PITX -> Tayuman ₱36).
- MRT-3: 50% DOTr discount active (Taft -> Ayala ₱6; Taft -> Cubao ₱12; max ₱14).
- BGC Bus: ₱13 flat Beep card.
- Move It / Angkas MC Taxi (great for 1-4 km last-mile from LRT/MRT stations): ₱50 base first 2 km + ₱12/km.
- Apply 20% discount to PUV fares ONLY when commuter is Student/Senior/PWD (do NOT discount Move It or BGC Bus or already-50%-off MRT-3).

Return ONLY valid JSON matching this exact schema (no markdown fences):
{
  "options": [
    {
      "id": "short-slug",
      "label": "Short 2-3 word tab label (e.g. Via Pala-Pala)",
      "badge": "SHORT UPPERCASE TAG (e.g. FASTEST, BUDGET, 24/7 DIRECT)",
      "usesRail": false,
      "steps": [
        {
          "mode": "bus | rail | walk | jeep | mc_taxi",
          "title": "Concise boarding action & signboard",
          "detail": "Exact terminal, gate, highway, transfer tip, or signboard",
          "etaMins": 35,
          "farePhp": 40
        }
      ]
    }
  ]
}`;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 9000);

  try {
    let rawText: string | undefined;

    if (proxyUrl) {
      const res = await fetch(proxyUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({ prompt }),
      });
      if (!res.ok) return null;
      const data = await res.json();
      rawText = data?.text ?? data?.candidates?.[0]?.content?.parts?.[0]?.text;
    } else {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(
        apiKey
      )}`;
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: {
            responseMimeType: 'application/json',
            temperature: 0.2,
          },
        }),
      });
      if (!res.ok) return null;
      const data = await res.json();
      rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text;
    }

    if (!rawText) return null;
    const validated = parseValidatedOptions(rawText, params.isRailClosed);
    if (!validated) return null;

    await writeCachedRoute(cacheKey, validated);
    return { options: validated, source: 'ai-live' };
  } catch {
    return null;
  } finally {
    clearTimeout(timeout);
  }
}
