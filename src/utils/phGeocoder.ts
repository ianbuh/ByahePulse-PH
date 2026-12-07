import * as Location from 'expo-location';
import { Platform } from 'react-native';
import { LatLngPoint } from './osrmRouting';

export interface GeocodedPlace {
  name: string;
  subtitle: string;
  latitude: number;
  longitude: number;
}

export type StepTransportMode = 'bus' | 'rail' | 'walk' | 'jeep' | 'mc_taxi';

export interface BoardingStep {
  stepNumber: number;
  mode: StepTransportMode;
  title: string;
  detail: string;
  etaMins: number;
  farePhp: number;
}

export interface CommuteRouteOption {
  id: string;
  label: string;
  badge: string;
  usesRail: boolean;
  isAvailableNow: boolean;
  totalEtaMins: number;
  totalFarePhp: number;
  steps: BoardingStep[];
}

const OFFLINE_PH_LANDMARKS: GeocodedPlace[] = [
  { name: 'Cavite City (Saulog / Baby Bus / Public Market)', subtitle: 'Direct 1-Trip via Noveleta · Kawit · CAVITEX', latitude: 14.4791, longitude: 120.8969 },
  { name: 'Noveleta / Kawit (Binakayan / Aguinaldo Shrine)', subtitle: 'Cavite Baby Bus & Saulog Corridor', latitude: 14.4281, longitude: 120.8803 },
  { name: 'SM City Rosario / EPZA Cavite', subtitle: 'Baby Bus Hub via Noveleta · Tejero', latitude: 14.4161, longitude: 120.8555 },
  { name: 'Tanza Town Proper, Cavite', subtitle: 'Western Coastal Baby Bus Corridor', latitude: 14.3948, longitude: 120.8529 },
  { name: 'Naic Public Market (Baby Bus Alley)', subtitle: 'Naic Terminus · Feeder to Maragondon & Ternate', latitude: 14.3198, longitude: 120.7647 },
  { name: 'Maragondon / Ternate, Cavite', subtitle: 'Via Naic Public Market Baby Bus Hub', latitude: 14.2742, longitude: 120.7351 },
  { name: 'Tejero Crossing / General Trias', subtitle: 'Transfer Junction to Trece & Indang, Cavite', latitude: 14.4036, longitude: 120.8691 },
  { name: 'Trece Martires City (SM Trece / Capitol)', subtitle: 'Jeep Terminal to Indang / CvSU Main', latitude: 14.2816, longitude: 120.8673 },
  { name: 'Indang / CvSU Main Campus, Cavite', subtitle: 'Via Tejero · Trece Martires Jeeps & Baby Bus', latitude: 14.1953, longitude: 120.8769 },
  { name: 'St. Dominic / Talaba, Bacoor', subtitle: 'Aguinaldo Hwy & Baby Bus Junction, Bacoor', latitude: 14.4586, longitude: 120.9602 },
  { name: 'Zapote Kabila (Bacoor–Las Piñas Border)', subtitle: 'Cavite Baby Bus Northern Terminus', latitude: 14.4628, longitude: 120.9675 },
  { name: 'SM City Bacoor', subtitle: 'Aguinaldo Hwy, Bacoor, Cavite', latitude: 14.4455, longitude: 120.9532 },
  { name: 'Robinsons Place Imus', subtitle: 'Aguinaldo Hwy, Imus, Cavite', latitude: 14.4064, longitude: 120.9395 },
  { name: 'Lumina Point Mall Imus', subtitle: 'Aguinaldo Hwy, Imus, Cavite', latitude: 14.422, longitude: 120.941 },
  { name: 'The District Imus', subtitle: 'Aguinaldo Hwy cor. Daang Hari, Imus', latitude: 14.3712, longitude: 120.939 },
  { name: 'Tagaytay Olivarez Plaza', subtitle: 'Tagaytay City, Cavite', latitude: 14.1153, longitude: 120.9621 },
  { name: 'PITX Terminal', subtitle: 'Parañaque Integrated Terminal Exchange', latitude: 14.5101, longitude: 120.9911 },
  { name: 'One Ayala Terminal', subtitle: 'EDSA cor. Ayala Ave, Makati', latitude: 14.5504, longitude: 121.0282 },
  { name: 'BGC Market! Market! / High Street', subtitle: 'Bonifacio Global City, Taguig (NCR)', latitude: 14.5495, longitude: 121.0558 },
  { name: 'Alabang VTX / Starmall Alabang', subtitle: 'Muntinlupa City · South SLEX Gateway (NCR)', latitude: 14.4176, longitude: 121.0454 },
  { name: 'SM North EDSA / TriNoma', subtitle: 'North Ave · MRT-3 & NLEX Bay (NCR)', latitude: 14.6565, longitude: 121.0305 },
  { name: 'Monumento / LRT-1 Caloocan', subtitle: 'EDSA Carousel & Victory Liner North (NCR)', latitude: 14.6543, longitude: 120.9839 },
  { name: 'Ortigas CBD / Robinsons Galleria', subtitle: 'EDSA cor. Ortigas Ave, Pasig/Mandaluyong (NCR)', latitude: 14.5898, longitude: 121.0604 },
  { name: 'SM Mall of Asia (MOA)', subtitle: 'Pasay City · EDSA Carousel & Bus Bay (NCR)', latitude: 14.5352, longitude: 120.9822 },
  { name: 'NAIA Terminal 3 / Airport', subtitle: 'Pasay City · UBE Express & Airport Loop (NCR)', latitude: 14.5194, longitude: 121.0198 },
  { name: 'Araneta City Cubao', subtitle: 'EDSA cor. Aurora Blvd, Quezon City (NCR)', latitude: 14.6213, longitude: 121.0531 },
  { name: 'LRT-1 Tayuman Station', subtitle: 'Rizal Ave, Santa Cruz, Manila (NCR)', latitude: 14.6167, longitude: 120.9827 },
  { name: '916 Kundiman St, Sampaloc, Manila', subtitle: 'Near España Blvd · 2.2 km from LRT-1 Tayuman', latitude: 14.6108, longitude: 120.9985 },
  { name: 'UST España', subtitle: 'España Blvd, Sampaloc, Manila (NCR)', latitude: 14.6096, longitude: 120.9899 },
  // Region IV-A (CALABARZON: Rizal, Laguna, Batangas, Quezon)
  { name: 'Robinsons Antipolo / Masinag LRT-2', subtitle: 'Antipolo City, Rizal (Region IV-A)', latitude: 14.5873, longitude: 121.1758 },
  { name: 'Cainta Junction / Taytay Tiangge', subtitle: 'Ortigas Ave Ext, Rizal (Region IV-A)', latitude: 14.5784, longitude: 121.1221 },
  { name: 'San Mateo / Rodriguez (Montalban)', subtitle: 'Rizal North Corridor (Region IV-A)', latitude: 14.6968, longitude: 121.1225 },
  { name: 'Balibago Sta. Rosa / Nuvali', subtitle: 'Sta. Rosa, Laguna (Region IV-A)', latitude: 14.282, longitude: 121.113 },
  { name: 'SM City Calamba / Crossing', subtitle: 'Calamba City, Laguna (Region IV-A)', latitude: 14.2117, longitude: 121.1653 },
  { name: 'Los Baños / UPLB', subtitle: 'Los Baños, Laguna (Region IV-A)', latitude: 14.1675, longitude: 121.2433 },
  { name: 'San Pablo City Plaza', subtitle: 'San Pablo, Laguna (Region IV-A)', latitude: 14.0683, longitude: 121.3256 },
  { name: 'SM City Lipa / STAR Tollway', subtitle: 'Lipa City, Batangas (Region IV-A)', latitude: 13.9411, longitude: 121.1631 },
  { name: 'Batangas City Grand Terminal', subtitle: 'STAR Tollway, Batangas City (Region IV-A)', latitude: 13.7885, longitude: 121.0642 },
  { name: 'Nasugbu / Lemery, Batangas', subtitle: 'Western Batangas via Tagaytay (Region IV-A)', latitude: 14.0725, longitude: 120.6317 },
  { name: 'Lucena Grand Central Terminal', subtitle: 'Lucena City, Quezon (Region IV-A)', latitude: 13.9414, longitude: 121.6244 },
  // Region III (Central Luzon: Bulacan, Pampanga, Tarlac, Nueva Ecija, Bataan, Zambales, Aurora)
  { name: 'Malolos Crossing / Robinsons Malolos', subtitle: 'Malolos, Bulacan (Region III)', latitude: 14.8527, longitude: 120.816 },
  { name: 'Baliuag / Sta. Maria / SJDM, Bulacan', subtitle: 'Baliwag Transit & NLEX Corridor (Region III)', latitude: 14.9547, longitude: 120.8969 },
  { name: 'San Fernando Intersection / Robinsons Starmills', subtitle: 'San Fernando, Pampanga (Region III)', latitude: 15.0594, longitude: 120.6994 },
  { name: 'SM City Clark / Dau Terminal', subtitle: 'Mabalacat / Angeles, Pampanga (Region III)', latitude: 15.1682, longitude: 120.5801 },
  { name: 'Balanga City Central Terminal', subtitle: 'Bataan Transit / Genesis, Bataan (Region III)', latitude: 14.676, longitude: 120.5363 },
  { name: 'SM City Tarlac / Siesta', subtitle: 'Tarlac City, Tarlac (Region III)', latitude: 15.4802, longitude: 120.5979 },
  { name: 'Cabanatuan Central Terminal', subtitle: 'Cabanatuan City, Nueva Ecija (Region III)', latitude: 15.4865, longitude: 120.9679 },
  { name: 'Subic Bay / Olongapo', subtitle: 'Harbor Point / Victory Liner, Zambales (Region III)', latitude: 14.8294, longitude: 120.2828 },
  { name: 'Baler Central Terminal, Aurora', subtitle: 'Genesis JoyBus Deluxe, Aurora (Region III)', latitude: 15.7581, longitude: 121.5622 },
  { name: 'Baguio City (Gov. Pack / Victory Liner)', subtitle: 'Baguio City, Benguet (CAR)', latitude: 16.4095, longitude: 120.5985 },
];

