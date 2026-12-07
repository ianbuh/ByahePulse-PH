import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Location from 'expo-location';

const COOLDOWN_STORAGE_KEY = '@byahepulse_report_cooldowns_v1';
const COOLDOWN_MS = 10 * 60 * 1000; // 10 minutes per route / checkpoint
const MAX_REPORT_DISTANCE_KM = 2.5;

const KNOWN_ANCHOR_COORDS: Record<string, { lat: number; lng: number }> = {
  pitx: { lat: 14.5101, lng: 120.9911 },
  'one-ayala': { lat: 14.5504, lng: 121.0282 },
  cubao: { lat: 14.6213, lng: 121.0531 },
  'cavite-city': { lat: 14.482, lng: 120.896 },
  bacoor: { lat: 14.4455, lng: 120.9532 },
  alabang: { lat: 14.4176, lng: 121.0454 },
  dasma: { lat: 14.3005, lng: 120.9554 },
  calamba: { lat: 14.2117, lng: 121.1653 },
  // Flood chokepoints
  'bacoor-blvd': { lat: 14.4488, lng: 120.9558 },
  'zapote-kabila': { lat: 14.4622, lng: 120.9682 },
  'aguinaldo-talaba': { lat: 14.4552, lng: 120.9544 },
  'espana-blvd': { lat: 14.6114, lng: 120.9922 },
  'taft-pedro-gil': { lat: 14.5764, lng: 120.9881 },
  'c5-bagong-ilog': { lat: 14.5653, lng: 121.0695 },
};

function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

async function loadCooldowns(): Promise<Record<string, number>> {
  try {
    const raw = await AsyncStorage.getItem(COOLDOWN_STORAGE_KEY);
    if (!raw) return {};
    return JSON.parse(raw) as Record<string, number>;
  } catch {
    return {};
  }
}

export async function recordReportTimestamp(targetId: string): Promise<void> {
  try {
    const map = await loadCooldowns();
    map[targetId] = Date.now();
    await AsyncStorage.setItem(COOLDOWN_STORAGE_KEY, JSON.stringify(map));
  } catch {
    // Ignore storage error
  }
}

export async function checkReportEligibility(
  targetId: string,
  targetLabel: string,
  anchorKey?: string
): Promise<{ allowed: boolean; reason?: string }> {
  // 1. 10-minute anti-spam cooldown per route / flood checkpoint
  const map = await loadCooldowns();
  const lastTs = map[targetId];
  if (lastTs && Date.now() - lastTs < COOLDOWN_MS) {
    const minsLeft = Math.max(1, Math.ceil((COOLDOWN_MS - (Date.now() - lastTs)) / 60000));
    return {
      allowed: false,
      reason: `Cooldown active: wait ${minsLeft}m before reporting ${targetLabel} again.`,
    };
  }

  // 2. 2.5 km GPS proximity geofence (when GPS is available and anchor coordinates are known)
  const anchor =
    (anchorKey && KNOWN_ANCHOR_COORDS[anchorKey]) || KNOWN_ANCHOR_COORDS[targetId];
  if (anchor) {
    try {
      const perm = await Location.getForegroundPermissionsAsync();
      if (perm.status === 'granted') {
        const pos = await Location.getCurrentPositionAsync({
          accuracy: Location.Accuracy.Balanced,
        });
        const distKm = haversineKm(
          pos.coords.latitude,
          pos.coords.longitude,
          anchor.lat,
          anchor.lng
        );
        if (distKm > MAX_REPORT_DISTANCE_KM) {
          return {
            allowed: false,
            reason: `Too far from ${targetLabel} (${distKm.toFixed(1)} km away). Move within ${MAX_REPORT_DISTANCE_KM} km to report.`,
          };
        }
      }
    } catch {
      // Allow report if GPS lookup fails (offline/indoor fallback), cooldown still protects
    }
  }

  return { allowed: true };
}
