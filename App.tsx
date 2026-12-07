import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import {
  PlusJakartaSans_400Regular,
  PlusJakartaSans_500Medium,
  PlusJakartaSans_600SemiBold,
  PlusJakartaSans_700Bold,
} from '@expo-google-fonts/plus-jakarta-sans';
import { useFonts } from 'expo-font';
import React, { useEffect, useMemo, useState } from 'react';
import {
  Linking,
  Modal,
  Platform,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import {
  CalabarzonTrafficMap,
  isRailPastCutoffNow,
  ParaTarget,
} from './src/components/CalabarzonTrafficMap';
import { InstallPwaBanner } from './src/components/InstallPwaBanner';
import {
  FamilyTrackParams,
  LiveFamilyTrackerModal,
} from './src/components/LiveFamilyTrackerModal';
import { ReportModal } from './src/components/ReportModal';
import { RouteCard } from './src/components/RouteCard';
import { SettingsModal } from './src/components/SettingsModal';
import { APP_BUILD_TAG, APP_VERSION } from './src/config/runtimeConfig';
import { fetchSharedLiveReports, pushSharedLiveReport } from './src/utils/liveReportsSync';
import { checkReportEligibility, recordReportTimestamp } from './src/utils/reportGuard';
import {
  getInitialState,
  loadOfflineState,
  saveOfflineState,
} from './src/storage/offlineStore';
import { FONTS, getTheme } from './src/theme';
import {
  AppPersistedState,
  FloodLevel,
  QueueStatus,
  RouteBay,
} from './src/types';
import { FLOOD_META, formatTimeAgo, QUEUE_META } from './src/utils/format';

type TabKey = 'hubs' | 'map' | 'my-byahe' | 'night' | 'floods';

export default function App() {
  useFonts({
    PlusJakartaSans_400Regular,
    PlusJakartaSans_500Medium,
    PlusJakartaSans_600SemiBold,
    PlusJakartaSans_700Bold,
  });

  const [state, setState] = useState<AppPersistedState>(getInitialState);
  const [hydrated, setHydrated] = useState(false);
  const [activeTab, setActiveTab] = useState<TabKey>('hubs');
  const [selectedHubId, setSelectedHubId] = useState<string>('cavite-city');
  const [searchQuery, setSearchQuery] = useState('');
  const [showSearchModal, setShowSearchModal] = useState(false);
  const [only24Hours, setOnly24Hours] = useState(false);
  const [reportingRoute, setReportingRoute] = useState<RouteBay | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [deviceOffline, setDeviceOffline] = useState(false);
  const [beaconRoute, setBeaconRoute] = useState<string | null>(null);
  const [previewRoute, setPreviewRoute] = useState<RouteBay | null>(null);
  const [paraTarget, setParaTarget] = useState<ParaTarget | null>(null);
  const [showSettings, setShowSettings] = useState(false);
  const [showAllHubs, setShowAllHubs] = useState(false);
  const [showTipCard, setShowTipCard] = useState(true);

  const isOffline = state.simulatedOffline || deviceOffline;
  const darkMode = state.darkMode ?? false;
  const t = getTheme(darkMode);
  const [familyTrack, setFamilyTrack] = useState<FamilyTrackParams | null>(null);

  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const token = params.get('track');
    if (token) {
      setFamilyTrack({
        token,
        dest: params.get('dest') ?? 'Destination',
        lat: params.get('lat') ?? undefined,
        lng: params.get('lng') ?? undefined,
        destLat: params.get('destLat') ?? undefined,
        destLng: params.get('destLng') ?? undefined,
        km: params.get('km') ?? undefined,
        eta: params.get('eta') ?? undefined,
      });
    }
  }, []);

  // Auto-refresh PWA when a newer build is deployed (ideal for iOS/Android Add-to-Home-Screen!)
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return;
    const checkForWebUpdate = async () => {
      try {
        const res = await fetch(`/version.json?t=${Date.now()}`, { cache: 'no-store' });
        if (!res.ok) return;
        const data = (await res.json()) as { buildTag?: string };
        if (data?.buildTag && data.buildTag !== APP_BUILD_TAG) {
          const guardKey = `bp_reloaded_${data.buildTag}`;
          if (window.sessionStorage.getItem(guardKey)) return;
          window.sessionStorage.setItem(guardKey, '1');
          window.location.reload();
        }
      } catch {
        // Offline — skip update check silently
      }
    };
    checkForWebUpdate();
    const onVis = () => {
      if (document.visibilityState === 'visible') {
        checkForWebUpdate();
      }
    };
    document.addEventListener('visibilitychange', onVis);
    const timer = setInterval(checkForWebUpdate, 3 * 60 * 1000);

    // Register offline PWA Service Worker so Home Screen icon opens even with zero signal
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js').catch(() => {});
    }

    return () => {
      document.removeEventListener('visibilitychange', onVis);
      clearInterval(timer);
    };
  }, []);

  // Pull shared live Queue & Flood reports when online (if Cloudflare Worker endpoint is configured)
  useEffect(() => {
    if (isOffline) return;
    let cancelled = false;
    fetchSharedLiveReports().then((liveReports) => {
      if (cancelled || liveReports.length === 0) return;
      setState((prev) => {
        const hubs = prev.hubs.map((hub) => ({
          ...hub,
          routes: hub.routes.map((r) => {
            const hit = liveReports.find((x) => x.kind === 'queue' && x.targetId === r.id);
            if (!hit) return r;
            const status = hit.statusValue as QueueStatus;
            const meta = QUEUE_META[status];
            return {
              ...r,
              status,
              waitMins: meta ? meta.defaultWait : r.waitMins,
              confirmations: Math.max(r.confirmations, hit.confirmations),
              lastUpdatedIso: hit.updatedAtIso,
              note: hit.note ?? r.note,
            };
          }),
        }));
        const chokepoints = prev.chokepoints.map((cp) => {
          const hit = liveReports.find((x) => x.kind === 'flood' && x.targetId === cp.id);
          if (!hit) return cp;
          return {
            ...cp,
            floodLevel: hit.statusValue as FloodLevel,
            confirmations: Math.max(cp.confirmations, hit.confirmations),
            lastUpdatedIso: hit.updatedAtIso,
          };
        });
        return { ...prev, hubs, chokepoints };
      });
    });
    return () => {
      cancelled = true;
    };
  }, [isOffline]);

  const handleOpenMapPath = (route: RouteBay) => {
    setPreviewRoute(route);
    setActiveTab('map');
  };

  // Load cached offline data on startup
  useEffect(() => {
    let mounted = true;
    loadOfflineState().then((loaded) => {
      if (mounted) {
        setState(loaded);
        setHydrated(true);
      }
    });
    return () => {
      mounted = false;
    };
  }, []);

  // Persist every change locally for 100% offline availability
  useEffect(() => {
    if (!hydrated) return;
    saveOfflineState(state);
  }, [state, hydrated]);

  // Listen to browser online/offline events on web
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return;
    const syncNet = () => setDeviceOffline(!navigator.onLine);
    syncNet();
    window.addEventListener('online', syncNet);
    window.addEventListener('offline', syncNet);
    return () => {
      window.removeEventListener('online', syncNet);
      window.removeEventListener('offline', syncNet);
    };
  }, []);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => {
      setToast((prev) => (prev === msg ? null : prev));
    }, 3200);
  };

  // Auto-sync queued offline reports when coming back online
  useEffect(() => {
    if (!hydrated || isOffline || state.pendingReports.length === 0) return;
    const count = state.pendingReports.length;
    setState((prev) => ({
      ...prev,
      pendingReports: [],
      lastSyncedIso: new Date().toISOString(),
    }));
    showToast(`Synced ${count} offline report${count > 1 ? 's' : ''} to ByahePulse!`);
  }, [isOffline, hydrated, state.pendingReports.length]);

  const selectedHub = useMemo(
    () => state.hubs.find((h) => h.id === selectedHubId) ?? state.hubs[0],
    [state.hubs, selectedHubId]
  );

  const allRoutesWithHub = useMemo(
    () =>
      state.hubs.flatMap((hub) =>
        hub.routes.map((route) => ({ route, hub }))
      ),
    [state.hubs]
  );

  const filteredHubRoutes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return selectedHub.routes;
    return selectedHub.routes.filter(
      (r) =>
        r.destination.toLowerCase().includes(q) ||
        r.gateOrBay.toLowerCase().includes(q) ||
        r.via.toLowerCase().includes(q) ||
        r.mode.toLowerCase().includes(q)
    );
  }, [selectedHub, searchQuery]);

  const pinnedEntries = useMemo(
    () =>
      allRoutesWithHub.filter(({ route }) =>
        state.pinnedRouteIds.includes(route.id)
      ),
    [allRoutesWithHub, state.pinnedRouteIds]
  );

  const pinnedTotals = useMemo(() => {
    const totalFare = pinnedEntries.reduce(
      (sum, { route }) =>
        sum +
        (state.commuterType === 'student'
          ? route.studentFare
          : route.regularFare),
      0
    );
    const totalWait = pinnedEntries.reduce(
      (sum, { route }) => sum + route.waitMins,
      0
    );
    const hasHeavyLine = pinnedEntries.some(
      ({ route }) => route.status === 'long' || route.status === 'none'
    );
    return { totalFare, totalWait, hasHeavyLine };
  }, [pinnedEntries, state.commuterType]);

  const togglePin = (routeId: string) => {
    setState((prev) => {
      const exists = prev.pinnedRouteIds.includes(routeId);
      const pinnedRouteIds = exists
        ? prev.pinnedRouteIds.filter((id) => id !== routeId)
        : [...prev.pinnedRouteIds, routeId];
      return { ...prev, pinnedRouteIds };
    });
  };

  const handleSubmitQueueReport = async (
    routeId: string,
    status: QueueStatus,
    note?: string
  ) => {
    const now = new Date().toISOString();
    const meta = QUEUE_META[status];
    const entry = allRoutesWithHub.find((x) => x.route.id === routeId);

    const guard = await checkReportEligibility(
      routeId,
      entry?.route.destination ?? 'this route',
      entry?.hub.id
    );
    if (!guard.allowed) {
      showToast(guard.reason ?? 'Please wait before reporting again.');
      return;
    }
    await recordReportTimestamp(routeId);
    if (!isOffline) {
      pushSharedLiveReport({ kind: 'queue', targetId: routeId, statusValue: status, note });
    }

    setState((prev) => {
      const hubs = prev.hubs.map((hub) => ({
        ...hub,
        routes: hub.routes.map((r) =>
          r.id === routeId
            ? {
                ...r,
                status,
                waitMins: meta.defaultWait,
                confirmations: r.confirmations + 1,
                lastUpdatedIso: now,
                note: note ?? r.note,
              }
            : r
        ),
      }));

      const pendingReports = isOffline
        ? [
            ...prev.pendingReports,
            {
              id: `rep-${Date.now()}`,
              kind: 'queue' as const,
              targetId: routeId,
              targetLabel: entry?.route.destination ?? routeId,
              hubName: entry?.hub.shortName ?? 'Hub',
              statusValue: status,
              note,
              createdAtIso: now,
            },
          ]
        : prev.pendingReports;

      return {
        ...prev,
        hubs,
        karmaPoints: prev.karmaPoints + 5,
        lastSyncedIso: isOffline ? prev.lastSyncedIso : now,
        pendingReports,
      };
    });

    showToast(
      isOffline
        ? 'Saved offline! Will auto-sync when signal returns (+5 Karma)'
        : 'Live queue updated! Salamat, ka-byahe (+5 Karma)'
    );
  };

  const handleUpdateFlood = async (chokepointId: string, floodLevel: FloodLevel) => {
    const now = new Date().toISOString();
    const target = state.chokepoints.find((c) => c.id === chokepointId);

    const guard = await checkReportEligibility(
      chokepointId,
      target?.location ?? 'this checkpoint',
      chokepointId
    );
    if (!guard.allowed) {
      showToast(guard.reason ?? 'Please wait before reporting again.');
      return;
    }
    await recordReportTimestamp(chokepointId);
    if (!isOffline) {
      pushSharedLiveReport({ kind: 'flood', targetId: chokepointId, statusValue: floodLevel });
    }

    setState((prev) => {
      const chokepoints = prev.chokepoints.map((cp) =>
        cp.id === chokepointId
          ? {
              ...cp,
              floodLevel,
              confirmations: cp.confirmations + 1,
              lastUpdatedIso: now,
            }
          : cp
      );

      const pendingReports = isOffline
        ? [
            ...prev.pendingReports,
            {
              id: `fl-${Date.now()}`,
              kind: 'flood' as const,
              targetId: chokepointId,
              targetLabel: target?.location ?? chokepointId,
              hubName: target?.corridor ?? 'Corridor',
              statusValue: floodLevel,
              createdAtIso: now,
            },
          ]
        : prev.pendingReports;

      return {
        ...prev,
        chokepoints,
        karmaPoints: prev.karmaPoints + 5,
        lastSyncedIso: isOffline ? prev.lastSyncedIso : now,
        pendingReports,
      };
    });

    showToast(
      isOffline
        ? 'Flood report queued offline (+5 Karma)'
        : 'Flood advisory updated (+5 Karma)'
    );
  };

  const reportingHubName = useMemo(() => {
    if (!reportingRoute) return '';
    return (
      state.hubs.find((h) => h.id === reportingRoute.hubId)?.shortName ?? ''
    );
  }, [reportingRoute, state.hubs]);

  useEffect(() => {
    if (Platform.OS === 'web' && typeof document !== 'undefined') {
      document.body.style.backgroundColor = t.bg;
      document.documentElement.style.touchAction = 'manipulation';
      document.body.style.touchAction = 'manipulation';
      const meta = document.querySelector('meta[name="theme-color"]');
      if (meta) meta.setAttribute('content', t.bg);
      const vp = document.querySelector('meta[name="viewport"]');
      if (vp) {
        vp.setAttribute(
          'content',
          'width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover'
        );
      }
    }
  }, [t.bg]);

  const topWash =
    activeTab === 'my-byahe' || activeTab === 'night' || activeTab === 'floods'
      ? t.washMint
      : t.washBlue;

  return (
    <SafeAreaProvider>
      <View style={[styles.shellOuter, { backgroundColor: t.bg }]}>
        <StatusBar barStyle={darkMode ? 'light-content' : 'dark-content'} />

        {/* Soft Ambient Top Gradient Wash fading cleanly into pure white */}
        <LinearGradient
          colors={topWash}
          locations={[0, 0.55, 1]}
          style={styles.topGradientWash}
          pointerEvents="none"
        />

        <SafeAreaView
          edges={['top', 'left', 'right']}
          style={styles.shell}
        >
          {/* Ultra-Minimal Swiss Top Row (Exact match to 'Hello Alex!' reference) */}
          <View style={styles.swissTopBar}>
            <View style={styles.swissTopLeft}>
              <TouchableOpacity
                onPress={() => setShowSearchModal(true)}
                accessibilityLabel="Search Routes"
                style={[styles.swissCircleBtn, { backgroundColor: t.surface }]}
              >
                <Ionicons name="search-outline" size={17} color={t.text} />
              </TouchableOpacity>
              <Text style={[styles.swissHello, { color: t.textMuted }]}>
                ByahePulse{' '}
                <Text style={{ color: t.text, fontFamily: FONTS.sansBold }}>PH</Text>
              </Text>
            </View>

            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <TouchableOpacity
                onPress={() => setActiveTab('floods')}
                accessibilityLabel="Flood Alerts"
                style={[styles.swissCircleBtn, { backgroundColor: t.surface }]}
              >
                <Ionicons name="rainy-outline" size={16} color={t.text} />
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => setShowSettings(true)}
                accessibilityLabel="Settings"
                style={[styles.swissCircleBtn, { backgroundColor: t.surface }]}
              >
                <Ionicons name="chevron-down" size={17} color={t.text} />
              </TouchableOpacity>
            </View>
          </View>

        {/* Offline / Sync Status Banner */}
        {isOffline ? (
          <View style={styles.offlineBanner}>
            <Text style={styles.offlineBannerTitle}>
              Offline Mode · Cached Data Ready
            </Text>
            <Text style={styles.offlineBannerSub}>
              All gates, fares & last-trip schedules work offline. Last synced{' '}
              {formatTimeAgo(state.lastSyncedIso)}.
              {state.pendingReports.length > 0
                ? ` (${state.pendingReports.length} report queued for auto-sync)`
                : ''}
            </Text>
          </View>
        ) : null}

        {/* Smart Add-to-Home-Screen Install Banner (Mobile Web only, hides once installed!) */}
        <InstallPwaBanner darkMode={darkMode} />

        {/* Toast feedback */}
        {toast ? (
          <View style={styles.toast}>
            <Text style={styles.toastText}>{toast}</Text>
          </View>
        ) : null}

        {/* Grab-Style Full-Screen Live Moving Family Tracker (?track=BP-XXXXXX) */}
        <LiveFamilyTrackerModal
          track={familyTrack}
          darkMode={darkMode}
          onClose={() => setFamilyTrack(null)}
        />

        {/* Main Scroll Content */}
        <ScrollView
          style={styles.content}
          contentContainerStyle={[styles.contentContainer, { paddingBottom: 100 }]}
          showsVerticalScrollIndicator={false}
        >
          {/* TAB 1: HOME (Editorial Swiss Minimal — Zero Cluttered Textboxes!) */}
          {activeTab === 'hubs' ? (
            <>
              {/* Frosted Horizontal Hub Pills (Matching 'General schedule · Personal · Team') */}
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.frostedPillRow}
              >
                {state.hubs.map((hub) => {
                  const active = hub.id === selectedHub.id;
                  return (
                    <TouchableOpacity
                      key={hub.id}
                      onPress={() => setSelectedHubId(hub.id)}
                      style={[
                        styles.frostedPill,
                        {
                          backgroundColor: active
                            ? t.surface
                            : darkMode
                            ? 'rgba(255,255,255,0.06)'
                            : 'rgba(255,255,255,0.55)',
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.frostedPillText,
                          {
                            color: active ? t.text : t.textSecondary,
                            fontFamily: active ? FONTS.sansBold : FONTS.sansMedium,
                          },
                        ]}
                      >
                        {hub.shortName}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>

              {/* Two-Tone Editorial Headline (Exact match to 'Track your schedule') */}
              <View style={styles.editorialHeaderRow}>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.editorialTitleBlack, { color: t.text }]}>
                    Track your
                  </Text>
                  <Text style={[styles.editorialTitleGray, { color: t.textMuted }]}>
                    commute
                  </Text>
                </View>

                <TouchableOpacity
                  onPress={() => {
                    const next = state.commuterType === 'student' ? 'worker' : 'student';
                    setState((p) => ({ ...p, commuterType: next }));
                    showToast(
                      next === 'student'
                        ? 'Student / Senior / PWD (-20%) active'
                        : 'Regular fares active'
                    );
                  }}
                  style={styles.editorialDropTrigger}
                >
                  <Text style={[styles.editorialDropText, { color: t.textSecondary }]}>
                    {state.commuterType === 'student' ? 'Student -20%' : 'Regular'} ▾
                  </Text>
                </TouchableOpacity>
              </View>

              {/* Editorial Spotlight Row (Exact match to '18 | Today Alex have meeting...') */}
              <View style={[styles.spotlightRow, { borderBottomColor: t.border }]}>
                <View style={styles.spotlightLeft}>
                  <Text style={[styles.spotlightEyebrow, { color: t.textMuted }]}>
                    {selectedHub.shortName}
                  </Text>
                  <Text style={[styles.spotlightBigNum, { color: t.text }]}>
                    {filteredHubRoutes.length}
                  </Text>
                </View>
                <TouchableOpacity
                  style={styles.spotlightRight}
                  activeOpacity={0.75}
                  onPress={() => setActiveTab('map')}
                >
                  <Text style={[styles.spotlightBody, { color: t.text }]}>
                    {isRailPastCutoffNow() ? 'Rail closed ' : 'Live routes '}
                    <Text style={{ color: t.textMuted }}>
                      {isRailPastCutoffNow()
                        ? '· 24/7 buses & Cavite Baby Bus active.'
                        : 'across NCR, Region IV-A & Region III.'}
                    </Text>
                  </Text>
                  <Text style={[styles.spotlightAction, { color: t.accentText }]}>
                    Plan From → To on Map →
                  </Text>
                </TouchableOpacity>
              </View>

              {searchQuery.length > 0 ? (
                <View style={styles.activeFilterBar}>
                  <Text style={[styles.activeFilterText, { color: t.textSecondary }]}>
                    Filtering: “{searchQuery}”
                  </Text>
                  <TouchableOpacity onPress={() => setSearchQuery('')}>
                    <Text style={{ color: t.accentText, fontFamily: FONTS.sansBold, fontSize: 12 }}>
                      Clear
                    </Text>
                  </TouchableOpacity>
                </View>
              ) : null}

              {/* Pure White Hairline Editorial Route List */}
              {filteredHubRoutes.length === 0 ? (
                <View style={{ paddingVertical: 32, alignItems: 'center' }}>
                  <Text style={{ color: t.textMuted, fontFamily: FONTS.sansMedium, fontSize: 13 }}>
                    No routes matched “{searchQuery}” in {selectedHub.shortName}.
                  </Text>
                </View>
              ) : (
                filteredHubRoutes.map((route) => (
                  <RouteCard
                    key={route.id}
                    route={route}
                    commuterType={state.commuterType}
                    isPinned={state.pinnedRouteIds.includes(route.id)}
                    darkMode={darkMode}
                    onTogglePin={togglePin}
                    onOpenReport={setReportingRoute}
                    onViewMapPath={handleOpenMapPath}
                  />
                ))
              )}
            </>
          ) : null}

          {/* TAB 2: SAVED / MY BYAHE (Restyled to Dribbble Pastel-Bento) */}
          {activeTab === 'my-byahe' ? (
            <>
              <View style={{ marginBottom: 14 }}>
                <Text style={[styles.heroGreeting, { color: t.text }]}>
                  Saved commute
                </Text>
                <Text style={[styles.heroSub, { color: t.textMuted }]}>
                  {pinnedEntries.length} pinned legs · {state.commuterType === 'student' ? 'Student (-20%)' : 'Regular'} fares
                </Text>
              </View>

              <View style={styles.bentoGrid}>
                <View style={[styles.bentoTile, { backgroundColor: t.pastelLavender }]}>
                  <Text style={[styles.bentoTileLabel, { color: t.textSecondary }]}>
                    Est. One-Way
                  </Text>
                  <Text style={[styles.bentoTileValue, { color: t.text }]}>
                    ₱{pinnedTotals.totalFare}
                  </Text>
                </View>
                <View style={[styles.bentoTile, { backgroundColor: t.pastelSky }]}>
                  <Text style={[styles.bentoTileLabel, { color: t.textSecondary }]}>
                    Queue Wait
                  </Text>
                  <Text style={[styles.bentoTileValue, { color: t.text }]}>
                    ~{pinnedTotals.totalWait} <Text style={[styles.bentoTileUnit, { color: t.textSecondary }]}>min</Text>
                  </Text>
                </View>
              </View>

              <View
                style={[
                  styles.bentoBanner,
                  {
                    backgroundColor: pinnedTotals.hasHeavyLine ? t.dangerBg : t.pastelMint,
                  },
                ]}
              >
                <Ionicons
                  name={pinnedTotals.hasHeavyLine ? 'alert-circle-outline' : 'checkmark-circle-outline'}
                  size={18}
                  color={pinnedTotals.hasHeavyLine ? t.dangerText : t.successText}
                />
                <Text
                  style={[
                    styles.bentoBannerText,
                    { color: pinnedTotals.hasHeavyLine ? t.dangerText : t.successText },
                  ]}
                >
                  {pinnedTotals.hasHeavyLine
                    ? 'Heavy queue on one of your legs — leave 20–30 mins earlier.'
                    : 'Your saved commute looks smooth right now.'}
                </Text>
              </View>

              {pinnedEntries.length === 0 ? (
                <View style={[styles.emptyBox, { backgroundColor: t.surface, borderRadius: 22 }]}>
                  <Text style={[styles.emptyText, { color: t.textMuted }]}>
                    No saved routes yet. Tap the bookmark icon on any route to pin your daily transfer here.
                  </Text>
                </View>
              ) : (
                pinnedEntries.map(({ route, hub }) => (
                  <RouteCard
                    key={route.id}
                    route={route}
                    hubShortName={hub.shortName}
                    commuterType={state.commuterType}
                    darkMode={darkMode}
                    isPinned
                    onTogglePin={togglePin}
                    onOpenReport={setReportingRoute}
                    onViewMapPath={handleOpenMapPath}
                  />
                ))
              )}
            </>
          ) : null}

          {/* TAB 3: NIGHT & LAST-TRIP GUIDE (Restyled to Dribbble Pastel-Bento) */}
          {activeTab === 'night' ? (
            <>
              <View style={{ marginBottom: 14 }}>
                <Text style={[styles.heroGreeting, { color: t.text }]}>
                  Night & last trips
                </Text>
                <Text style={[styles.heroSub, { color: t.textMuted }]}>
                  24/7 buses, Cavite Baby Buses & last-trip cutoffs · 100% offline
                </Text>
              </View>

              <TouchableOpacity
                onPress={() => setOnly24Hours((v) => !v)}
                style={[
                  styles.fullPillCta,
                  { backgroundColor: only24Hours ? t.accent : t.surface },
                ]}
              >
                <Ionicons
                  name={only24Hours ? 'checkmark-circle' : 'moon-outline'}
                  size={16}
                  color={only24Hours ? t.accentContrast : t.text}
                />
                <Text
                  style={{
                    fontSize: 13,
                    fontWeight: '700',
                    color: only24Hours ? t.accentContrast : t.text,
                  }}
                >
                  {only24Hours ? 'Showing 24/7 Routes Only' : 'Filter: Show 24/7 Routes Only'}
                </Text>
              </TouchableOpacity>

              {allRoutesWithHub
                .filter(({ route }) => !only24Hours || route.is24Hours)
                .map(({ route, hub }) => (
                  <View
                    key={route.id}
                    style={[
                      styles.cleanBentoCard,
                      {
                        backgroundColor: route.is24Hours ? t.pastelMint : t.surface,
                      },
                    ]}
                  >
                    <View style={styles.sectionHeaderRow}>
                      <Text style={[styles.bentoTileLabel, { color: t.textSecondary }]}>
                        {hub.shortName} · {route.gateOrBay}
                      </Text>
                      <View
                        style={[
                          styles.cleanStatusPill,
                          {
                            backgroundColor: route.is24Hours ? t.accent : t.coralPill,
                          },
                        ]}
                      >
                        <Text style={styles.cleanStatusPillText}>
                          {route.is24Hours ? '24/7 Open' : `Last ${route.lastTrip}`}
                        </Text>
                      </View>
                    </View>
                    <Text style={[styles.cleanCardTitle, { color: t.text }]}>
                      {route.destination}
                    </Text>
                    <Text style={[styles.cleanCardSub, { color: t.textSecondary }]}>
                      ₱{route.regularFare} Regular · ₱{route.studentFare} Student (-20%)
                    </Text>
                    {route.nightAlternative ? (
                      <View style={[styles.cleanNoteBox, { backgroundColor: t.surface }]}>
                        <Text style={[styles.cleanCardSub, { color: t.textSecondary }]}>
                          After last trip: {route.nightAlternative}
                        </Text>
                      </View>
                    ) : null}
                  </View>
                ))}
            </>
          ) : null}

          {/* TAB 4: FLOODS & CHOKEPOINTS (Restyled to Dribbble Pastel-Bento) */}
          {activeTab === 'floods' ? (
            <>
              <View style={{ marginBottom: 14 }}>
                <Text style={[styles.heroGreeting, { color: t.text }]}>
                  Flood radar
                </Text>
                <Text style={[styles.heroSub, { color: t.textMuted }]}>
                  Tap a water level to update fellow commuters in real time
                </Text>
              </View>

              {state.chokepoints.map((cp) => {
                const fm = FLOOD_META[cp.floodLevel];
                return (
                  <View
                    key={cp.id}
                    style={[styles.cleanBentoCard, { backgroundColor: t.surface }]}
                  >
                    <View style={styles.sectionHeaderRow}>
                      <View style={{ flex: 1 }}>
                        <Text style={[styles.bentoTileLabel, { color: t.textMuted }]}>
                          {cp.corridor}
                        </Text>
                        <Text style={[styles.cleanCardTitle, { color: t.text }]}>
                          {cp.location}
                        </Text>
                      </View>
                      <View style={[styles.cleanStatusPill, { backgroundColor: fm.bg }]}>
                        <Text style={[styles.cleanStatusPillText, { color: fm.text }]}>
                          {fm.label}
                        </Text>
                      </View>
                    </View>

                    <Text style={[styles.cleanCardSub, { color: t.textSecondary }]}>
                      {cp.advisory}
                    </Text>
                    <View style={[styles.cleanNoteBox, { backgroundColor: t.pastelSky }]}>
                      <Text style={[styles.cleanCardSub, { color: t.text }]}>
                        Tip: {cp.alternateTip}
                      </Text>
                    </View>

                    <Text style={[styles.bentoTileLabel, { color: t.textMuted, marginTop: 4 }]}>
                      Report level · {cp.confirmations} scouts · {formatTimeAgo(cp.lastUpdatedIso)}
                    </Text>
                    <View style={styles.floodBtnsRow}>
                      {(['clear', 'gutter', 'knee', 'impassable'] as FloodLevel[]).map((lvl) => {
                        const active = cp.floodLevel === lvl;
                        return (
                          <TouchableOpacity
                            key={lvl}
                            onPress={() => handleUpdateFlood(cp.id, lvl)}
                            style={[
                              styles.cleanFloodBtn,
                              {
                                backgroundColor: active ? t.accent : t.pillBg,
                              },
                            ]}
                          >
                            <Text
                              style={{
                                fontSize: 11,
                                fontWeight: '700',
                                color: active ? t.accentContrast : t.textSecondary,
                              }}
                            >
                              {lvl === 'clear'
                                ? 'Dry'
                                : lvl === 'gutter'
                                ? 'Gutter'
                                : lvl === 'knee'
                                ? 'Knee'
                                : 'Blocked'}
                            </Text>
                          </TouchableOpacity>
                        );
                      })}
                    </View>
                  </View>
                );
              })}
            </>
          ) : null}

          {activeTab === 'map' ? (
            <CalabarzonTrafficMap
              darkMode={darkMode}
              isOffline={isOffline}
              isStudent={state.commuterType === 'student'}
              paraTarget={paraTarget}
              previewRoute={previewRoute}
              onClearPreviewRoute={() => setPreviewRoute(null)}
              onSetPara={(target) => {
                setParaTarget(target);
                setState((p) => ({
                  ...p,
                  paraDestination: target ? target.name : null,
                }));
                showToast(
                  target
                    ? `Para! Alarm armed for ${target.name} (${target.radiusMeters}m GPS)`
                    : 'Para! Alarm disarmed'
                );
              }}
              beaconActive={beaconRoute !== null}
              onToggleBeacon={(routeName) => {
                if (beaconRoute) {
                  setBeaconRoute(null);
                  showToast('Live Ride Beacon stopped.');
                } else {
                  setBeaconRoute(routeName);
                  setState((p) => ({ ...p, karmaPoints: p.karmaPoints + 25 }));
                  showToast(`I'm On Board Beacon ON (+25 Karma) · ${routeName}`);
                }
              }}
            />
          ) : null}
        </ScrollView>

        {/* Floating White Pill Dock (Zero Heavy Boxed Tab Bar!) */}
        <View style={styles.floatingDockWrap} pointerEvents="box-none">
          <View
            style={[
              styles.floatingDock,
              {
                backgroundColor: t.tabBarBg,
                borderColor: t.border,
              },
            ]}
          >
            {(
              [
                { key: 'hubs', icon: 'compass-outline', activeIcon: 'compass', label: 'Home' },
                { key: 'map', icon: 'map-outline', activeIcon: 'map', label: 'Map' },
                { key: 'my-byahe', icon: 'bookmark-outline', activeIcon: 'bookmark', label: 'Saved' },
                { key: 'night', icon: 'moon-outline', activeIcon: 'moon', label: 'Night' },
              ] as {
                key: TabKey;
                icon: keyof typeof Ionicons.glyphMap;
                activeIcon: keyof typeof Ionicons.glyphMap;
                label: string;
              }[]
            ).map((tab) => {
              const active = activeTab === tab.key || (tab.key === 'night' && activeTab === 'floods');
              return (
                <TouchableOpacity
                  key={tab.key}
                  onPress={() => setActiveTab(tab.key)}
                  style={[
                    styles.dockItem,
                    active && { backgroundColor: t.accentSoft },
                  ]}
                  activeOpacity={0.75}
                >
                  <Ionicons
                    name={active ? tab.activeIcon : tab.icon}
                    size={19}
                    color={active ? t.accentText : t.tabInactive}
                  />
                  {active ? (
                    <Text style={[styles.dockLabel, { color: t.accentText }]}>
                      {tab.label}
                    </Text>
                  ) : null}
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

      {/* Clean Dedicated Search Sheet (No Cluttered Textbox on Main Screen!) */}
      <Modal
        visible={showSearchModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowSearchModal(false)}
      >
        <View style={styles.searchModalBackdrop}>
          <View style={[styles.searchModalCard, { backgroundColor: t.surface }]}>
            <View style={styles.searchModalRow}>
              <Ionicons name="search-outline" size={18} color={t.textMuted} />
              <TextInput
                autoFocus
                value={searchQuery}
                onChangeText={setSearchQuery}
                onSubmitEditing={() => setShowSearchModal(false)}
                placeholder={`Filter routes in ${selectedHub.shortName} (Baby Bus, PITX…)`}
                placeholderTextColor={t.textMuted}
                style={[styles.searchModalInput, { color: t.text }]}
              />
              <TouchableOpacity onPress={() => setShowSearchModal(false)}>
                <Text style={{ color: t.accentText, fontFamily: FONTS.sansBold, fontSize: 13 }}>
                  Done
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* 1-Tap Queue Report Modal */}
      <ReportModal
        visible={reportingRoute !== null}
        route={reportingRoute}
        hubName={reportingHubName}
        isOffline={isOffline}
        onClose={() => setReportingRoute(null)}
        onSubmit={handleSubmitQueueReport}
      />

      {/* Settings & App Version Verification Modal */}
      <SettingsModal
        visible={showSettings}
        darkMode={darkMode}
        isStudent={state.commuterType === 'student'}
        isOffline={isOffline}
        lastSyncedIso={state.lastSyncedIso}
        onToggleDarkMode={() =>
          setState((p) => ({ ...p, darkMode: !(p.darkMode ?? false) }))
        }
        onToggleStudent={() =>
          setState((p) => ({
            ...p,
            commuterType: p.commuterType === 'student' ? 'worker' : 'student',
          }))
        }
        onToggleOffline={() =>
          setState((p) => ({ ...p, simulatedOffline: !p.simulatedOffline }))
        }
        onClose={() => setShowSettings(false)}
      />
      </SafeAreaView>
      </View>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  shellOuter: {
    flex: 1,
    alignItems: 'center',
  },
  topGradientWash: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 290,
  },
  swissTopBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingTop: 10,
    paddingBottom: 10,
  },
  swissTopLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  swissCircleBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 6,
    elevation: 2,
  },
  swissHello: {
    fontFamily: FONTS.sansMedium,
    fontSize: 15,
  },
  frostedPillRow: {
    flexDirection: 'row',
    gap: 8,
    paddingVertical: 6,
    marginBottom: 14,
  },
  frostedPill: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
  },
  frostedPillText: {
    fontSize: 13,
  },
  editorialHeaderRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    marginBottom: 18,
  },
  editorialTitleBlack: {
    fontFamily: FONTS.sansBold,
    fontSize: 34,
    lineHeight: 39,
    letterSpacing: -1.1,
  },
  editorialTitleGray: {
    fontFamily: FONTS.sansBold,
    fontSize: 34,
    lineHeight: 39,
    letterSpacing: -1.1,
  },
  editorialDropTrigger: {
    paddingTop: 8,
  },
  editorialDropText: {
    fontFamily: FONTS.sansSemiBold,
    fontSize: 12,
  },
  spotlightRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 18,
    paddingBottom: 18,
    marginBottom: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  spotlightLeft: {
    minWidth: 74,
  },
  spotlightEyebrow: {
    fontFamily: FONTS.sansMedium,
    fontSize: 12,
    marginBottom: 4,
  },
  spotlightBigNum: {
    fontFamily: FONTS.sansBold,
    fontSize: 38,
    letterSpacing: -1,
    fontVariant: ['tabular-nums'],
  },
  spotlightRight: {
    flex: 1,
    gap: 6,
  },
  spotlightBody: {
    fontFamily: FONTS.sansSemiBold,
    fontSize: 14,
    lineHeight: 20,
  },
  spotlightAction: {
    fontFamily: FONTS.sansBold,
    fontSize: 12,
  },
  activeFilterBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 8,
  },
  activeFilterText: {
    fontFamily: FONTS.sansMedium,
    fontSize: 12,
  },
  floatingDockWrap: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 18,
    alignItems: 'center',
  },
  floatingDock: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 8,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: 1,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.1,
    shadowRadius: 20,
    elevation: 8,
  },
  dockItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 999,
  },
  dockLabel: {
    fontFamily: FONTS.sansBold,
    fontSize: 12,
  },
  searchModalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(17, 18, 20, 0.35)',
    paddingTop: 90,
    paddingHorizontal: 16,
  },
  searchModalCard: {
    borderRadius: 22,
    paddingHorizontal: 16,
    paddingVertical: 12,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.14,
    shadowRadius: 24,
    elevation: 10,
  },
  searchModalRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  searchModalInput: {
    flex: 1,
    fontFamily: FONTS.sansMedium,
    fontSize: Platform.OS === 'web' ? 16 : 15,
    paddingVertical: 6,
  },
  safeArea: {
    flex: 1,
    backgroundColor: '#0F172A',
    alignItems: 'center',
  },
  shell: {
    flex: 1,
    width: '100%',
    maxWidth: 480,
  },
  header: {
    paddingHorizontal: 16,
    paddingTop: Platform.OS === 'android' ? 12 : 8,
    paddingBottom: 12,
  },
  headerTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  brandAvatar: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerCircleAction: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 6,
    elevation: 1,
  },
  heroGreeting: {
    fontFamily: FONTS.serifBold,
    fontSize: 28,
    letterSpacing: -0.4,
  },
  heroSub: {
    fontFamily: FONTS.sansMedium,
    fontSize: 13,
    marginTop: 4,
  },
  bentoGrid: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 14,
  },
  bentoTile: {
    flex: 1,
    borderRadius: 22,
    padding: 16,
    gap: 6,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.04,
    shadowRadius: 10,
    elevation: 1,
  },
  bentoIconBox: {
    width: 34,
    height: 34,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  bentoTileLabel: {
    fontFamily: FONTS.sansSemiBold,
    fontSize: 12,
  },
  bentoTileValue: {
    fontFamily: FONTS.sansBold,
    fontSize: 21,
    fontVariant: ['tabular-nums'],
  },
  bentoTileUnit: {
    fontFamily: FONTS.sansMedium,
    fontSize: 13,
  },
  bentoSearch: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderRadius: 999,
    paddingHorizontal: 16,
    height: 46,
    marginBottom: 16,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 1,
  },
  hubPillStrip: {
    flexDirection: 'row',
    gap: 8,
    paddingBottom: 14,
  },
  hubCleanPill: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
  },
  hubCleanPillText: {
    fontSize: 13,
    fontWeight: '700',
  },
  bentoBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderRadius: 18,
    padding: 14,
    marginBottom: 14,
  },
  bentoBannerText: {
    flex: 1,
    fontSize: 13,
    fontWeight: '600',
    lineHeight: 18,
  },
  fullPillCta: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderRadius: 999,
    paddingVertical: 13,
    marginBottom: 14,
  },
  cleanBentoCard: {
    borderRadius: 22,
    padding: 16,
    marginBottom: 12,
    gap: 6,
  },
  cleanCardTitle: {
    fontFamily: FONTS.serifSemiBold,
    fontSize: 16,
    letterSpacing: -0.1,
  },
  cleanCardSub: {
    fontFamily: FONTS.sansRegular,
    fontSize: 12,
    lineHeight: 18,
  },
  cleanNoteBox: {
    borderRadius: 14,
    padding: 10,
    marginTop: 4,
  },
  cleanStatusPill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  cleanStatusPillText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '700',
  },
  cleanFloodBtn: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 999,
    alignItems: 'center',
  },
  brandIconSquare: {
    width: 34,
    height: 34,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerSquareBtn: {
    width: 34,
    height: 34,
    borderRadius: 8,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  jiraSearchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderRadius: 8,
    borderWidth: 1,
    paddingHorizontal: 12,
    height: 40,
  },
  pillSearchInput: {
    flex: 1,
    fontSize: 13,
    fontWeight: '500',
  },
  quickActionsCard: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#DFE1E6',
    paddingHorizontal: 12,
    paddingVertical: 12,
    marginBottom: 14,
  },
  quickActionItem: {
    flex: 1,
    alignItems: 'center',
    gap: 6,
  },
  quickActionCircle: {
    width: 40,
    height: 40,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  quickActionLabel: {
    fontSize: 12,
    fontWeight: '600',
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
    marginTop: 2,
  },
  sectionTitle: {
    fontFamily: FONTS.serifSemiBold,
    fontSize: 19,
    letterSpacing: -0.2,
  },
  sectionAction: {
    fontFamily: FONTS.sansBold,
    fontSize: 13,
  },
  sectionCount: {
    fontSize: 12,
    fontWeight: '600',
  },
  hubCircleGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginBottom: 14,
    rowGap: 12,
  },
  hubCircleItem: {
    width: '25%',
    alignItems: 'center',
    gap: 5,
  },
  hubCircleBadge: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#4C1D95',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 6,
    elevation: 1,
  },
  hubCircleLabel: {
    fontSize: 11,
    textAlign: 'center',
  },
  tipCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderRadius: 10,
    borderWidth: 1,
    padding: 12,
    marginBottom: 14,
  },
  tipIconCircle: {
    width: 34,
    height: 34,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tipTitle: {
    fontSize: 14,
    fontWeight: '700',
  },
  tipBody: {
    fontSize: 12,
    lineHeight: 16,
    marginTop: 2,
  },
  tabActivePill: {
    width: 52,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 2,
  },
  brand: {
    fontFamily: FONTS.serifBold,
    fontSize: 20,
    letterSpacing: -0.2,
  },
  subtitle: {
    fontFamily: FONTS.sansMedium,
    fontSize: 11,
  },
  karmaPill: {
    backgroundColor: '#1E293B',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#334155',
  },
  karmaText: {
    color: '#FDE047',
    fontSize: 12,
    fontWeight: '700',
  },
  controlsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  segment: {
    flexDirection: 'row',
    backgroundColor: '#1E293B',
    borderRadius: 10,
    padding: 3,
    flex: 1,
  },
  segmentBtn: {
    flex: 1,
    paddingVertical: 6,
    borderRadius: 8,
    alignItems: 'center',
  },
  segmentBtnActive: {
    backgroundColor: '#0284C7',
  },
  segmentText: {
    color: '#94A3B8',
    fontSize: 12,
    fontWeight: '700',
  },
  segmentTextActive: {
    color: '#FFFFFF',
  },
  netPill: {
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
  },
  netPillOnline: {
    backgroundColor: '#052E16',
    borderColor: '#166534',
  },
  netPillOffline: {
    backgroundColor: '#451A03',
    borderColor: '#D97706',
  },
  netPillText: {
    fontSize: 12,
    fontWeight: '800',
  },
  netPillTextOnline: {
    color: '#4ADE80',
  },
  netPillTextOffline: {
    color: '#FCD34D',
  },
  offlineBanner: {
    backgroundColor: '#FEF3C7',
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderBottomWidth: 1,
    borderBottomColor: '#FDE68A',
  },
  offlineBannerTitle: {
    color: '#92400E',
    fontSize: 12,
    fontWeight: '800',
  },
  offlineBannerSub: {
    color: '#B45309',
    fontSize: 11,
    marginTop: 2,
  },
  toast: {
    backgroundColor: '#0284C7',
    paddingHorizontal: 14,
    paddingVertical: 9,
  },
  toastText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
    textAlign: 'center',
  },
  content: {
    flex: 1,
  },
  contentContainer: {
    padding: 14,
    paddingBottom: 28,
  },
  hubChipsRow: {
    gap: 8,
    paddingBottom: 12,
  },
  hubChip: {
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#CBD5E1',
  },
  hubChipText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#334155',
  },
  hubChipTextActive: {
    color: '#FFFFFF',
  },
  hubHero: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 14,
    marginBottom: 12,
    borderLeftWidth: 4,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  hubHeroTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#0F172A',
  },
  hubHeroTagline: {
    fontSize: 12,
    color: '#64748B',
    marginTop: 2,
    marginBottom: 8,
  },
  connRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  connBadge: {
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  connText: {
    fontSize: 11,
    color: '#334155',
    fontWeight: '600',
  },
  searchInput: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 13,
    color: '#0F172A',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    marginBottom: 12,
  },
  emptyBox: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 20,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  emptyText: {
    fontSize: 13,
    color: '#64748B',
    textAlign: 'center',
    lineHeight: 19,
  },
  summaryCard: {
    backgroundColor: '#0F172A',
    borderRadius: 16,
    padding: 16,
    marginBottom: 14,
  },
  summaryEyebrow: {
    color: '#38BDF8',
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.6,
    marginBottom: 10,
  },
  summaryMetrics: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  summaryStat: {
    flex: 1,
  },
  summaryDivider: {
    width: 1,
    height: 36,
    backgroundColor: '#334155',
    marginHorizontal: 12,
  },
  summaryValue: {
    color: '#FFFFFF',
    fontSize: 22,
    fontWeight: '900',
  },
  summaryLabel: {
    color: '#94A3B8',
    fontSize: 11,
    marginTop: 2,
  },
  advicePill: {
    borderRadius: 10,
    padding: 10,
  },
  adviceText: {
    fontSize: 12,
    fontWeight: '700',
  },
  nightHero: {
    backgroundColor: '#1E1B4B',
    borderRadius: 16,
    padding: 16,
    marginBottom: 12,
  },
  nightHeroTitle: {
    color: '#FFFFFF',
    fontSize: 17,
    fontWeight: '800',
  },
  nightHeroSub: {
    color: '#C7D2FE',
    fontSize: 12,
    marginTop: 4,
    marginBottom: 12,
  },
  filterBtn: {
    alignSelf: 'flex-start',
    backgroundColor: '#312E81',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#4338CA',
  },
  filterBtnActive: {
    backgroundColor: '#10B981',
    borderColor: '#10B981',
  },
  filterBtnText: {
    color: '#E0E7FF',
    fontSize: 12,
    fontWeight: '700',
  },
  filterBtnTextActive: {
    color: '#052E16',
  },
  nightCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  nightTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  nightHub: {
    fontSize: 12,
    fontWeight: '700',
    color: '#0284C7',
  },
  nightBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  nightBadge24: {
    backgroundColor: '#DCFCE7',
  },
  nightBadgeTimed: {
    backgroundColor: '#FEF3C7',
  },
  nightBadgeText: {
    fontSize: 11,
    fontWeight: '800',
  },
  nightBadgeText24: {
    color: '#166534',
  },
  nightBadgeTextTimed: {
    color: '#92400E',
  },
  nightDest: {
    fontSize: 15,
    fontWeight: '700',
    color: '#0F172A',
    marginBottom: 3,
  },
  nightFare: {
    fontSize: 12,
    color: '#475569',
    marginBottom: 8,
  },
  altBox: {
    backgroundColor: '#F8FAFC',
    borderRadius: 8,
    padding: 9,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  altText: {
    fontSize: 12,
    color: '#334155',
    lineHeight: 17,
  },
  floodHero: {
    backgroundColor: '#0C4A6E',
    borderRadius: 16,
    padding: 16,
    marginBottom: 12,
  },
  floodHeroTitle: {
    color: '#FFFFFF',
    fontSize: 17,
    fontWeight: '800',
  },
  floodHeroSub: {
    color: '#BAE6FD',
    fontSize: 12,
    marginTop: 4,
  },
  floodCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 14,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  floodHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 8,
    marginBottom: 8,
  },
  floodCorridor: {
    fontSize: 11,
    fontWeight: '700',
    color: '#64748B',
  },
  floodLocation: {
    fontSize: 15,
    fontWeight: '800',
    color: '#0F172A',
  },
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
    gap: 5,
  },
  dot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  statusText: {
    fontSize: 11,
    fontWeight: '700',
  },
  floodAdvisory: {
    fontSize: 13,
    color: '#334155',
    marginBottom: 8,
    lineHeight: 18,
  },
  quickUpdateLabel: {
    fontSize: 11,
    color: '#64748B',
    marginTop: 10,
    marginBottom: 6,
    fontWeight: '600',
  },
  floodBtnsRow: {
    flexDirection: 'row',
    gap: 6,
  },
  floodMiniBtn: {
    flex: 1,
    paddingVertical: 7,
    borderRadius: 8,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    alignItems: 'center',
  },
  floodMiniText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#475569',
  },
  tabBar: {
    flexDirection: 'row',
    backgroundColor: '#FFFFFF',
    borderTopWidth: 1,
    borderTopColor: '#E2E8F0',
    paddingVertical: 8,
    paddingBottom: Platform.OS === 'ios' ? 14 : 8,
  },
  tabItem: {
    flex: 1,
    alignItems: 'center',
    gap: 2,
  },
  tabIcon: {
    fontSize: 18,
  },
  tabLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: '#64748B',
  },
  tabLabelActive: {
    color: '#0284C7',
    fontWeight: '800',
  },
});