export function formatEtaMinutes(mins: number): string {
  if (mins <= 0) return '~5m';
  if (mins < 60) return `~${mins}m`;
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return m === 0 ? `~${h}h` : `~${h}h ${m}m`;
}

/**
 * Returns up to 5 Philippine address/landmark autocomplete suggestions.
 * Combines instant offline matches + live OpenStreetMap Nominatim when online.
 */
export async function searchPhilippinePlaces(
  query: string,
  isOffline: boolean
): Promise<GeocodedPlace[]> {
  const clean = query.trim().toLowerCase();
  if (clean.length < 2) return [];

  const localMatches = OFFLINE_PH_LANDMARKS.filter(
    (p) =>
      p.name.toLowerCase().includes(clean) ||
      p.subtitle.toLowerCase().includes(clean)
  ).slice(0, 5);

  if (isOffline) return localMatches;

  try {
    const url = `https://nominatim.openstreetmap.org/search?format=json&countrycodes=ph&limit=5&q=${encodeURIComponent(
      query.trim()
    )}`;
    const res = await fetch(url, {
      headers: { 'User-Agent': 'ByahePulsePH/1.0' },
    });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const arr = await res.json();
    if (Array.isArray(arr) && arr.length > 0) {
      const remote: GeocodedPlace[] = arr
        .map((item: { display_name?: string; lat?: string; lon?: string }) => {
          const lat = parseFloat(item.lat ?? '');
          const lon = parseFloat(item.lon ?? '');
          const parts = String(item.display_name ?? query).split(',');
          return {
            name: (parts[0] ?? query).trim(),
            subtitle: parts.slice(1, 3).join(',').trim() || 'Philippines',
            latitude: lat,
            longitude: lon,
          };
        })
        .filter((p) => !Number.isNaN(p.latitude) && !Number.isNaN(p.longitude));

      const merged = [...localMatches];
      for (const r of remote) {
        if (!merged.some((m) => m.name.toLowerCase() === r.name.toLowerCase())) {
          merged.push(r);
        }
      }
      return merged.slice(0, 5);
    }
  } catch {
    // Graceful fallback
  }

  return localMatches;
}

function formatNativeAddress(addr: Location.LocationGeocodedAddress): {
  title: string;
  subtitle: string;
  full: string;
} {
  const streetLine = [addr.streetNumber, addr.street].filter(Boolean).join(' ').trim();
  const title = streetLine || addr.name || addr.district || addr.city || 'Pinned Location';
  const subParts = [addr.district, addr.city || addr.subregion, addr.region]
    .filter((v): v is string => Boolean(v) && v !== title);
  const subtitle = subParts.slice(0, 2).join(', ') || 'Philippines';
  const full = [title, ...subParts.slice(0, 2)].filter(Boolean).join(', ');
  return { title, subtitle, full };
}

/**
 * Reverse-geocodes any GPS coordinate using iOS Apple Maps / Android Google Maps
 * native geocoder (100% free, zero API key) to return an exact street + city label.
 */
export async function reverseGeocodeExactAddress(
  pt: LatLngPoint,
  isOffline: boolean
): Promise<string> {
  const fallback = `${pt.latitude.toFixed(4)}, ${pt.longitude.toFixed(4)}`;
  if (isOffline || Platform.OS === 'web') return fallback;
  try {
    const list = await Location.reverseGeocodeAsync({
      latitude: pt.latitude,
      longitude: pt.longitude,
    });
    if (list && list.length > 0) {
      return formatNativeAddress(list[0]).full;
    }
  } catch {
    // Graceful fallback when offline or geocoder unavailable
  }
  return fallback;
}

/**
 * Resolves an exact Philippine street/house address using Apple Maps (iOS) or
 * Google Maps (Android) native geocoder first, falling back to offline presets + OSM.
 */
export async function geocodeExactPhilippineAddress(
  query: string,
  isOffline: boolean
): Promise<GeocodedPlace | null> {
  const clean = query.trim();
  if (clean.length < 2) return null;

  // 1. Instant match if user typed one of our curated offline landmarks/streets
  const lower = clean.toLowerCase();
  const exactLocal = OFFLINE_PH_LANDMARKS.find(
    (p) => p.name.toLowerCase().includes(lower) || lower.includes(p.name.toLowerCase())
  );
  if (exactLocal) return exactLocal;

  // 2. Native Apple Maps (iOS) / Google Maps (Android) exact rooftop geocoder
  if (!isOffline && Platform.OS !== 'web') {
    try {
      const scopedQuery = lower.includes('philippines') ? clean : `${clean}, Philippines`;
      const results = await Location.geocodeAsync(scopedQuery);
      if (results && results.length > 0) {
        const hit = results[0];
        let title = clean;
        let subtitle = 'Exact Address · Philippines';
        try {
          const rev = await Location.reverseGeocodeAsync({
            latitude: hit.latitude,
            longitude: hit.longitude,
          });
          if (rev && rev.length > 0) {
            const fmt = formatNativeAddress(rev[0]);
            title = fmt.title;
            subtitle = fmt.subtitle;
          }
        } catch {
          // Keep user's exact query as title
        }
        return {
          name: title,
          subtitle,
          latitude: hit.latitude,
          longitude: hit.longitude,
        };
      }
    } catch {
      // Fall through to Nominatim
    }
  }

  // 3. Fallback to Nominatim / local list
  const fallbackList = await searchPhilippinePlaces(clean, isOffline);
  return fallbackList[0] ?? null;
}

/**
 * Official LTFRB Nov 2026 Air-Conditioned Bus fare (effective Sept 28, 2026):
 * - AC City Bus (NCR): ₱18.00 base (first 5 km) + ₱2.98/km
 * - AC Provincial Bus: ₱18.00 base (first 5 km) + ₱2.45/km
 * - Modern Jeepney: ₱17.00 base (first 4 km) + ₱2.40/km
 */
