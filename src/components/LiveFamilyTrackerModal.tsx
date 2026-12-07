import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useState } from 'react';
import { Linking, Modal, Platform, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { FONTS, getTheme } from '../theme';
import {
  fetchLiveFamilyPosition,
  hasLiveTrackerBackend,
} from '../utils/liveFamilyTracker';
import { fetchOsrmRoadRoute, LatLngPoint } from '../utils/osrmRouting';
import { WebLeafletMap } from './WebLeafletMap';

export interface FamilyTrackParams {
  token: string;
  dest: string;
  lat?: string;
  lng?: string;
  destLat?: string;
  destLng?: string;
  km?: string;
  eta?: string;
}

interface Props {
  track: FamilyTrackParams | null;
  darkMode: boolean;
  onClose: () => void;
}

// Smooth demo highway path (Cavite City -> Coastal Road -> PITX -> One Ayala) for BP-DEMO1 / local preview
const DEMO_PATH: LatLngPoint[] = [
  { latitude: 14.482, longitude: 120.896 },
  { latitude: 14.468, longitude: 120.918 },
  { latitude: 14.455, longitude: 120.942 },
  { latitude: 14.478, longitude: 120.968 },
  { latitude: 14.496, longitude: 120.982 },
  { latitude: 14.5101, longitude: 120.9911 },
  { latitude: 14.531, longitude: 120.998 },
  { latitude: 14.542, longitude: 121.012 },
  { latitude: 14.5504, longitude: 121.0282 },
];

export const LiveFamilyTrackerModal: React.FC<Props> = ({ track, darkMode, onClose }) => {
  const t = getTheme(darkMode);
  const [livePos, setLivePos] = useState<LatLngPoint>({
    latitude: Number(track?.lat) || 14.5101,
    longitude: Number(track?.lng) || 120.9911,
  });
  const [destName, setDestName] = useState(track?.dest || 'Destination');
  const [destPos, setDestPos] = useState<LatLngPoint>({
    latitude: Number(track?.destLat) || 14.5504,
    longitude: Number(track?.destLng) || 121.0282,
  });
  const [etaMins, setEtaMins] = useState(Number(track?.eta) || 28);
  const [distanceKm, setDistanceKm] = useState(Number(track?.km) || 12.4);
  const [ageSecs, setAgeSecs] = useState(0);
  const [statusLabel, setStatusLabel] = useState<'live' | 'snapshot' | 'demo' | 'ended'>('live');
  const [roadCoords, setRoadCoords] = useState<LatLngPoint[]>([]);
  const [flyTrigger, setFlyTrigger] = useState(0);

  // ONLY animate demo movement for the explicit BP-DEMO1 showcase link — NEVER fake movement on real user links!
  const isDemoMode = track?.token?.toUpperCase() === 'BP-DEMO1';
  const hasBackend = hasLiveTrackerBackend();

  // Reset initial state when track changes
  useEffect(() => {
    if (!track) return;
    setLivePos({
      latitude: Number(track.lat) || DEMO_PATH[0].latitude,
      longitude: Number(track.lng) || DEMO_PATH[0].longitude,
    });
    setDestName(track.dest || 'One Ayala, Makati');
    setDestPos({
      latitude: Number(track.destLat) || 14.5504,
      longitude: Number(track.destLng) || 121.0282,
    });
    setEtaMins(Number(track.eta) || 0);
    setDistanceKm(Number(track.km) || 0);
    setStatusLabel(isDemoMode ? 'demo' : hasBackend ? 'live' : 'snapshot');
  }, [track, isDemoMode, hasBackend]);

  // Fetch road-snapped OSRM polyline ONCE per trip destination (no repeated camera jerks!)
  useEffect(() => {
    if (!track) return;
    if (!hasBackend) {
      // No live server configured yet — stay 100% stationary at the commuter's exact real GPS pin!
      return;
    }

    let cancelled = false;
    const startPt = isDemoMode ? DEMO_PATH[0] : livePos;
    fetchOsrmRoadRoute([startPt, destPos], false).then((res) => {
      if (!cancelled && res.coordinates.length >= 2) {
        setRoadCoords(res.coordinates);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [track, isDemoMode, destPos.latitude, destPos.longitude]);

  // Poll live backend every 5s OR glide smoothly along the actual road polyline in Demo Mode
  useEffect(() => {
    if (!track) return;

    if (isDemoMode) {
      const path = roadCoords.length >= 4 ? roadCoords : DEMO_PATH;
      let stepIdx = 0;
      const stepStride = Math.max(1, Math.floor(path.length / 45));
      const timer = setInterval(() => {
        stepIdx = (stepIdx + stepStride) % path.length;
        const pt = path[stepIdx];
        setLivePos(pt);
        const remainingRatio = Math.max(0.05, (path.length - 1 - stepIdx) / (path.length - 1));
        setEtaMins(Math.max(2, Math.round(35 * remainingRatio)));
        setDistanceKm(Number((18.2 * remainingRatio).toFixed(1)));
        setAgeSecs(0);
      }, 900);
      return () => clearInterval(timer);
    }

    if (!hasBackend) {
      // No live server configured yet — stay 100% stationary at the commuter's exact real GPS pin!
      return;
    }

    let cancelled = false;
    const poll = async () => {
      const res = await fetchLiveFamilyPosition(track.token);
      if (cancelled || !res) return;
      if (!res.active) {
        setStatusLabel('ended');
        return;
      }
      setStatusLabel('live');
      setLivePos({ latitude: res.lat, longitude: res.lng });
      if (res.dest) setDestName(res.dest);
      if (res.destLat && res.destLng) {
        setDestPos({ latitude: res.destLat, longitude: res.destLng });
      }
      if (typeof res.etaMins === 'number' && res.etaMins > 0) setEtaMins(res.etaMins);
      if (typeof res.distanceKm === 'number' && res.distanceKm > 0) setDistanceKm(res.distanceKm);
      setAgeSecs(res.ageSecs ?? 0);
    };

    poll();
    const timer = setInterval(poll, 5000);
    const secTicker = setInterval(() => setAgeSecs((s) => s + 1), 1000);
    return () => {
      cancelled = true;
      clearInterval(timer);
      clearInterval(secTicker);
    };
  }, [track, isDemoMode, roadCoords]);

  if (!track) return null;

  return (
    <Modal visible animationType="slide" onRequestClose={onClose}>
      <View style={[styles.container, { backgroundColor: t.bg }]}>
        {/* Top Floating Status Bar */}
        <View style={styles.topOverlay} pointerEvents="box-none">
          <View style={[styles.livePill, { backgroundColor: t.surface, borderColor: t.border }]}>
            <View
              style={[
                styles.liveDot,
                {
                  backgroundColor:
                    statusLabel === 'ended'
                      ? '#9CA3AF'
                      : statusLabel === 'demo'
                      ? '#6366F1'
                      : statusLabel === 'snapshot'
                      ? '#0EA5E9'
                      : '#10B981',
                },
              ]}
            />
            <Text style={[styles.livePillText, { color: t.text }]}>
              {statusLabel === 'ended'
                ? 'Trip Ended'
                : statusLabel === 'demo'
                ? `DEMO PREVIEW · ${track.token}`
                : statusLabel === 'snapshot'
                ? `GPS Pin Shared · ${track.token}`
                : `LIVE · Updated ${ageSecs}s ago`}
            </Text>
          </View>

          <TouchableOpacity
            onPress={onClose}
            style={[styles.closeCircle, { backgroundColor: t.surface, borderColor: t.border }]}
          >
            <Ionicons name="close" size={20} color={t.text} />
          </TouchableOpacity>
        </View>

        {/* Full-Height Interactive Moving Map */}
        <View style={styles.mapArea}>
          {Platform.OS === 'web' ? (
            <WebLeafletMap
              darkMode={darkMode}
              hubs={[]}
              selectedHubId=""
              myLocation={livePos}
              customDest={{
                name: destName,
                latitude: destPos.latitude,
                longitude: destPos.longitude,
              }}
              roadCoords={roadCoords}
              flyToTrigger={flyTrigger}
              onSelectHub={() => {}}
            />
          ) : (
            <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
              <Text style={{ color: t.text, fontFamily: FONTS.sansBold }}>
                Live GPS: {livePos.latitude.toFixed(5)}, {livePos.longitude.toFixed(5)}
              </Text>
            </View>
          )}

          {/* Re-center on moving commuter dot */}
          <TouchableOpacity
            onPress={() => setFlyTrigger((n) => n + 1)}
            style={[styles.locateBtn, { backgroundColor: t.surface, borderColor: t.border }]}
          >
            <Ionicons name="locate" size={18} color={t.accentText} />
          </TouchableOpacity>
        </View>

        {/* Bottom Grab-Style Live Trip Sheet */}
        <View style={[styles.bottomSheet, { backgroundColor: t.surface, borderColor: t.border }]}>
          <View style={styles.sheetTopRow}>
            <View style={{ flex: 1 }}>
              <Text style={[styles.kicker, { color: t.textMuted }]}>
                FAMILY SAFETY SESSION · {track.token}
              </Text>
              <Text style={[styles.destHeading, { color: t.text }]} numberOfLines={1}>
                Heading to {destName}
              </Text>
            </View>
            <View style={[styles.etaBadge, { backgroundColor: t.accentSoft }]}>
              <Text style={[styles.etaBadgeText, { color: t.accentText }]}>~{etaMins} min</Text>
            </View>
          </View>

          <Text style={[styles.metaSub, { color: t.textSecondary }]}>
            {distanceKm > 0 ? `${distanceKm} km remaining · ` : ''}
            GPS {livePos.latitude.toFixed(4)}, {livePos.longitude.toFixed(4)}
          </Text>

          {statusLabel === 'snapshot' ? (
            <Text style={[styles.demoNote, { color: t.textMuted }]}>
              Showing commuter's exact shared GPS pin (stationary). Connect your free Cloudflare Worker URL in .env to enable 5-second live moving updates.
            </Text>
          ) : statusLabel === 'demo' ? (
            <Text style={[styles.demoNote, { color: t.textMuted }]}>
              Demo preview (BP-DEMO1). Real user links never simulate movement.
            </Text>
          ) : null}

          <View style={styles.btnRow}>
            <TouchableOpacity
              onPress={() =>
                Linking.openURL(
                  `https://maps.google.com/?q=${livePos.latitude.toFixed(5)},${livePos.longitude.toFixed(5)}`
                ).catch(() => {})
              }
              style={[styles.primaryBtn, { backgroundColor: t.accent }]}
            >
              <Ionicons name="navigate-outline" size={15} color={t.accentContrast} />
              <Text style={[styles.primaryBtnText, { color: t.accentContrast }]}>
                Open Pin in Maps
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={onClose}
              style={[styles.secondaryBtn, { backgroundColor: t.pillBg }]}
            >
              <Text style={[styles.secondaryBtnText, { color: t.text }]}>Close</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1 },
  topOverlay: {
    position: 'absolute',
    top: Platform.OS === 'ios' ? 54 : 18,
    left: 16,
    right: 16,
    zIndex: 20,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  livePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 999,
    borderWidth: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.12,
    shadowRadius: 8,
    elevation: 4,
  },
  liveDot: {
    width: 9,
    height: 9,
    borderRadius: 5,
  },
  livePillText: {
    fontFamily: FONTS.sansBold,
    fontSize: 12,
  },
  closeCircle: {
    width: 38,
    height: 38,
    borderRadius: 19,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.12,
    shadowRadius: 8,
    elevation: 4,
  },
  mapArea: {
    flex: 1,
    position: 'relative',
  },
  locateBtn: {
    position: 'absolute',
    right: 16,
    bottom: 16,
    width: 42,
    height: 42,
    borderRadius: 21,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.14,
    shadowRadius: 8,
    elevation: 4,
  },
  bottomSheet: {
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    borderTopWidth: 1,
    padding: 20,
    paddingBottom: Platform.OS === 'ios' ? 32 : 22,
    gap: 8,
  },
  sheetTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  kicker: {
    fontFamily: FONTS.sansBold,
    fontSize: 10,
    letterSpacing: 0.6,
  },
  destHeading: {
    fontFamily: FONTS.sansBold,
    fontSize: 18,
    marginTop: 2,
  },
  etaBadge: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  etaBadgeText: {
    fontFamily: FONTS.sansBold,
    fontSize: 12,
  },
  metaSub: {
    fontFamily: FONTS.sansMedium,
    fontSize: 12,
  },
  demoNote: {
    fontFamily: FONTS.sansRegular,
    fontSize: 11,
    lineHeight: 16,
  },
  btnRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 6,
  },
  primaryBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderRadius: 999,
    paddingVertical: 12,
  },
  primaryBtnText: {
    fontFamily: FONTS.sansBold,
    fontSize: 13,
  },
  secondaryBtn: {
    paddingHorizontal: 18,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryBtnText: {
    fontFamily: FONTS.sansBold,
    fontSize: 13,
  },
});
