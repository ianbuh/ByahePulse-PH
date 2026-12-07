import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  DEFAULT_PINNED_ROUTE_IDS,
  INITIAL_CHOKEPOINTS,
  INITIAL_HUBS,
} from '../data/hubs';
import { AppPersistedState } from '../types';

const STORAGE_KEY = '@byahepulse_offline_state_v7_full_cavite_babybus';

export function getInitialState(): AppPersistedState {
  return {
    hubs: INITIAL_HUBS,
    chokepoints: INITIAL_CHOKEPOINTS,
    pinnedRouteIds: DEFAULT_PINNED_ROUTE_IDS,
    commuterType: 'student',
    karmaPoints: 120,
    lastSyncedIso: new Date().toISOString(),
    pendingReports: [],
    simulatedOffline: false,
    darkMode: false,
    paraDestination: null,
  };
}

export async function loadOfflineState(): Promise<AppPersistedState> {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const initial = getInitialState();
      await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(initial));
      return initial;
    }
    const parsed = JSON.parse(raw) as Partial<AppPersistedState>;
    const fallback = getInitialState();
    return {
      hubs: parsed.hubs && parsed.hubs.length > 0 ? parsed.hubs : fallback.hubs,
      chokepoints:
        parsed.chokepoints && parsed.chokepoints.length > 0
          ? parsed.chokepoints
          : fallback.chokepoints,
      pinnedRouteIds: parsed.pinnedRouteIds ?? fallback.pinnedRouteIds,
      commuterType: parsed.commuterType ?? fallback.commuterType,
      karmaPoints: parsed.karmaPoints ?? fallback.karmaPoints,
      lastSyncedIso: parsed.lastSyncedIso ?? fallback.lastSyncedIso,
      pendingReports: parsed.pendingReports ?? [],
      simulatedOffline: parsed.simulatedOffline ?? false,
      darkMode: parsed.darkMode ?? false,
      paraDestination: parsed.paraDestination ?? null,
    };
  } catch {
    return getInitialState();
  }
}

export async function saveOfflineState(state: AppPersistedState): Promise<void> {
  try {
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage write errors gracefully
  }
}

export async function resetOfflineState(): Promise<AppPersistedState> {
  const fresh = getInitialState();
  await saveOfflineState(fresh);
  return fresh;
}