export function computeNov2026AcCityBusFare(km: number, isStudent: boolean): number {
  const reg = Math.max(18, Math.round(18 + Math.max(0, km - 5) * 2.98));
  return isStudent ? Math.round(reg * 0.8) : reg;
}

export function computeNov2026ProvincialAcBusFare(km: number, isStudent: boolean): number {
  const reg = Math.max(18, Math.round(18 + Math.max(0, km - 5) * 2.45));
  return isStudent ? Math.round(reg * 0.8) : reg;
}

/**
 * PH Motorcycle Taxi (Move It / Angkas / JoyRide) baseline estimate:
 * ₱50 base (first 2 km) + ₱12 per succeeding km (before rush-hour surge).
 */
export function computeMoveItFareEstimate(roadKm: number): number {
  return Math.max(50, Math.round(50 + Math.max(0, roadKm - 2) * 12));
}

interface RailStationRef {
  name: string;
  line: 'LRT-1' | 'MRT-3';
  lat: number;
  lng: number;
  fareFromPitx: number;
  etaFromPitx: number;
}

const NCR_LRT1_STATIONS: RailStationRef[] = [
  { name: 'LRT-1 EDSA Station', line: 'LRT-1', lat: 14.5388, lng: 121.0006, fareFromPitx: 22, etaFromPitx: 8 },
  { name: 'LRT-1 Gil Puyat (Buendia)', line: 'LRT-1', lat: 14.5541, lng: 120.9972, fareFromPitx: 26, etaFromPitx: 13 },
  { name: 'LRT-1 Vito Cruz', line: 'LRT-1', lat: 14.5635, lng: 120.9947, fareFromPitx: 28, etaFromPitx: 16 },
  { name: 'LRT-1 Pedro Gil', line: 'LRT-1', lat: 14.5766, lng: 120.9881, fareFromPitx: 30, etaFromPitx: 21 },
  { name: 'LRT-1 Central Terminal', line: 'LRT-1', lat: 14.5928, lng: 120.9816, fareFromPitx: 33, etaFromPitx: 27 },
  { name: 'LRT-1 Doroteo Jose', line: 'LRT-1', lat: 14.6054, lng: 120.9821, fareFromPitx: 35, etaFromPitx: 32 },
  { name: 'LRT-1 Tayuman Station', line: 'LRT-1', lat: 14.6167, lng: 120.9827, fareFromPitx: 36, etaFromPitx: 38 },
  { name: 'LRT-1 Blumentritt', line: 'LRT-1', lat: 14.6227, lng: 120.9829, fareFromPitx: 38, etaFromPitx: 40 },
  { name: 'LRT-1 Monumento', line: 'LRT-1', lat: 14.6543, lng: 120.9839, fareFromPitx: 44, etaFromPitx: 49 },
];

function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function findNearestLrt1Station(lat: number, lng: number): { station: RailStationRef; roadKm: number } {
  let best = NCR_LRT1_STATIONS[6]; // Tayuman default
  let bestDist = Infinity;
  for (const st of NCR_LRT1_STATIONS) {
    const d = haversineKm(lat, lng, st.lat, st.lng);
    if (d < bestDist) {
      bestDist = d;
      best = st;
    }
  }
  const roadKm = Math.max(0.6, Math.round(bestDist * 1.3 * 10) / 10);
  return { station: best, roadKm };
}

function makeOption(
  id: string,
  label: string,
  badge: string,
  usesRail: boolean,
  isRailClosed: boolean,
  steps: Omit<BoardingStep, 'stepNumber'>[]
): CommuteRouteOption {
  const numbered: BoardingStep[] = steps.map((s, i) => ({
    ...s,
    stepNumber: i + 1,
  }));
  return {
    id,
    label,
    badge,
    usesRail,
    isAvailableNow: !usesRail || !isRailClosed,
    totalEtaMins: numbered.reduce((sum, s) => sum + s.etaMins, 0),
    totalFarePhp: numbered.reduce((sum, s) => sum + s.farePhp, 0),
    steps: numbered,
  };
}

/**
 * Generates 2-3 researched multimodal Philippine commute options with per-step ETA,
 * exact gate/station transfers, walking times, and Nov 2026 LTFRB/DOTr/LRMC fares.
 */
