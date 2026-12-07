export type BusOperatorId = 'saulog' | 'baby-bus' | 'carousel' | 'ejeep' | 'p2p';
export type SeatStatus = 'seats' | 'standing' | 'full';

export interface BusOperatorOption {
  id: BusOperatorId;
  name: string;
  shortName: string;
  color: string;
  webIconPath: string;
}

export const BUS_OPERATORS: BusOperatorOption[] = [
  {
    id: 'saulog',
    name: 'Saulog Transit',
    shortName: 'Saulog',
    color: '#881337',
    webIconPath: '/buses/saulog.png',
  },
  {
    id: 'baby-bus',
    name: 'Cavite Baby Bus',
    shortName: 'Baby Bus',
    color: '#D97706',
    webIconPath: '/buses/baby-bus.png',
  },
  {
    id: 'carousel',
    name: 'EDSA Carousel',
    shortName: 'Carousel',
    color: '#0284C7',
    webIconPath: '/buses/carousel.png',
  },
  {
    id: 'ejeep',
    name: 'Modern E-Jeep',
    shortName: 'E-Jeep',
    color: '#0D9488',
    webIconPath: '/buses/ejeep.png',
  },
  {
    id: 'p2p',
    name: 'P2P / Express',
    shortName: 'P2P Bus',
    color: '#312E81',
    webIconPath: '/buses/p2p.png',
  },
];

export function getBusOperatorMeta(id?: string): BusOperatorOption {
  return BUS_OPERATORS.find((o) => o.id === id) ?? BUS_OPERATORS[0];
}

/**
 * Corridor-aware operator filtering for ANY Philippine location:
 * Only shows real transit operators that actually ply the commuter's origin -> destination corridor
 * (e.g., Cavite City -> PITX shows ONLY Saulog Transit & P2P — never E-Jeep or EDSA Carousel!).
 */
export function getValidOperatorsForCorridor(
  originLabel: string,
  destLabel: string,
  originLatLng?: { latitude: number; longitude: number } | null
): BusOperatorOption[] {
  const orig = originLabel.toLowerCase();
  const dest = destLabel.toLowerCase();
  const both = `${orig} ${dest}`;

  const pick = (ids: BusOperatorId[]): BusOperatorOption[] =>
    ids
      .map((id) => BUS_OPERATORS.find((o) => o.id === id))
      .filter((x): x is BusOperatorOption => Boolean(x));

  const isCoastalCavite =
    /cavite city|noveleta|kawit|binakayan|rosario|epza|tanza|naic|maragondon|ternate/.test(orig) ||
    (originLatLng != null &&
      originLatLng.latitude >= 14.25 &&
      originLatLng.latitude <= 14.50 &&
      originLatLng.longitude >= 120.70 &&
      originLatLng.longitude <= 120.94);

  const isPitxDest = /pitx|paranaque integrated|asia world/.test(dest);
  const isIntraCavite =
    /bacoor|zapote|imus|dasma|dasmarinas|trece|indang|cvsu|gen.?tri|general trias|tanza|naic|rosario|kawit|noveleta|cavite city|silang|tagaytay/.test(
      dest
    );
  const isEdsaCorridor =
    /one ayala|ayala|makati|cubao|ortigas|megamall|moa|mall of asia|taft|monumento|north edsa|trinoma|sm north|guadalupe|buendia|pasay/.test(
      both
    );
  const isSlexLagunaBatangas =
    /alabang|nuvali|solenad|sta\.? rosa|santa rosa|calamba|balibago|binan|san pedro|los banos|batangas|lipa|tanauan|lucena/.test(
      dest
    );
  const isBgc = /\bbgc\b|bonifacio|high street|market market|uptown/.test(dest);

  // 1. Coastal Cavite -> PITX: ONLY Saulog Transit & P2P/Express buses can enter CAVITEX to PITX!
  if (isCoastalCavite && isPitxDest) {
    return pick(['saulog', 'p2p']);
  }

  // 2. Intra-Cavite (Cavite City/Noveleta/Tanza/Naic <-> Bacoor/Zapote/Indang/Trece/Dasma)
  if (isCoastalCavite && isIntraCavite) {
    return pick(['baby-bus', 'ejeep', 'saulog']);
  }

  // 3. EDSA Busway / Metro Manila major hubs (PITX <-> One Ayala <-> Cubao <-> Monumento)
  if (isEdsaCorridor && !isCoastalCavite) {
    if (isBgc) return pick(['p2p', 'carousel', 'ejeep']);
    return pick(['carousel', 'p2p', 'ejeep']);
  }

  // 4. SLEX / South Express (Alabang, Nuvali, Sta. Rosa, Calamba, Batangas)
  if (isSlexLagunaBatangas) {
    return pick(['p2p', 'saulog', 'ejeep']);
  }

  // 5. Coastal Cavite -> Metro Manila (Makati / Cubao / BGC / Manila)
  if (isCoastalCavite) {
    return pick(['saulog', 'p2p', 'baby-bus']);
  }

  // 6. Universal fallback for any other PH city (Bulacan, Pampanga, Rizal, etc.)
  return pick(['p2p', 'ejeep', 'saulog']);
}

export function formatSeatLabel(seat?: SeatStatus): string {
  if (seat === 'standing') return 'Standing';
  if (seat === 'full') return 'Full';
  return 'Seats Open';
}

export interface LiveBusBeacon {
  id: string;
  routeName: string;
  operatorId?: BusOperatorId;
  operatorName?: string;
  seatStatus?: SeatStatus;
  lat: number;
  lng: number;
  riders: number;
  verified: boolean;
  ageSecs: number;
}

const DEFAULT_WORKER_URL = 'https://byahepulse-api.paul-faustino1424.workers.dev';

const BEACON_BASE_URL =
  process.env.EXPO_PUBLIC_TRACKER_URL?.trim() ||
  process.env.EXPO_PUBLIC_REPORTS_URL?.trim() ||
  DEFAULT_WORKER_URL;

export function generateAnonymousBeaconId(): string {
  const chars = 'abcdefghijklmnopqrstuvwxyz0123456789';
  let out = 'bus-';
  for (let i = 0; i < 8; i++) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}

export async function fetchLiveBusBeacons(): Promise<LiveBusBeacon[]> {
  try {
    const res = await fetch(`${BEACON_BASE_URL.replace(/\/$/, '')}/beacons?t=${Date.now()}`, {
      cache: 'no-store',
    });
    if (!res.ok) return [];
    const data = (await res.json()) as { beacons?: LiveBusBeacon[] };
    return Array.isArray(data.beacons) ? data.beacons : [];
  } catch {
    return [];
  }
}

export async function pushLiveBusBeacon(payload: {
  id: string;
  routeName: string;
  operatorId: BusOperatorId;
  operatorName: string;
  seatStatus: SeatStatus;
  lat: number;
  lng: number;
}): Promise<{ ok: boolean; publicVisible: boolean }> {
  try {
    const res = await fetch(`${BEACON_BASE_URL.replace(/\/$/, '')}/beacons`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (!res.ok) return { ok: false, publicVisible: false };
    const data = (await res.json()) as { ok?: boolean; publicVisible?: boolean };
    return { ok: Boolean(data.ok), publicVisible: Boolean(data.publicVisible) };
  } catch {
    return { ok: false, publicVisible: false };
  }
}

export async function stopLiveBusBeacon(id: string): Promise<void> {
  if (!id) return;
  try {
    await fetch(`${BEACON_BASE_URL.replace(/\/$/, '')}/beacons/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
  } catch {
    // Ignore
  }
}