export function buildMultiOptionCommuteRoutes(
  origin: LatLngPoint | null,
  dest: GeocodedPlace,
  roadDistanceKm: number,
  isStudent: boolean,
  isRailClosed: boolean
): CommuteRouteOption[] {
  const text = `${dest.name} ${dest.subtitle}`.toLowerCase();
  const fareTag = isStudent ? 'Student -20%' : 'Regular';
  const disc = (reg: number) => (isStudent ? Math.round(reg * 0.8) : reg);
  const km = roadDistanceKm > 0 ? roadDistanceKm : 18;

  // Origin region detection from live GPS
  const originInCaviteCity =
    origin !== null &&
    origin.latitude >= 14.43 &&
    origin.latitude <= 14.505 &&
    origin.longitude >= 120.84 &&
    origin.longitude <= 120.93;

  // Western & Coastal Cavite Baby Bus zone: Cavite City, Noveleta, Kawit, Rosario, Tanza, Naic, Maragondon, Ternate, SM Bacoor, Zapote
  const originInWesternCaviteBabyBusZone =
    origin !== null &&
    origin.latitude >= 14.24 &&
    origin.latitude <= 14.505 &&
    origin.longitude >= 120.70 &&
    origin.longitude <= 120.985;

  const originInCaviteSouth =
    !originInCaviteCity &&
    origin !== null &&
    origin.latitude >= 14.10 &&
    origin.latitude <= 14.47 &&
    origin.longitude >= 120.85 &&
    origin.longitude <= 121.01;

  const destIsOneAyala =
    text.includes('one ayala') || text.includes('ayala') || text.includes('makati');
  const destIsBgc =
    text.includes('bgc') || text.includes('market') || text.includes('high street') || text.includes('bonifacio');
  const destIsCubao = text.includes('cubao') || text.includes('araneta');
  const destIsTayumanOrManila =
    text.includes('tayuman') || text.includes('ust') || text.includes('españa') || text.includes('quiapo') || text.includes('manila');
  const destIsPitx = text.includes('pitx') || text.includes('parañaque integrated');
  const destIsCaviteCity =
    text.includes('cavite city') || text.includes('sangley') || text.includes('dalahican');
  const destIsMaragondonTernate =
    text.includes('maragondon') || text.includes('ternate');
  const destIsCaviteBabyBusStop =
    destIsCaviteCity ||
    destIsMaragondonTernate ||
    text.includes('sm bacoor') ||
    text.includes('st. dominic') ||
    text.includes('talaba') ||
    text.includes('bacoor') ||
    text.includes('zapote') ||
    text.includes('noveleta') ||
    text.includes('kawit') ||
    text.includes('binakayan') ||
    text.includes('rosario') ||
    text.includes('epza') ||
    text.includes('tanza') ||
    text.includes('naic');

  // Helper: Cavite -> PITX first leg (when starting in Cavite City or Imus/Bacoor/Dasma)
  const caviteToPitxStep = (): Omit<BoardingStep, 'stepNumber'> | null => {
    if (originInCaviteCity) {
      return {
        mode: 'bus',
        title: 'Saulog AC Bus: Cavite City → PITX',
        detail: `Via Noveleta · Kawit · CAVITEX → PITX Arrival Bay (Nov 2026: ₱84 Reg · ${fareTag}).`,
        etaMins: 50,
        farePhp: disc(84),
      };
    }
    if (originInCaviteSouth) {
      return {
        mode: 'bus',
        title: 'Aguinaldo Hwy AC Bus → PITX',
        detail: `Via Bacoor · CAVITEX → PITX Arrival Bay (Nov 2026: ₱60 Reg · ${fareTag}).`,
        etaMins: 42,
        farePhp: disc(60),
      };
    }
    return null;
  };

  // 1. ANYWHERE (Cavite City / Imus / PITX / South) -> ONE AYALA or BGC
  if (destIsOneAyala || destIsBgc) {
    const firstLeg = caviteToPitxStep();
    const bgcTail: Omit<BoardingStep, 'stepNumber'>[] = destIsBgc
      ? [
          {
            mode: 'walk',
            title: 'Walk to BGC Bus Terminal',
            detail: 'Cross from One Ayala to McKinley Exchange Corporate Center (beside Jollibee).',
            etaMins: 4,
            farePhp: 0,
          },
          {
            mode: 'bus',
            title: 'BGC Bus East Express → Market! Market!',
            detail: 'Cashless Beep Card / GCash flat ₱13 fare.',
            etaMins: 18,
            farePhp: 13,
          },
        ]
      : [];

    const opt1Steps: Omit<BoardingStep, 'stepNumber'>[] = [
      ...(firstLeg ? [firstLeg] : []),
      {
        mode: 'bus',
        title: 'EDSA Carousel: PITX Gate 10 → One Ayala',
        detail: `PITX Ground Floor (1F) Gate 10 · 24/7 dedicated busway direct to One Ayala Bus Bay (₱24 Reg · ${fareTag}).`,
        etaMins: 35,
        farePhp: disc(24),
      },
      ...bgcTail,
    ];

    const opt2Steps: Omit<BoardingStep, 'stepNumber'>[] = [
      ...(firstLeg ? [firstLeg] : []),
      {
        mode: 'walk',
        title: 'Walk to LRT-1 Asia World (PITX)',
        detail: 'Follow indoor 2F/3F skybridge signs from PITX terminal to LRT-1 concourse.',
        etaMins: 4,
        farePhp: 0,
      },
      {
        mode: 'rail',
        title: 'LRT-1: Asia World → EDSA Station',
        detail: '4 stops northbound (MIA Rd · Redemptorist · Baclaran · EDSA) · ₱22 Beep / ₱25 SJT.',
        etaMins: 8,
        farePhp: disc(22),
      },
      {
        mode: 'walk',
        title: 'Footbridge Walk: LRT-1 EDSA → MRT-3 Taft',
        detail: 'Tap out of LRT-1, cross covered elevated walkway to MRT-3 Taft Ave turnstiles.',
        etaMins: 6,
        farePhp: 0,
      },
      {
        mode: 'rail',
        title: 'MRT-3: Taft Ave → Ayala (One Ayala)',
        detail: 'Northbound (Magallanes → Ayala) · Direct footbridge into One Ayala · DOTr 50% off (₱6).',
        etaMins: 8,
        farePhp: 6,
      },
      ...bgcTail,
    ];

    const options: CommuteRouteOption[] = [
      makeOption(
        'bus-carousel',
        firstLeg ? 'Bus + Carousel' : 'EDSA Carousel',
        '24/7 DIRECT',
        false,
        isRailClosed,
        opt1Steps
      ),
      makeOption(
        'lrt-mrt-rail',
        'LRT-1 + MRT-3',
        'TRAFFIC-PROOF',
        true,
        isRailClosed,
        opt2Steps
      ),
    ];

    if (originInCaviteSouth) {
      options.push(
        makeOption(
          'p2p-express',
          'P2P Express',
          'ONE-SEAT',
          false,
          isRailClosed,
          [
            {
              mode: 'bus',
              title: 'MetroExpress P2P → One Ayala',
              detail: `The District Imus / SOMO Bacoor via CAVITEX & Skyway (Weekday 5:30 AM–9:30 PM · ₱150 Reg · ${fareTag}).`,
              etaMins: 65,
              farePhp: disc(150),
            },
            ...bgcTail,
          ]
        )
      );
    } else if (originInCaviteCity) {
      options.push(
        makeOption(
          'babybus-zapote-carousel',
          'Baby Bus + Carousel',
          'BUDGET · 24/7',
          false,
          isRailClosed,
          [
            {
              mode: 'bus',
              title: 'Cavite Baby Bus: Cavite City → Zapote Kabila / SM Bacoor',
              detail: `Via Noveleta · Kawit · Binakayan (₱45 Reg · ${fareTag}). Turns around at Zapote/SM Bacoor — press roof buzzer & pay driver on drop-off.`,
              etaMins: 42,
              farePhp: disc(45),
            },
            {
              mode: 'jeep',
              title: 'Baclaran / PITX Transfer from Zapote / SM Bacoor',
              detail: `Board Baclaran jeep or Coastal bus along Zapote / St. Dominic (₱20 Reg · ${fareTag}).`,
              etaMins: 22,
              farePhp: disc(20),
            },
            {
              mode: 'bus',
              title: 'EDSA Carousel: Roxas Blvd / Taft → One Ayala',
              detail: `24/7 EDSA Busway northbound to One Ayala Bus Bay (₱18 Reg · ${fareTag}).`,
              etaMins: 26,
              farePhp: disc(18),
            },
            ...bgcTail,
          ]
        )
      );
    } else {
      options.push(
        makeOption(
          'lrt-buendia-jeep',
          'LRT-1 + Jeep',
          'ALTERNATIVE',
          true,
          isRailClosed,
          [
            ...(firstLeg ? [firstLeg] : []),
            {
              mode: 'rail',
              title: 'LRT-1: Asia World → Gil Puyat (Buendia)',
              detail: '6 stops northbound · Exit eastbound toward Buendia Ave.',
              etaMins: 13,
              farePhp: disc(26),
            },
            {
              mode: 'jeep',
              title: 'Modern Jeep: Buendia → Ayala Ave',
              detail: `Guadalupe / Bel-Air / Washington signboard to One Ayala (Nov 2026: ₱17 Reg · ${fareTag}).`,
              etaMins: 22,
              farePhp: disc(17),
            },
            ...bgcTail,
          ]
        )
      );
    }

    return options;
  }

  const destIsIndangOrTrece =
    text.includes('indang') ||
    text.includes('cvsu') ||
    text.includes('trece') ||
    text.includes('tejero') ||
    text.includes('general trias') ||
    text.includes('gen trias') ||
    text.includes('manggahan');

  const originInCaviteProvince =
    origin !== null &&
    origin.latitude >= 14.08 &&
    origin.latitude <= 14.505 &&
    origin.longitude >= 120.70 &&
    origin.longitude <= 121.05;

  // 1A. INTRA-CAVITE: CAVITE CITY / COASTAL CAVITE -> INDANG (CvSU) / TRECE MARTIRES / GENERAL TRIAS (Jeeps + Baby Bus — NEVER detours to PITX!)
  if (originInCaviteProvince && destIsIndangOrTrece) {
    const goesToIndang = text.includes('indang') || text.includes('cvsu');
    const goesToTrece = goesToIndang || text.includes('trece');

    const opt1Steps: Omit<BoardingStep, 'stepNumber'>[] = [
      {
        mode: 'bus',
        title: 'Baby Bus or Jeep: Cavite City → Tejero / SM Rosario',
        detail: `Board "Rosario / Tejero" Baby Bus or traditional jeep via Noveleta (₱25 Reg · ${fareTag}). Press roof buzzer & pay driver on drop-off.`,
        etaMins: 25,
        farePhp: disc(25),
      },
      ...(goesToTrece
        ? [
            {
              mode: 'jeep' as const,
              title: 'Jeep / Modern PUV: Tejero → Trece Martires',
              detail: `Transfer at Tejero Crossing to "Trece Martires / SM Trece" jeep via Tanza–Trece Rd (₱40 Reg · ${fareTag}).`,
              etaMins: 38,
              farePhp: disc(40),
            },
          ]
        : []),
      ...(goesToIndang
        ? [
            {
              mode: 'jeep' as const,
              title: 'Jeep: Trece Martires → Indang / CvSU Main',
              detail: `Board "Indang / CvSU" jeep at Trece Public Market / SM Trece terminal (₱25 Reg · ${fareTag}).`,
              etaMins: 25,
              farePhp: disc(25),
            },
          ]
        : []),
    ];

    const opt2Steps: Omit<BoardingStep, 'stepNumber'>[] = [
      {
        mode: 'jeep',
        title: 'Traditional Jeep: Cavite City → Tejero Crossing',
        detail: `Via Noveleta · Drop off at Tejero intersection (₱25 Reg · ${fareTag}).`,
        etaMins: 25,
        farePhp: disc(25),
      },
      {
        mode: 'jeep',
        title: 'Jeep: Tejero → General Trias / Manggahan',
        detail: `Via Gen. Trias Town Proper along Governor's Dr (₱30 Reg · ${fareTag}).`,
        etaMins: 30,
        farePhp: disc(30),
      },
      ...(goesToIndang
        ? [
            {
              mode: 'jeep' as const,
              title: 'Jeep / Bus: Manggahan → Trece → Indang / CvSU',
              detail: `Board Indang / CvSU bound jeep or bus along Trece–Indang Rd (₱35 Reg · ${fareTag}).`,
              etaMins: 35,
              farePhp: disc(35),
            },
          ]
        : []),
    ];

    return [
      makeOption('cavite-indang-babybus-jeep', 'Baby Bus + Jeeps', 'STANDARD · DIRECT', false, isRailClosed, opt1Steps),
      makeOption('cavite-indang-gentri-jeeps', 'All-Jeep via GenTri', 'ALTERNATIVE', false, isRailClosed, opt2Steps),
    ];
  }

  // 1B. FULL WESTERN & COASTAL CAVITE BABY BUS NETWORK
  // Covers ANY trip between Cavite City, Noveleta, Kawit/Binakayan, Rosario/EPZA, Tanza, Naic, Maragondon/Ternate, SM Bacoor, St. Dominic, & Zapote Kabila!
  if (originInWesternCaviteBabyBusZone && destIsCaviteBabyBusStop && !destIsPitx) {
    const babyBusReg = Math.max(15, Math.min(62, Math.round(15 + Math.max(0, km - 4) * 1.95)));
    const babyBusEta = Math.max(14, Math.round(km * 2.5));

    if (destIsMaragondonTernate) {
      return [
        makeOption('cavite-babybus-naic-feeder', 'Baby Bus + Naic Jeep', 'LOCAL · COASTAL', false, isRailClosed, [
          {
            mode: 'bus',
            title: 'Cavite Baby Bus → Naic Public Market ("Baby Bus Alley")',
            detail: `Via Noveleta · Rosario · Tanza (₱${babyBusReg} Reg · ${fareTag}). Press roof buzzer & pay driver upon alighting.`,
            etaMins: babyBusEta,
            farePhp: disc(babyBusReg),
          },
          {
            mode: 'jeep',
            title: `Local Jeep → ${dest.name}`,
            detail: `Board Maragondon / Ternate jeep at Naic Public Market (₱22 Reg · ${fareTag}).`,
            etaMins: 22,
            farePhp: disc(22),
          },
        ]),
        makeOption('cavite-bus-alt', 'Provincial AC Bus', 'AIRCON ALT', false, isRailClosed, [
          {
            mode: 'bus',
            title: `Naic / Ternate Provincial Bus → ${dest.name}`,
            detail: `Via Centennial Hwy · Tanza · Naic (Nov 2026: ₱${Math.round(babyBusReg * 1.25)} Reg · ${fareTag}).`,
            etaMins: babyBusEta + 10,
            farePhp: disc(Math.round(babyBusReg * 1.25)),
          },
        ]),
      ];
    }

    return [
      makeOption('cavite-babybus-direct', 'Baby Bus Direct', 'LOCAL · 1-RIDE', false, isRailClosed, [
        {
          mode: 'bus',
          title: `Cavite Baby Bus → ${dest.name}`,
          detail: `Coastal/Centennial/Tirona Hwy (₱${babyBusReg} Reg · ${fareTag} · ₱15 min). Press roof buzzer & pay driver upon alighting ("bayad pagbaba").`,
          etaMins: babyBusEta,
          farePhp: disc(babyBusReg),
        },
        {
          mode: 'walk',
          title: `Alight at ${dest.name}`,
          detail: 'Flag-down drop-off directly along the highway.',
          etaMins: 2,
          farePhp: 0,
        },
      ]),
      makeOption('cavite-local-jeep-hop', 'Local Jeep + Baby Bus', 'SHORT HOP', false, isRailClosed, [
        {
          mode: 'jeep',
          title: 'Local Town Jeep → Highway Junction',
          detail: `Feeder jeep to Noveleta / Rosario / SM Bacoor junction (Nov 2026: ₱14 Reg · ${fareTag}).`,
          etaMins: 12,
          farePhp: disc(14),
        },
        {
          mode: 'bus',
          title: `Baby Bus → ${dest.name}`,
          detail: `Catch passing Baby Bus along main Cavite highway (₱${Math.max(15, babyBusReg - 8)} Reg · ${fareTag}).`,
          etaMins: Math.max(12, babyBusEta - 8),
          farePhp: disc(Math.max(15, babyBusReg - 8)),
        },
      ]),
    ];
  }

  // 1C. CAVITE -> LAGUNA / NUVALI / STA. ROSA / BALIBAGO / CALAMBA (Via Pala-Pala SM Dasma or Alabang — NEVER detours to PITX!)
  const destIsLagunaOrNuvali =
    text.includes('nuvali') ||
    text.includes('solenad') ||
    text.includes('sta. rosa') ||
    text.includes('santa rosa') ||
    text.includes('balibago') ||
    text.includes('calamba') ||
    text.includes('laguna') ||
    text.includes('los baños') ||
    text.includes('uplb') ||
    text.includes('biñan') ||
    text.includes('binan');

  if (originInCaviteProvince && destIsLagunaOrNuvali) {
    const isNuvali = text.includes('nuvali') || text.includes('solenad');
    const isCalambaOrBeyond = text.includes('calamba') || text.includes('los baños') || text.includes('uplb');
    return [
      makeOption('cavite-nuvali-palapala', 'Via Pala-Pala', 'DIRECT · NO PITX', false, isRailClosed, [
        {
          mode: 'bus',
          title: 'Baby Bus / Jeep: Cavite → Pala-Pala (SM Dasma)',
          detail: `Take Baby Bus to SM Bacoor/Imus then Aguinaldo Hwy bus/jeep to SM City Dasmariñas / Robinsons Pala-Pala (₱50 Reg · ${fareTag}).`,
          etaMins: 55,
          farePhp: disc(50),
        },
        {
          mode: 'jeep',
          title: 'UV Express / Van: Pala-Pala → Balibago Complex (Sta. Rosa)',
          detail: `Board "Sta. Rosa / Balibago Complex" UV Express at Robinsons/SM Pala-Pala via Governor's Dr (₱75 Reg · ${fareTag}).`,
          etaMins: 50,
          farePhp: disc(75),
        },
        ...(isNuvali
          ? [
              {
                mode: 'jeep' as const,
                title: 'Modern Jeep / Trike: Balibago Complex → Nuvali (Solenad)',
                detail: `Board Nuvali Metro Comet modern jeep or green trike at Balibago Complex (₱25 Reg · ${fareTag}).`,
                etaMins: 18,
                farePhp: disc(25),
              },
            ]
          : isCalambaOrBeyond
          ? [
              {
                mode: 'jeep' as const,
                title: `Jeep / Bus: Balibago Complex → ${dest.name}`,
                detail: `Southbound Calamba Crossing / UPLB jeep along National Hwy (₱30 Reg · ${fareTag}).`,
                etaMins: 28,
                farePhp: disc(30),
              },
            ]
          : []),
      ]),
      makeOption('cavite-nuvali-alabang', 'Via Alabang VTX', 'EXPRESSWAY ALT', false, isRailClosed, [
        {
          mode: 'bus',
          title: 'Baby Bus / UV: Cavite → Alabang VTX (South Station)',
          detail: `Via Zapote / Daang Hari / Alabang–Zapote Rd (₱65 Reg · ${fareTag}).`,
          etaMins: 60,
          farePhp: disc(65),
        },
        {
          mode: 'bus',
          title: 'SLEX Bus / UV: Alabang VTX → Balibago Complex',
          detail: `Direct SLEX express to Sta. Rosa Balibago Complex (₱65 Reg · ${fareTag}).`,
          etaMins: 35,
          farePhp: disc(65),
        },
        ...(isNuvali
          ? [
              {
                mode: 'jeep' as const,
                title: 'Modern Jeep / Trike: Balibago → Nuvali (Solenad)',
                detail: `Direct drop-off at Solenad / Nuvali (₱25 Reg · ${fareTag}).`,
                etaMins: 18,
                farePhp: disc(25),
              },
            ]
          : []),
      ]),
    ];
  }

  // 2. CAVITE CITY <-> PITX DIRECT
  if (destIsCaviteCity || (originInCaviteCity && destIsPitx)) {
    return [
      makeOption('saulog-direct', 'Saulog Direct', 'FASTEST · 1-TRIP', false, isRailClosed, [
        {
          mode: 'bus',
          title: 'Saulog AC Bus: Cavite City ↔ PITX',
          detail: `Direct 1-Trip via Noveleta · Kawit · CAVITEX ↔ PITX Gate 2/6 (Nov 2026: ₱84 Reg · ${fareTag}).`,
          etaMins: 50,
          farePhp: disc(84),
        },
        {
          mode: 'walk',
          title: `Alight at ${dest.name}`,
          detail: 'Single direct ride — zero transfers needed.',
          etaMins: 2,
          farePhp: 0,
        },
      ]),
      makeOption('baby-bus-transfer', 'Baby Bus + Bus', 'BUDGET · 24/7', false, isRailClosed, [
        {
          mode: 'bus',
          title: 'Cavite Baby Bus: Cavite City ↔ SM Bacoor / Zapote',
          detail: `Via Noveleta · Kawit · Binakayan (₱40 Reg · ${fareTag}). Pay driver/conductor upon alighting.`,
          etaMins: 38,
          farePhp: disc(40),
        },
        {
          mode: 'bus',
          title: 'Coastal / CAVITEX Bus → PITX',
          detail: `Board northbound bus along SM Bacoor / Zapote (₱28 Reg · ${fareTag}).`,
          etaMins: 26,
          farePhp: disc(28),
        },
      ]),
    ];
  }

  // 3. TO CUBAO (Araneta Center)
  if (destIsCubao) {
    const firstLeg = caviteToPitxStep();
    return [
      makeOption('cubao-rail', 'LRT-1 + MRT-3', 'FASTEST · RAIL', true, isRailClosed, [
        ...(firstLeg ? [firstLeg] : []),
        {
          mode: 'rail',
          title: 'LRT-1: Asia World (PITX) → EDSA Station',
          detail: '4 stops northbound · ₱22 Beep / ₱25 SJT.',
          etaMins: 8,
          farePhp: disc(22),
        },
        {
          mode: 'walk',
          title: 'Footbridge Walk: LRT-1 EDSA → MRT-3 Taft',
          detail: 'Covered elevated walkway between LRT-1 EDSA and MRT-3 Taft Ave.',
          etaMins: 6,
          farePhp: 0,
        },
        {
          mode: 'rail',
          title: 'MRT-3: Taft Ave → Araneta-Cubao',
          detail: 'Northbound 8 stops · DOTr 50% off (₱12 flat).',
          etaMins: 25,
          farePhp: 12,
        },
      ]),
      makeOption('cubao-carousel', 'EDSA Carousel', '24/7 ONE-SEAT', false, isRailClosed, [
        ...(firstLeg ? [firstLeg] : []),
        {
          mode: 'bus',
          title: 'EDSA Carousel: PITX Gate 10 → Cubao Main Ave',
          detail: `24/7 dedicated busway along EDSA (Nov 2026: ₱78 Reg · ${fareTag}).`,
          etaMins: 75,
          farePhp: disc(78),
        },
      ]),
    ];
  }

  // 4. TO TAYUMAN / SAMPALOC / KUNDIMAN / UST / QUIAPO / MANILA (with Smart LRT-1 + Move It MC Taxi Hybrid!)
  const destIsKundimanOrSampaloc =
    text.includes('kundiman') || text.includes('sampaloc') || text.includes('laong laan') || text.includes('dapitan');

  if (destIsKundimanOrSampaloc || destIsTayumanOrManila) {
    const firstLeg = caviteToPitxStep();
    const nearest = destIsKundimanOrSampaloc
      ? { station: NCR_LRT1_STATIONS[6], roadKm: 2.2 } // LRT-1 Tayuman -> Kundiman/Sampaloc (~2.2 km)
      : findNearestLrt1Station(dest.latitude, dest.longitude);
    const mcFare = computeMoveItFareEstimate(nearest.roadKm);
    const mcEta = Math.max(6, Math.round(nearest.roadKm * 3.5 + 3));

    const options: CommuteRouteOption[] = [
      makeOption('lrt1-moveit', 'LRT-1 + Move It', 'FASTEST · DOOR-TO-DOOR', true, isRailClosed, [
        ...(firstLeg ? [firstLeg] : []),
        {
          mode: 'rail',
          title: `LRT-1: Asia World (PITX) → ${nearest.station.name}`,
          detail: `Elevated rail bypassing Taft traffic (₱${nearest.station.fareFromPitx} Beep / ₱${nearest.station.fareFromPitx + 4} SJT).`,
          etaMins: nearest.station.etaFromPitx,
          farePhp: disc(nearest.station.fareFromPitx),
        },
        {
          mode: 'mc_taxi',
          title: `Move It / MC Taxi → ${dest.name}`,
          detail: `Book Move It / Angkas from ${nearest.station.name} exit (~${nearest.roadKm} km · Est. ₱${mcFare} before surge).`,
          etaMins: mcEta,
          farePhp: mcFare,
        },
      ]),
      makeOption('lrt1-jeep', 'LRT-1 + Jeep', 'BUDGET · RAIL', true, isRailClosed, [
        ...(firstLeg ? [firstLeg] : []),
        {
          mode: 'rail',
          title: `LRT-1: Asia World (PITX) → ${nearest.station.name}`,
          detail: `15 stops northbound along Taft & Rizal Ave (₱${nearest.station.fareFromPitx} Beep).`,
          etaMins: nearest.station.etaFromPitx,
          farePhp: disc(nearest.station.fareFromPitx),
        },
        {
          mode: 'jeep',
          title: `Local Jeep → ${dest.name}`,
          detail: `Tayuman / España / Lardizabal jeepney (Nov 2026: ₱14 Reg · ${fareTag}).`,
          etaMins: 15,
          farePhp: disc(14),
        },
      ]),
      makeOption('taft-bus-247', '24/7 Bus + Move It', '24/7 NIGHT-SAFE', false, isRailClosed, [
        ...(firstLeg ? [firstLeg] : []),
        {
          mode: 'bus',
          title: 'PITX Gate 9 AC Bus → España / Quiapo',
          detail: `SM Fairview / Sapang Palay bus via Macapagal & Taft Ave (₱28 Reg · ${fareTag}).`,
          etaMins: 65,
          farePhp: disc(28),
        },
        {
          mode: 'mc_taxi',
          title: `Short Move It / Walk → ${dest.name}`,
          detail: '24/7 door-to-door hop from España / Rizal Ave drop-off (Est. ₱50 base).',
          etaMins: 7,
          farePhp: 50,
        },
      ]),
    ];
    return options;
  }

  // 5. NCR -> CAVITE (SM Bacoor / Imus / Dasma / Tagaytay) — ONLY when origin is outside Cavite!
  if (
    !originInCaviteProvince &&
    (text.includes('bacoor') ||
      text.includes('imus') ||
      text.includes('dasma') ||
      text.includes('cavite') ||
      text.includes('tagaytay') ||
      text.includes('indang') ||
      text.includes('trece'))
  ) {
    const regBus = text.includes('tagaytay')
      ? 110
      : text.includes('dasma')
      ? 78
      : text.includes('bacoor')
      ? 48
      : 60;
    const busEta = text.includes('tagaytay') ? 95 : text.includes('dasma') ? 65 : text.includes('bacoor') ? 32 : 45;

    return [
      makeOption('lrt-pitx-cavite', 'LRT-1 + PITX Bus', 'FASTEST · RAIL', true, isRailClosed, [
        {
          mode: 'rail',
          title: 'LRT-1 Southbound → Asia World (PITX)',
          detail: 'Elevated rail bypassing Taft/Baclaran traffic (₱36 Beep / ₱40 SJT).',
          etaMins: 32,
          farePhp: disc(36),
        },
        {
          mode: 'bus',
          title: 'PITX 2F Gate 1/2 Provincial AC Bus',
          detail: `Via CAVITEX & Aguinaldo Hwy → ${dest.name} (Nov 2026: ₱${regBus} Reg · ${fareTag}).`,
          etaMins: busEta,
          farePhp: disc(regBus),
        },
        {
          mode: 'jeep',
          title: 'Optional Last-Mile Modern Jeep',
          detail: `Local stop drop-off (Nov 2026 base: ₱17 Reg · ${fareTag}).`,
          etaMins: 8,
          farePhp: disc(17),
        },
      ]),
      makeOption('carousel-pitx-cavite', '24/7 Bus + PITX', '24/7 NIGHT-SAFE', false, isRailClosed, [
        {
          mode: 'bus',
          title: '24/7 EDSA Carousel / Taft AC Bus → PITX',
          detail: `Nov 2026 AC City Bus (₱18 base + ₱2.98/km · ${fareTag}).`,
          etaMins: 48,
          farePhp: computeNov2026AcCityBusFare(11, isStudent),
        },
        {
          mode: 'bus',
          title: 'PITX 2F Gate 1/2 Provincial AC Bus',
          detail: `Via CAVITEX & Aguinaldo Hwy → ${dest.name} (Nov 2026: ₱${regBus} Reg · ${fareTag}).`,
          etaMins: busEta,
          farePhp: disc(regBus),
        },
      ]),
    ];
  }

  // 5B. RIZAL (Region IV-A: Antipolo / Masinag / Cainta / Taytay / San Mateo / Montalban)
  if (
    text.includes('antipolo') ||
    text.includes('masinag') ||
    text.includes('cainta') ||
    text.includes('taytay') ||
    text.includes('angono') ||
    text.includes('binangonan') ||
    text.includes('san mateo') ||
    text.includes('montalban') ||
    text.includes('rodriguez') ||
    text.includes('rizal')
  ) {
    const firstLeg = caviteToPitxStep();
    return [
      makeOption('rizal-lrt2', 'LRT-2 + Jeep', 'FASTEST · RAIL', true, isRailClosed, [
        ...(firstLeg ? [firstLeg] : []),
        {
          mode: 'rail',
          title: 'LRT-2 Eastbound → Antipolo (Masinag) Station',
          detail: 'Board at Recto / Cubao LRT-2 · Bypasses Marcos Hwy traffic (₱30–₱35).',
          etaMins: 26,
          farePhp: disc(35),
        },
        {
          mode: 'jeep',
          title: `Modern Jeep / E-Bus → ${dest.name}`,
          detail: `From Masinag / SM Masinag terminal to ${dest.name} (Nov 2026: ₱22 Reg · ${fareTag}).`,
          etaMins: 20,
          farePhp: disc(22),
        },
      ]),
      makeOption('rizal-ortigas-bus', '24/7 Ortigas / Cubao Bus', '24/7 DIRECT', false, isRailClosed, [
        ...(firstLeg ? [firstLeg] : []),
        {
          mode: 'bus',
          title: `RRCG / G-Liner AC Bus or UV → ${dest.name}`,
          detail: `Via Ortigas Ave Ext / Marcos Hwy from Cubao / Quiapo / Robinsons Galleria (₱45 Reg · ${fareTag}).`,
          etaMins: 58,
          farePhp: disc(45),
        },
      ]),
    ];
  }

  // 6. REGION III (Central Luzon: Bulacan, Pampanga/Clark/Dau, Bataan, Tarlac, Nueva Ecija, Zambales/Subic, Aurora/Baler) & BAGUIO
  if (
    text.includes('baguio') ||
    text.includes('tarlac') ||
    text.includes('clark') ||
    text.includes('dau') ||
    text.includes('san fernando') ||
    text.includes('angeles') ||
    text.includes('pampanga') ||
    text.includes('subic') ||
    text.includes('olongapo') ||
    text.includes('zambales') ||
    text.includes('bataan') ||
    text.includes('balanga') ||
    text.includes('mariveles') ||
    text.includes('cabanatuan') ||
    text.includes('nueva ecija') ||
    text.includes('baler') ||
    text.includes('aurora') ||
    text.includes('bulacan') ||
    text.includes('malolos') ||
    text.includes('baliuag') ||
    text.includes('marilao') ||
    text.includes('meycauayan') ||
    text.includes('sjdm')
  ) {
    const firstLeg = caviteToPitxStep();
    const hub =
      text.includes('baguio') || text.includes('cabanatuan') || text.includes('subic') || text.includes('bataan') || text.includes('balanga') || text.includes('baler')
        ? 'Araneta Cubao / Pasay / PITX North Express'
        : 'SM North EDSA / Monumento / Cubao NLEX Bay';
    const reg2 = text.includes('baguio')
      ? 580
      : text.includes('baler') || text.includes('aurora')
      ? 620
      : text.includes('subic') || text.includes('olongapo') || text.includes('zambales')
      ? 295
      : text.includes('bataan') || text.includes('balanga') || text.includes('mariveles')
      ? 280
      : text.includes('cabanatuan') || text.includes('nueva ecija')
      ? 285
      : text.includes('tarlac')
      ? 245
      : text.includes('malolos') || text.includes('bulacan') || text.includes('baliuag') || text.includes('sjdm')
      ? 110
      : 165;
    const busEta = text.includes('baguio')
      ? 270
      : text.includes('baler') || text.includes('aurora')
      ? 310
      : text.includes('subic') || text.includes('olongapo')
      ? 165
      : text.includes('bataan') || text.includes('balanga')
      ? 160
      : text.includes('cabanatuan')
      ? 150
      : text.includes('bulacan') || text.includes('malolos')
      ? 65
      : 105;
    const operator =
      text.includes('bataan') || text.includes('balanga') || text.includes('baler')
        ? 'Genesis / Bataan Transit'
        : text.includes('bulacan') || text.includes('malolos') || text.includes('baliuag')
        ? 'Baliwag Transit / First North Luzon'
        : 'Victory Liner / Solid North / Five Star';

    return [
      makeOption('north-rail-bus', 'MRT-3/LRT-1 + NLEX Bus', 'FASTEST', true, isRailClosed, [
        ...(firstLeg ? [firstLeg] : []),
        {
          mode: 'rail',
          title: `MRT-3 / LRT-1 → ${hub}`,
          detail: 'Bypass EDSA/Taft traffic before NLEX departure (₱14 MRT-3 / ₱36 LRT-1).',
          etaMins: 26,
          farePhp: 14,
        },
        {
          mode: 'bus',
          title: `NLEX / SCTEX / TPLEX AC Bus → ${dest.name}`,
          detail: `24/7 ${operator} (Nov 2026: ₱${reg2} Reg · ${fareTag}).`,
          etaMins: busEta,
          farePhp: disc(reg2),
        },
      ]),
      makeOption('north-carousel-bus', '24/7 Carousel + NLEX Bus', '24/7 NIGHT-SAFE', false, isRailClosed, [
        ...(firstLeg ? [firstLeg] : []),
        {
          mode: 'bus',
          title: `24/7 EDSA Carousel → ${hub}`,
          detail: 'Dedicated EDSA busway operating 24/7.',
          etaMins: 42,
          farePhp: computeNov2026AcCityBusFare(10, isStudent),
        },
        {
          mode: 'bus',
          title: `NLEX / SCTEX / TPLEX AC Bus → ${dest.name}`,
          detail: `24/7 ${operator} (Nov 2026: ₱${reg2} Reg · ${fareTag}).`,
          etaMins: busEta,
          farePhp: disc(reg2),
        },
      ]),
    ];
  }

  // 7. NCR -> LAGUNA / BATANGAS / LUCENA
  if (
    text.includes('batangas') ||
    text.includes('lipa') ||
    text.includes('lucena') ||
    text.includes('quezon') ||
    text.includes('calamba') ||
    text.includes('laguna')
  ) {
    const reg2 = text.includes('lucena')
      ? 340
      : text.includes('batangas')
      ? 260
      : text.includes('lipa')
      ? 195
      : 135;
    const busEta = text.includes('lucena') ? 195 : text.includes('batangas') ? 130 : text.includes('lipa') ? 95 : 70;

    return [
      makeOption('south-rail-bus', 'Rail + SLEX Bus', 'FASTEST', true, isRailClosed, [
        {
          mode: 'rail',
          title: 'MRT-3 / LRT-1 → Buendia / One Ayala',
          detail: 'Avoid EDSA/Taft congestion before boarding SLEX express.',
          etaMins: 22,
          farePhp: 14,
        },
        {
          mode: 'bus',
          title: 'SLEX / STAR Provincial AC Bus',
          detail: `24/7 ALPS / JAC Liner / JAM / DLTB (Nov 2026: ₱${reg2} Reg · ${fareTag}).`,
          etaMins: busEta,
          farePhp: disc(reg2),
        },
      ]),
      makeOption('south-carousel-bus', '24/7 Carousel + Bus', '24/7 NIGHT-SAFE', false, isRailClosed, [
        {
          mode: 'bus',
          title: '24/7 EDSA Carousel → One Ayala / PITX',
          detail: 'Operating 24/7 along EDSA median busway.',
          etaMins: 38,
          farePhp: computeNov2026AcCityBusFare(10, isStudent),
        },
        {
          mode: 'bus',
          title: 'SLEX / STAR Provincial AC Bus',
          detail: `24/7 ALPS / JAC Liner / JAM / DLTB (Nov 2026: ₱${reg2} Reg · ${fareTag}).`,
          etaMins: busEta,
          farePhp: disc(reg2),
        },
      ]),
    ];
  }

  // 8. GENERAL FALLBACK: ANY PHILIPPINE STREET ADDRESS (Smart Nearest LRT-1 + Move It in NCR!)
  const destInNcr =
    dest.latitude >= 14.48 &&
    dest.latitude <= 14.72 &&
    dest.longitude >= 120.94 &&
    dest.longitude <= 121.12;
  const isProvincial = km > 35;
  const regEstimated = isProvincial
    ? Math.max(18, Math.round(18 + Math.max(0, km - 5) * 2.45))
    : Math.max(18, Math.round(18 + Math.max(0, km - 5) * 2.98));
  const busFare = disc(regEstimated);
  const estMins = Math.max(15, Math.round(km * (isProvincial ? 1.8 : 2.8)));

  const fallbackOptions: CommuteRouteOption[] = [];
  if (destInNcr) {
    const firstLeg = caviteToPitxStep();
    const nearest = findNearestLrt1Station(dest.latitude, dest.longitude);
    const mcFare = computeMoveItFareEstimate(nearest.roadKm);
    const mcEta = Math.max(6, Math.round(nearest.roadKm * 3.5 + 3));
    fallbackOptions.push(
      makeOption('ncr-rail-moveit', 'LRT-1 + Move It', 'FASTEST · DOOR-TO-DOOR', true, isRailClosed, [
        ...(firstLeg ? [firstLeg] : []),
        {
          mode: 'rail',
          title: `LRT-1 → ${nearest.station.name}`,
          detail: `Nearest rail hub to ${dest.name} (₱${nearest.station.fareFromPitx} Beep).`,
          etaMins: nearest.station.etaFromPitx,
          farePhp: disc(nearest.station.fareFromPitx),
        },
        {
          mode: 'mc_taxi',
          title: `Move It / MC Taxi → ${dest.name}`,
          detail: `Last-mile ride from ${nearest.station.name} (~${nearest.roadKm} km · Est. ₱${mcFare} before surge).`,
          etaMins: mcEta,
          farePhp: mcFare,
        },
      ])
    );
  }

  fallbackOptions.push(
    makeOption('direct-ac-bus', 'AC Bus / Carousel', '24/7 DIRECT', false, isRailClosed, [
      {
        mode: 'bus',
        title: `Board AC ${isProvincial ? 'Provincial' : 'City'} Bus → ${dest.name}`,
        detail: `Nov 2026 LTFRB (${isProvincial ? '₱2.45/km' : '₱2.98/km'}) · ${km} km · ₱${regEstimated} Reg (${fareTag}).`,
        etaMins: estMins,
        farePhp: busFare,
      },
      {
        mode: 'walk',
        title: `Alight at ${dest.name}`,
        detail: 'Arm Para! below for offline 500m GPS wake-up alert.',
        etaMins: 3,
        farePhp: 0,
      },
    ]),
    makeOption('rail-hybrid', 'LRT/MRT + Jeep', 'BUDGET · RAIL', true, isRailClosed, [
      {
        mode: 'rail',
        title: 'Nearest LRT-1 / MRT-3 Trunk Line',
        detail: 'Bypass major EDSA/Taft bottlenecks via elevated rail.',
        etaMins: Math.max(12, Math.round(estMins * 0.45)),
        farePhp: disc(22),
      },
      {
        mode: 'jeep',
        title: `Modern Jeep → ${dest.name}`,
        detail: `Last-mile transfer from nearest rail station (Nov 2026 base: ₱17 Reg · ${fareTag}).`,
        etaMins: Math.max(10, Math.round(estMins * 0.3)),
        farePhp: disc(17),
      },
    ])
  );
  return fallbackOptions;
}

/** Backwards-compatible helper returning the primary option's steps. */
export function buildCommuteBoardingGuide(
  origin: LatLngPoint | null,
  dest: GeocodedPlace,
  roadDistanceKm: number,
  isStudent: boolean,
  isRailClosed: boolean
): BoardingStep[] {
  const options = buildMultiOptionCommuteRoutes(
    origin,
    dest,
    roadDistanceKm,
    isStudent,
    isRailClosed
  );
  const best = options.find((o) => o.isAvailableNow) ?? options[0];
  return best ? best.steps : [];
}

export function generatePrivateFamilyToken(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = 'BP-';
  for (let i = 0; i < 6; i++) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}

export function buildFamilyShareMessage(
  token: string,
  origin: LatLngPoint | null,
  destName: string,
  distanceKm: number,
  etaMins: number
): string {
  const params = new URLSearchParams();
  params.set('track', token);
  params.set('dest', destName);
  if (origin) {
    params.set('lat', origin.latitude.toFixed(5));
    params.set('lng', origin.longitude.toFixed(5));
  }
  if (distanceKm > 0) {
    params.set('km', String(distanceKm));
    params.set('eta', String(etaMins));
  }
  const trackUrl = `https://byahepulse.expo.app/?${params.toString()}`;
  const mapsPin = origin
    ? `https://maps.google.com/?q=${origin.latitude.toFixed(5)},${origin.longitude.toFixed(5)}`
    : 'Live GPS starting…';
  return (
    `ByahePulse PH — Live Family Safety Link (${token})\n` +
    `Heading to: ${destName}` +
    (distanceKm > 0 ? ` (${distanceKm} km · ~${etaMins} min)` : '') +
    `\nTrack Live: ${trackUrl}\n` +
    `Direct Maps Pin: ${mapsPin}\n` +
    `(Anonymous session — commuter can tap Stop Link anytime.)`
  );
}
