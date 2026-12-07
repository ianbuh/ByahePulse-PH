import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Location from 'expo-location';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Image,
  Keyboard,
  KeyboardAvoidingView,
  Linking,
  Modal,
  Platform,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  Vibration,
  View,
} from 'react-native';
import type MapViewType from 'react-native-maps';
import type { Region } from 'react-native-maps';
import { WebLeafletMap } from './WebLeafletMap';

const RNMaps = Platform.OS === 'web' ? null : require('react-native-maps');
const MapView = RNMaps?.default;
const Circle = RNMaps?.Circle;
const Marker = RNMaps?.Marker;
const Polyline = RNMaps?.Polyline;
import { IS_PRODUCTION_LIVE_ONLY } from '../config/runtimeConfig';
import { FONTS, getTheme } from '../theme';
import { RouteBay } from '../types';
import { fetchOsrmRoadRoute, LatLngPoint } from '../utils/osrmRouting';
import {
  BUS_OPERATORS,
  BusOperatorId,
  fetchLiveBusBeacons,
  formatSeatLabel,
  generateAnonymousBeaconId,
  getBusOperatorMeta,
  getValidOperatorsForCorridor,
  LiveBusBeacon,
  pushLiveBusBeacon,
  SeatStatus,
  stopLiveBusBeacon,
} from '../utils/liveBusBeacons';

const BUS_OPERATOR_ICONS: Record<BusOperatorId, any> = {
  saulog: require('../../assets/buses/saulog.png'),
  'baby-bus': require('../../assets/buses/baby-bus.png'),
  carousel: require('../../assets/buses/carousel.png'),
  ejeep: require('../../assets/buses/ejeep.png'),
  p2p: require('../../assets/buses/p2p.png'),
};
import { pushLiveFamilyPosition, stopLiveFamilySession } from '../utils/liveFamilyTracker';
import { triggerParaAlert } from '../utils/paraAlert';
import { fetchAiCommuteOptions } from '../utils/aiCommutePlanner';
import {
  buildFamilyShareMessage,
  buildMultiOptionCommuteRoutes,
  CommuteRouteOption,
  formatEtaMinutes,
  generatePrivateFamilyToken,
  geocodeExactPhilippineAddress,
  GeocodedPlace,
  reverseGeocodeExactAddress,
  searchPhilippinePlaces,
  StepTransportMode,
} from '../utils/phGeocoder';

export interface ParaTarget {
  name: string;
  latitude: number;
  longitude: number;
  radiusMeters: number;
}

interface Props {
  darkMode: boolean;
  isOffline: boolean;
  isStudent?: boolean;
  paraTarget: ParaTarget | null;
  previewRoute: RouteBay | null;
  onClearPreviewRoute: () => void;
  onSetPara: (target: ParaTarget | null) => void;
  onToggleBeacon: (routeName: string) => void;
  beaconActive: boolean;
}

interface HubPoint {
  id: string;
  label: string;
  region: string;
  latitude: number;
  longitude: number;
  color: string;
  info: string;
  stops: { name: string; latitude: number; longitude: number }[];
}

const INITIAL_REGION: Region = {
  latitude: 14.38,
  longitude: 121.05,
  latitudeDelta: 1.0,
  longitudeDelta: 0.9,
};

const HUB_POINTS: HubPoint[] = [
  {
    id: 'pitx',
    label: 'PITX',
    region: 'NCR South',
    latitude: 14.5101,
    longitude: 120.9911,
    color: '#0D9488',
    info: 'LRT-1 Asia World · Gate 1 Cavite · EDSA Carousel · Batangas / Lucena',
    stops: [
      { name: 'PITX Gate 1', latitude: 14.5101, longitude: 120.9911 },
      { name: 'SM City Bacoor', latitude: 14.4455, longitude: 120.9532 },
      { name: 'Lumina Imus', latitude: 14.422, longitude: 120.941 },
      { name: 'Robinsons Imus', latitude: 14.4064, longitude: 120.9395 },
      { name: 'The District Imus', latitude: 14.3712, longitude: 120.939 },
    ],
  },
  {
    id: 'one-ayala',
    label: 'One Ayala',
    region: 'NCR Makati',
    latitude: 14.5504,
    longitude: 121.0282,
    color: '#0EA5E9',
    info: 'MRT-3 Ayala · BGC Bus · SLEX Alabang / Laguna / Batangas',
    stops: [
      { name: 'One Ayala', latitude: 14.5504, longitude: 121.0282 },
      { name: 'Alabang VTX', latitude: 14.4176, longitude: 121.0454 },
      { name: 'Crossing Calamba', latitude: 14.2117, longitude: 121.1653 },
    ],
  },
  {
    id: 'cubao',
    label: 'Cubao',
    region: 'NCR East',
    latitude: 14.6213,
    longitude: 121.0531,
    color: '#0EA5E9',
    info: 'MRT-3 · LRT-2 · Antipolo/Rizal & North Express Terminals',
    stops: [
      { name: 'Araneta Cubao', latitude: 14.6213, longitude: 121.0531 },
      { name: 'Masinag LRT-2', latitude: 14.6258, longitude: 121.121 },
      { name: 'Robinsons Antipolo', latitude: 14.5873, longitude: 121.1758 },
    ],
  },
  {
    id: 'lrt-mrt',
    label: 'Tayuman LRT-1',
    region: 'NCR Rail',
    latitude: 14.6167,
    longitude: 120.9827,
    color: '#EAB308',
    info: 'LRT-1 Tayuman → Central → Gil Puyat → Asia World (PITX)',
    stops: [
      { name: 'Tayuman LRT-1', latitude: 14.6167, longitude: 120.9827 },
      { name: 'Central Terminal', latitude: 14.5928, longitude: 120.9816 },
      { name: 'Gil Puyat', latitude: 14.5541, longitude: 120.9972 },
      { name: 'Asia World (PITX)', latitude: 14.5101, longitude: 120.9911 },
    ],
  },
  {
    id: 'cavite-imus',
    label: 'Imus / Bacoor',
    region: 'Cavite',
    latitude: 14.4064,
    longitude: 120.9395,
    color: '#10B981',
    info: 'CAVITEX & Aguinaldo Hwy · Lumina, Robinsons Imus, SM Bacoor',
    stops: [
      { name: 'Robinsons Imus', latitude: 14.4064, longitude: 120.9395 },
      { name: 'SM Bacoor', latitude: 14.4455, longitude: 120.9532 },
      { name: 'CAVITEX / Coastal', latitude: 14.475, longitude: 120.974 },
      { name: 'PITX', latitude: 14.5101, longitude: 120.9911 },
    ],
  },
  {
    id: 'laguna-calamba',
    label: 'Calamba',
    region: 'Laguna',
    latitude: 14.2117,
    longitude: 121.1653,
    color: '#14B8A6',
    info: 'SLEX Southbound · Balibago, Nuvali & Crossing Calamba (24/7)',
    stops: [
      { name: 'Crossing Calamba', latitude: 14.2117, longitude: 121.1653 },
      { name: 'Balibago Sta. Rosa', latitude: 14.282, longitude: 121.113 },
      { name: 'Alabang VTX', latitude: 14.4176, longitude: 121.0454 },
    ],
  },
  {
    id: 'batangas-grand',
    label: 'Batangas Grand',
    region: 'Batangas',
    latitude: 13.7885,
    longitude: 121.0642,
    color: '#F59E0B',
    info: 'STAR Tollway Express · SM Lipa & Batangas Grand (24/7)',
    stops: [
      { name: 'Batangas Grand', latitude: 13.7885, longitude: 121.0642 },
      { name: 'SM Lipa STAR', latitude: 13.9411, longitude: 121.1631 },
      { name: 'Calamba SLEX', latitude: 14.2117, longitude: 121.1653 },
    ],
  },
  {
    id: 'quezon-lucena',
    label: 'Lucena Grand',
    region: 'Quezon',
    latitude: 13.9414,
    longitude: 121.6244,
    color: '#EC4899',
    info: 'Maharlika Hwy · Sariaya, Candelaria, Tiaong & Lucena Grand (24/7)',
    stops: [
      { name: 'Lucena Grand', latitude: 13.9414, longitude: 121.6244 },
      { name: 'San Pablo', latitude: 14.0683, longitude: 121.3256 },
      { name: 'Calamba SLEX', latitude: 14.2117, longitude: 121.1653 },
    ],
  },
  {
    id: 'central-luzon-north',
    label: 'Clark / Dau (R3)',
    region: 'Region III · Pampanga',
    latitude: 15.1778,
    longitude: 120.5887,
    color: '#0284C7',
    info: 'NLEX · SCTEX · TPLEX Gateway to Tarlac, Subic, Cabanatuan & Baguio',
    stops: [
      { name: 'Dau / SM Clark', latitude: 15.1778, longitude: 120.5887 },
      { name: 'San Fernando', latitude: 15.0594, longitude: 120.6994 },
      { name: 'SM North EDSA', latitude: 14.6565, longitude: 121.0305 },
    ],
  },
  {
    id: 'cavite-city-hub',
    label: 'Cavite City (R4A)',
    region: 'Region IV-A · Cavite',
    latitude: 14.4791,
    longitude: 120.8969,
    color: '#7C3AED',
    info: 'Saulog CAVITEX Express · Cavite Baby Buses (Naic/Tanza/Rosario/SM Bacoor/Zapote) · Jeeps',
    stops: [
      { name: 'Cavite City', latitude: 14.4791, longitude: 120.8969 },
      { name: 'Noveleta / Kawit', latitude: 14.4281, longitude: 120.8803 },
      { name: 'PITX', latitude: 14.5101, longitude: 120.9911 },
    ],
  },
  {
    id: 'rizal-antipolo',
    label: 'Antipolo / Rizal (R4A)',
    region: 'Region IV-A · Rizal',
    latitude: 14.5873,
    longitude: 121.1758,
    color: '#8B5CF6',
    info: 'LRT-2 Masinag · Robinsons Antipolo · Cainta / Taytay / San Mateo',
    stops: [
      { name: 'Robinsons Antipolo', latitude: 14.5873, longitude: 121.1758 },
      { name: 'Masinag LRT-2', latitude: 14.6258, longitude: 121.121 },
      { name: 'Araneta Cubao', latitude: 14.6213, longitude: 121.0531 },
    ],
  },
  {
    id: 'bulacan-malolos',
    label: 'Malolos / Bulacan (R3)',
    region: 'Region III · Bulacan',
    latitude: 14.8527,
    longitude: 120.816,
    color: '#0EA5E9',
    info: 'Baliwag Transit · First North Luzon · NLEX Bocaue / Malolos / SJDM',
    stops: [
      { name: 'Malolos Crossing', latitude: 14.8527, longitude: 120.816 },
      { name: 'NLEX Bocaue', latitude: 14.798, longitude: 120.928 },
      { name: 'Monumento / Cubao', latitude: 14.6543, longitude: 120.9839 },
    ],
  },
  {
    id: 'bataan-balanga',
    label: 'Balanga / Bataan (R3)',
    region: 'Region III · Bataan',
    latitude: 14.676,
    longitude: 120.5363,
    color: '#0D9488',
    info: 'Genesis & Bataan Transit · Balanga, Mariveles & Dinalupihan (24/7)',
    stops: [
      { name: 'Balanga Terminal', latitude: 14.676, longitude: 120.5363 },
      { name: 'San Fernando', latitude: 15.0594, longitude: 120.6994 },
      { name: 'Araneta Cubao', latitude: 14.6213, longitude: 121.0531 },
    ],
  },
  {
    id: 'zambales-subic',
    label: 'Subic / Olongapo (R3)',
    region: 'Region III · Zambales',
    latitude: 14.8294,
    longitude: 120.2828,
    color: '#2563EB',
    info: 'Victory Liner SCTEX Express · Harbor Point / Olongapo / Iba',
    stops: [
      { name: 'Olongapo / Subic', latitude: 14.8294, longitude: 120.2828 },
      { name: 'SCTEX Dinalupihan', latitude: 14.878, longitude: 120.465 },
      { name: 'Araneta Cubao', latitude: 14.6213, longitude: 121.0531 },
    ],
  },
  {
    id: 'nueva-ecija-cabanatuan',
    label: 'Cabanatuan (R3)',
    region: 'Region III · Nueva Ecija',
    latitude: 15.4865,
    longitude: 120.9679,
    color: '#D97706',
    info: 'Five Star & Baliwag Transit · SCTEX / Cabanatuan / Gapan / San Jose',
    stops: [
      { name: 'Cabanatuan Central', latitude: 15.4865, longitude: 120.9679 },
      { name: 'Gapan', latitude: 15.307, longitude: 120.946 },
      { name: 'Araneta Cubao', latitude: 14.6213, longitude: 121.0531 },
    ],
  },
  {
    id: 'tarlac-city',
    label: 'Tarlac City (R3)',
    region: 'Region III · Tarlac',
    latitude: 15.4802,
    longitude: 120.5979,
    color: '#16A34A',
    info: 'Solid North / Victory Liner · SM Tarlac, Siesta & TPLEX Gateway',
    stops: [
      { name: 'Siesta / SM Tarlac', latitude: 15.4802, longitude: 120.5979 },
      { name: 'Dau Terminal', latitude: 15.1778, longitude: 120.5887 },
      { name: 'Araneta Cubao', latitude: 14.6213, longitude: 121.0531 },
    ],
  },
  {
    id: 'aurora-baler',
    label: 'Baler / Aurora (R3)',
    region: 'Region III · Aurora',
    latitude: 15.7581,
    longitude: 121.5622,
    color: '#EC4899',
    info: 'Genesis JoyBus Deluxe · Cubao ↔ Baler Central Terminal',
    stops: [
      { name: 'Baler Terminal', latitude: 15.7581, longitude: 121.5622 },
      { name: 'Cabanatuan', latitude: 15.4865, longitude: 120.9679 },
      { name: 'Araneta Cubao', latitude: 14.6213, longitude: 121.0531 },
    ],
  },
];

const LRT1_LINE = [
  { latitude: 14.6575, longitude: 121.0211 },
  { latitude: 14.6167, longitude: 120.9827 },
  { latitude: 14.5928, longitude: 120.9816 },
  { latitude: 14.5541, longitude: 120.9972 },
  { latitude: 14.5343, longitude: 120.9983 },
  { latitude: 14.5101, longitude: 120.9911 },
];

const MRT3_LINE = [
  { latitude: 14.6565, longitude: 121.0305 },
  { latitude: 14.6213, longitude: 121.0531 },
  { latitude: 14.5869, longitude: 121.0567 },
  { latitude: 14.5504, longitude: 121.0282 },
  { latitude: 14.5378, longitude: 121.0014 },
];

const LRT2_LINE = [
  { latitude: 14.6035, longitude: 120.9834 },
  { latitude: 14.6213, longitude: 121.0531 },
  { latitude: 14.6258, longitude: 121.121 },
];

const FLOOD_ZONES = [
  { id: 'f1', name: 'España UST', latitude: 14.6096, longitude: 120.9899, color: 'rgba(220,38,38,0.35)', stroke: '#DC2626' },
  { id: 'f2', name: 'Taft Pedro Gil', latitude: 14.5794, longitude: 120.9882, color: 'rgba(220,38,38,0.35)', stroke: '#DC2626' },
  { id: 'f3', name: 'Talaba / SM Bacoor', latitude: 14.4455, longitude: 120.9532, color: 'rgba(245,158,11,0.35)', stroke: '#F59E0B' },
];

const RECENT_TRIPS_KEY = '@byahepulse_recent_trips_v1';

interface SavedTrip {
  id: string;
  fromName: string;
  fromLat: number;
  fromLng: number;
  toPlace: GeocodedPlace;
}

export function isRailPastCutoffNow(): boolean {
  const now = new Date();
  const mins = now.getHours() * 60 + now.getMinutes();
  return mins >= 22 * 60 || mins < 4 * 60 + 30;
}

export const CalabarzonTrafficMap: React.FC<Props> = ({
  darkMode,
  isOffline,
  isStudent = true,
  paraTarget,
  previewRoute,
  onClearPreviewRoute,
  onSetPara,
  onToggleBeacon,
  beaconActive,
}) => {
  const t = getTheme(darkMode);
  const mapRef = useRef<MapViewType | null>(null);

  const [showBuses, setShowBuses] = useState(true);
  const [showRail, setShowRail] = useState(true);
  const [showTraffic, setShowTraffic] = useState(true);
  const [showFloods, setShowFloods] = useState(false);
  const [showPlannerSheet, setShowPlannerSheet] = useState(false);
  const [showLayersBar, setShowLayersBar] = useState(false);

  const [selectedHub, setSelectedHub] = useState<HubPoint>(HUB_POINTS[0]);
  const [highlightedHubId, setHighlightedHubId] = useState<string | null>(null);
  const [myLocation, setMyLocation] = useState<LatLngPoint | null>(null);
  const [myAddressLabel, setMyAddressLabel] = useState<string>('My Current Location');
  const [routeFromMe, setRouteFromMe] = useState(false);

  // Editable From / To Advance Planner + Departure Time + Recent Trips
  const [originQuery, setOriginQuery] = useState('');
  const [customOrigin, setCustomOrigin] = useState<GeocodedPlace | null>(null);
  const [destQuery, setDestQuery] = useState('');
  const [activeField, setActiveField] = useState<'from' | 'to' | null>(null);
  const [suggestions, setSuggestions] = useState<GeocodedPlace[]>([]);
  const [customDest, setCustomDest] = useState<GeocodedPlace | null>(null);
  const [timeMode, setTimeMode] = useState<'now' | 'day' | 'night'>('now');
  const [recentTrips, setRecentTrips] = useState<SavedTrip[]>([]);
  const [selectedOptionIdx, setSelectedOptionIdx] = useState<number>(0);
  const [aiOptions, setAiOptions] = useState<CommuteRouteOption[] | null>(null);
  const [aiSource, setAiSource] = useState<'ai-live' | 'ai-cached' | null>(null);
  const [aiLoading, setAiLoading] = useState<boolean>(false);
  const [familyLinkToken, setFamilyLinkToken] = useState<string | null>(null);
  const [familyCopyNote, setFamilyCopyNote] = useState<string | null>(null);
  const [isBuzzing, setIsBuzzing] = useState(false);
  const [flyToTrigger, setFlyToTrigger] = useState(0);
  const [liveBeacons, setLiveBeacons] = useState<LiveBusBeacon[]>([]);
  const [beaconStatusText, setBeaconStatusText] = useState<string | null>(null);
  const [showBeaconPicker, setShowBeaconPicker] = useState(false);
  const [showAllOperators, setShowAllOperators] = useState(false);
  const [selectedOperatorId, setSelectedOperatorId] = useState<BusOperatorId>('saulog');
  const [selectedSeatStatus, setSelectedSeatStatus] = useState<SeatStatus>('seats');
  const [tappedBeacon, setTappedBeacon] = useState<LiveBusBeacon | null>(null);
  const beaconSessionIdRef = useRef<string | null>(null);

  const corridorOperators = useMemo(
    () =>
      getValidOperatorsForCorridor(
        customOrigin ? customOrigin.name : myAddressLabel,
        customDest ? customDest.name : selectedHub.label,
        customOrigin ?? myLocation
      ),
    [customOrigin, myAddressLabel, customDest, selectedHub.label, myLocation]
  );

  const displayedOperators = showAllOperators ? BUS_OPERATORS : corridorOperators;

  const [roadCoords, setRoadCoords] = useState<LatLngPoint[]>([]);
  const [roadDistanceKm, setRoadDistanceKm] = useState<number>(0);
  const [roadDurationMins, setRoadDurationMins] = useState<number>(0);
  const [tick, setTick] = useState(0);

  const railClosed =
    timeMode === 'night'
      ? true
      : timeMode === 'day'
      ? false
      : isRailPastCutoffNow();

  const effectiveOrigin = useMemo<LatLngPoint | null>(
    () =>
      customOrigin
        ? { latitude: customOrigin.latitude, longitude: customOrigin.longitude }
        : myLocation,
    [customOrigin, myLocation]
  );

  // Load saved recent From -> To trips offline
  useEffect(() => {
    AsyncStorage.getItem(RECENT_TRIPS_KEY)
      .then((raw) => {
        if (raw) {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed)) setRecentTrips(parsed.slice(0, 5));
        }
      })
      .catch(() => {});
  }, []);

  const recordRecentTrip = (fromName: string, fromPt: LatLngPoint, toPlace: GeocodedPlace) => {
    const entry: SavedTrip = {
      id: `${fromName}->${toPlace.name}`.toLowerCase(),
      fromName,
      fromLat: fromPt.latitude,
      fromLng: fromPt.longitude,
      toPlace,
    };
    setRecentTrips((prev) => {
      const next = [entry, ...prev.filter((t) => t.id !== entry.id)].slice(0, 5);
      AsyncStorage.setItem(RECENT_TRIPS_KEY, JSON.stringify(next)).catch(() => {});
      return next;
    });
  };

  useEffect(() => {
    const timer = setInterval(() => setTick((v) => v + 1), 1800);
    return () => clearInterval(timer);
  }, []);

  // Debounced 300ms autocomplete dropdown for whichever box (From or To) is active
  useEffect(() => {
    const raw = activeField === 'from' ? originQuery : activeField === 'to' ? destQuery : '';
    const q = raw.trim();
    if (!activeField || q.length < 2) {
      setSuggestions((prev) => (prev.length === 0 ? prev : []));
      return;
    }
    const timer = setTimeout(() => {
      searchPhilippinePlaces(q, isOffline).then(setSuggestions);
    }, 300);
    return () => clearTimeout(timer);
  }, [originQuery, destQuery, activeField, isOffline]);

  const fetchMyExactLocation = async (activateRouteFromMe: boolean) => {
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') return;
      const loc = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });
      const pt: LatLngPoint = {
        latitude: loc.coords.latitude,
        longitude: loc.coords.longitude,
      };
      setMyLocation(pt);
      reverseGeocodeExactAddress(pt, isOffline).then(setMyAddressLabel);
      if (activateRouteFromMe) {
        setRouteFromMe(true);
      }
    } catch {
      // Ignore GPS error
    }
  };

  useEffect(() => {
    fetchMyExactLocation(false);
  }, []);

  useEffect(() => {
    if (!previewRoute) return;
    const match = HUB_POINTS.find((h) => h.id === previewRoute.hubId) ?? HUB_POINTS[0];
    setCustomDest(null);
    setSelectedOptionIdx(0);
    setSelectedHub(match);
    setHighlightedHubId(match.id);
  }, [previewRoute]);

  // Fetch road-snapped OSRM polyline ONLY when actively routing from user location (never random pin lines!)
  useEffect(() => {
    if (customDest) return;
    if (!routeFromMe || !myLocation) {
      setRoadCoords([]);
      setRoadDistanceKm(0);
      setRoadDurationMins(0);
      return;
    }
    let cancelled = false;
    const waypoints: LatLngPoint[] = [
      myLocation,
      { latitude: selectedHub.latitude, longitude: selectedHub.longitude },
    ];

    fetchOsrmRoadRoute(waypoints, isOffline).then((res) => {
      if (cancelled) return;
      setRoadCoords(res.coordinates);
      setRoadDistanceKm(res.distanceKm);
      setRoadDurationMins(res.durationMins);
    });
    return () => {
      cancelled = true;
    };
  }, [selectedHub, routeFromMe, myLocation, isOffline, customDest]);

  // Pure Derived Offline Multi-Option Route Planner (instant, zero latency!)
  const offlineRouteOptions = useMemo<CommuteRouteOption[]>(() => {
    const activeDest: GeocodedPlace | null = customDest
      ? customDest
      : routeFromMe
      ? {
          name: selectedHub.label,
          subtitle: selectedHub.info,
          latitude: selectedHub.latitude,
          longitude: selectedHub.longitude,
        }
      : null;

    if (!activeDest) return [];
    return buildMultiOptionCommuteRoutes(
      effectiveOrigin,
      activeDest,
      roadDistanceKm,
      isStudent,
      railClosed
    );
  }, [effectiveOrigin, customDest, selectedHub, routeFromMe, roadDistanceKm, isStudent, railClosed]);

  // Free Gemini AI Commute Brain + 0ms Offline AI Route Cache
  useEffect(() => {
    if (!customDest) {
      setAiOptions(null);
      setAiSource(null);
      setAiLoading(false);
      return;
    }
    let cancelled = false;
    const fromLabel = customOrigin ? customOrigin.name : myAddressLabel;
    setAiLoading(!isOffline);
    setAiOptions(null);
    setAiSource(null);
    fetchAiCommuteOptions({
      fromLabel,
      toLabel: `${customDest.name}, ${customDest.subtitle}`,
      roadDistanceKm,
      isStudent,
      isRailClosed: railClosed,
      isOffline,
    }).then((res) => {
      if (cancelled) return;
      setAiLoading(false);
      if (res && res.options.length > 0) {
        setAiOptions(res.options);
        setAiSource(res.source);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [customOrigin, myAddressLabel, customDest, roadDistanceKm, isStudent, railClosed, isOffline]);

  const routeOptions = aiOptions && aiOptions.length > 0 ? aiOptions : offlineRouteOptions;

  // Keep selectedOptionIdx valid & auto-select first open option when rail closes
  useEffect(() => {
    if (routeOptions.length === 0) {
      setSelectedOptionIdx((prev) => (prev === 0 ? prev : 0));
      return;
    }
    setSelectedOptionIdx((prev) => {
      if (prev < routeOptions.length && routeOptions[prev]?.isAvailableNow) return prev;
      const firstOpen = routeOptions.findIndex((o) => o.isAvailableNow);
      return firstOpen >= 0 ? firstOpen : 0;
    });
  }, [routeOptions]);

  const activeOption = routeOptions[selectedOptionIdx] ?? routeOptions[0] ?? null;

  const iconForMode = (mode: StepTransportMode): keyof typeof Ionicons.glyphMap => {
    if (mode === 'rail') return 'train-outline';
    if (mode === 'walk') return 'walk-outline';
    if (mode === 'mc_taxi') return 'bicycle-outline';
    if (mode === 'jeep') return 'car-outline';
    return 'bus-outline';
  };

  const handleOpenMoveIt = async () => {
    const storeUrl =
      Platform.OS === 'ios'
        ? 'https://apps.apple.com/ph/app/move-it-now/id1476942254'
        : 'https://play.google.com/store/apps/details?id=com.moveit.passenger';
    try {
      const canOpenApp = await Linking.canOpenURL('moveit://');
      await Linking.openURL(canOpenApp ? 'moveit://' : storeUrl);
    } catch {
      Linking.openURL(storeUrl).catch(() => {});
    }
  };

  const computeRoadBetween = async (originPt: LatLngPoint, destPlace: GeocodedPlace) => {
    const res = await fetchOsrmRoadRoute(
      [originPt, { latitude: destPlace.latitude, longitude: destPlace.longitude }],
      isOffline
    );
    setRoadCoords(res.coordinates);
    setRoadDistanceKm(res.distanceKm);
    setRoadDurationMins(res.durationMins);

    mapRef.current?.animateToRegion(
      {
        latitude: (originPt.latitude + destPlace.latitude) / 2,
        longitude: (originPt.longitude + destPlace.longitude) / 2,
        latitudeDelta: Math.max(0.16, Math.abs(originPt.latitude - destPlace.latitude) * 1.5),
        longitudeDelta: Math.max(0.16, Math.abs(originPt.longitude - destPlace.longitude) * 1.5),
      },
      600
    );
  };

  const handleSelectAutocompletePlace = async (place: GeocodedPlace) => {
    const field = activeField ?? 'to';
    setSuggestions([]);
    setActiveField(null);

    if (field === 'from') {
      setCustomOrigin(place);
      setOriginQuery(place.name);
      setRouteFromMe(true);
      if (customDest) {
        const fromPt = { latitude: place.latitude, longitude: place.longitude };
        recordRecentTrip(place.name, fromPt, customDest);
        await computeRoadBetween(fromPt, customDest);
      }
      return;
    }

    setDestQuery(place.name);
    setCustomDest(place);
    setShowPlannerSheet(false);
    const originPt = effectiveOrigin ?? { latitude: 14.6167, longitude: 120.9827 };
    const fromLabel = customOrigin ? customOrigin.name : myAddressLabel;
    setRouteFromMe(true);
    recordRecentTrip(fromLabel, originPt, place);
    await computeRoadBetween(originPt, place);
  };

  const handleSubmitOrigin = async () => {
    const q = originQuery.trim();
    if (q.length < 2) {
      setCustomOrigin(null);
      return;
    }
    const exact = await geocodeExactPhilippineAddress(q, isOffline);
    if (exact) {
      setActiveField('from');
      handleSelectAutocompletePlace(exact);
    }
  };

  const handleSubmitQuery = async () => {
    const q = destQuery.trim();
    if (q.length < 2) return;
    setActiveField('to');
    const exact = await geocodeExactPhilippineAddress(q, isOffline);
    if (exact) {
      handleSelectAutocompletePlace(exact);
      return;
    }
    if (suggestions.length > 0) {
      handleSelectAutocompletePlace(suggestions[0]);
    }
  };

  const handleSwapOriginDest = async () => {
    if (!customDest) return;
    const prevOriginPlace: GeocodedPlace = customOrigin ?? {
      name: myAddressLabel,
      subtitle: 'My GPS Location',
      latitude: myLocation?.latitude ?? 14.4791,
      longitude: myLocation?.longitude ?? 120.8969,
    };
    const nextOrigin = customDest;
    const nextDest = prevOriginPlace;
    setCustomOrigin(nextOrigin);
    setOriginQuery(nextOrigin.name);
    setCustomDest(nextDest);
    setDestQuery(nextDest.name);
    setSuggestions([]);
    setActiveField(null);
    setRouteFromMe(true);
    const fromPt = { latitude: nextOrigin.latitude, longitude: nextOrigin.longitude };
    recordRecentTrip(nextOrigin.name, fromPt, nextDest);
    await computeRoadBetween(fromPt, nextDest);
  };

  const handleOpenRecentTrip = async (trip: SavedTrip) => {
    const fromPlace: GeocodedPlace = {
      name: trip.fromName,
      subtitle: 'Saved Origin',
      latitude: trip.fromLat,
      longitude: trip.fromLng,
    };
    setCustomOrigin(fromPlace);
    setOriginQuery(trip.fromName);
    setCustomDest(trip.toPlace);
    setDestQuery(trip.toPlace.name);
    setSuggestions([]);
    setActiveField(null);
    setRouteFromMe(true);
    await computeRoadBetween({ latitude: trip.fromLat, longitude: trip.fromLng }, trip.toPlace);
  };

  const handleOpenInNativeMaps = () => {
    const targetLat = customDest ? customDest.latitude : selectedHub.latitude;
    const targetLng = customDest ? customDest.longitude : selectedHub.longitude;
    const label = encodeURIComponent(customDest ? customDest.name : selectedHub.label);
    const url =
      Platform.OS === 'ios'
        ? `http://maps.apple.com/?daddr=${targetLat},${targetLng}&dirflg=w&q=${label}`
        : `https://www.google.com/maps/dir/?api=1&destination=${targetLat},${targetLng}&travelmode=transit`;
    Linking.openURL(url).catch(() => {});
  };

  // Poll live crowd-sourced Bus Beacons every 10 seconds when online
  useEffect(() => {
    if (isOffline || !showBuses) {
      setLiveBeacons([]);
      return;
    }
    let cancelled = false;
    const loadBeacons = async () => {
      const list = await fetchLiveBusBeacons();
      if (!cancelled) setLiveBeacons(list);
    };
    loadBeacons();
    const timer = setInterval(loadBeacons, 10000);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [isOffline, showBuses]);

  // Anonymous 10-second live Bus Beacon broadcaster when user taps "On Board (+25)"
  useEffect(() => {
    if (!beaconActive) {
      if (beaconSessionIdRef.current) {
        stopLiveBusBeacon(beaconSessionIdRef.current);
        beaconSessionIdRef.current = null;
      }
      setBeaconStatusText(null);
      return;
    }
    if (!beaconSessionIdRef.current) {
      beaconSessionIdRef.current = generateAnonymousBeaconId();
    }
    const beaconId = beaconSessionIdRef.current;
    const routeName = customDest ? customDest.name : selectedHub.label;
    const opMeta = getBusOperatorMeta(selectedOperatorId);
    let cancelled = false;

    const pingBeacon = async () => {
      try {
        const perm = await Location.getForegroundPermissionsAsync();
        let lat = myLocation?.latitude;
        let lng = myLocation?.longitude;
        if (perm.status === 'granted') {
          const pos = await Location.getCurrentPositionAsync({
            accuracy: Location.Accuracy.Balanced,
          });
          lat = pos.coords.latitude;
          lng = pos.coords.longitude;
          if (!cancelled) setMyLocation({ latitude: lat, longitude: lng });
        }
        if (typeof lat === 'number' && typeof lng === 'number') {
          const res = await pushLiveBusBeacon({
            id: beaconId,
            routeName,
            operatorId: opMeta.id,
            operatorName: opMeta.name,
            seatStatus: selectedSeatStatus,
            lat,
            lng,
          });
          if (!cancelled && res.ok) {
            setBeaconStatusText(
              res.publicVisible
                ? `${opMeta.shortName} → ${routeName} (${formatSeatLabel(selectedSeatStatus)}) · LIVE`
                : `${opMeta.shortName} Beacon ON · Waiting for movement (≥80m) to go live`
            );
          }
        }
      } catch {
        // Silent retry
      }
    };

    pingBeacon();
    const timer = setInterval(pingBeacon, 10000);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [beaconActive, customDest, selectedHub, selectedOperatorId, selectedSeatStatus]);

  // Broadcast live GPS every 5 seconds while Family Safety Link is active (Grab-style live dot!)
  useEffect(() => {
    if (!familyLinkToken) return;
    let cancelled = false;
    const destName = customDest
      ? customDest.name
      : previewRoute
      ? previewRoute.destination
      : selectedHub.label;
    const destLat = customDest ? customDest.latitude : selectedHub.latitude;
    const destLng = customDest ? customDest.longitude : selectedHub.longitude;

    const sendPing = async () => {
      try {
        const perm = await Location.getForegroundPermissionsAsync();
        let lat = myLocation?.latitude;
        let lng = myLocation?.longitude;
        if (perm.status === 'granted') {
          const pos = await Location.getCurrentPositionAsync({
            accuracy: Location.Accuracy.Balanced,
          });
          lat = pos.coords.latitude;
          lng = pos.coords.longitude;
          if (!cancelled) setMyLocation({ latitude: lat, longitude: lng });
        }
        if (typeof lat === 'number' && typeof lng === 'number') {
          await pushLiveFamilyPosition(familyLinkToken, {
            lat,
            lng,
            dest: destName,
            destLat,
            destLng,
            etaMins: roadDurationMins,
            distanceKm: roadDistanceKm,
          });
        }
      } catch {
        // Silent retry on next 5s tick
      }
    };

    sendPing();
    const timer = setInterval(sendPing, 5000);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [familyLinkToken, customDest, previewRoute, selectedHub, roadDurationMins, roadDistanceKm]);

  const handleToggleFamilySafetyLink = async () => {
    if (familyLinkToken) {
      stopLiveFamilySession(familyLinkToken);
      setFamilyLinkToken(null);
      setFamilyCopyNote(null);
      return;
    }
    const token = generatePrivateFamilyToken();
    setFamilyLinkToken(token);
    const destName = customDest
      ? customDest.name
      : previewRoute
      ? previewRoute.destination
      : selectedHub.label;
    const msg = buildFamilyShareMessage(
      token,
      myLocation,
      destName,
      roadDistanceKm,
      roadDurationMins
    );
    if (Platform.OS === 'web' && typeof navigator !== 'undefined') {
      try {
        if (typeof (navigator as any).share === 'function') {
          await (navigator as any).share({
            title: `ByahePulse Family Link (${token})`,
            text: msg,
          });
          return;
        }
      } catch {
        // Fall through to clipboard copy
      }
      try {
        if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
          await navigator.clipboard.writeText(msg);
          setFamilyCopyNote(`Copied link (${token})! Paste to Messenger or iMessage.`);
          setTimeout(() => setFamilyCopyNote(null), 5000);
          return;
        }
      } catch {
        // Ignore clipboard denial
      }
    }
    try {
      await Share.share({ message: msg });
    } catch {
      // Ignore cancel
    }
  };

  const handleTestBuzz = () => {
    triggerParaAlert();
    setIsBuzzing(true);
    setTimeout(() => setIsBuzzing(false), 1600);
  };

  const handleShareRouteSummary = async () => {
    if (!activeOption) return;
    const destLabel = customDest ? customDest.name : selectedHub.label;
    const stepsText = activeOption.steps
      .map((s, i) => `${i + 1}. ${s.title} (${s.etaMins}m · ₱${s.farePhp}) — ${s.detail}`)
      .join('\n');
    const originLabel = customOrigin ? customOrigin.name : myAddressLabel;
    const summary =
      `ByahePulse PH Route: ${originLabel} → ${destLabel}\n` +
      `Option: ${activeOption.label} · ~${formatEtaMinutes(activeOption.totalEtaMins)} · ₱${activeOption.totalFarePhp}\n\n` +
      `${stepsText}\n\n` +
      `Plan your PH commute: https://byahepulse.expo.app`;

    if (Platform.OS === 'web' && typeof navigator !== 'undefined') {
      try {
        if (typeof (navigator as any).share === 'function') {
          await (navigator as any).share({
            title: `Route to ${destLabel}`,
            text: summary,
          });
          return;
        }
      } catch {
        // Fall through to clipboard
      }
      try {
        if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
          await navigator.clipboard.writeText(summary);
          setFamilyCopyNote('Route guide copied! Paste to Messenger or iMessage.');
          setTimeout(() => setFamilyCopyNote(null), 4500);
          return;
        }
      } catch {
        // Ignore
      }
    }
    try {
      await Share.share({ message: summary });
    } catch {
      // Ignore
    }
  };

  const bus1Pos =
    roadCoords.length >= 2
      ? roadCoords[(tick * 4) % roadCoords.length]
      : { latitude: selectedHub.latitude, longitude: selectedHub.longitude };
  const bus2Pos =
    roadCoords.length >= 4
      ? roadCoords[(tick * 4 + Math.floor(roadCoords.length / 2)) % roadCoords.length]
      : null;

  return (
    <View style={{ gap: 14 }}>
      {/* Clean Single Floating 'Where to?' Trigger Pill (Zero Textbox Clutter!) */}
      <TouchableOpacity
        activeOpacity={0.8}
        onPress={() => {
          setActiveField('to');
          setShowPlannerSheet(true);
        }}
        style={[
          styles.whereToPill,
          { backgroundColor: t.surface, borderColor: t.border },
        ]}
      >
        <View style={[styles.whereToIcon, { backgroundColor: t.accentSoft }]}>
          <Ionicons name="search" size={16} color={t.accentText} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={[styles.whereToTitle, { color: t.text }]} numberOfLines={1}>
            {customDest ? customDest.name : 'Where to?'}
          </Text>
          <Text style={[styles.whereToSub, { color: t.textMuted }]} numberOfLines={1}>
            From {customOrigin ? customOrigin.name : myAddressLabel} ·{' '}
            {timeMode === 'day' ? 'Daytime' : timeMode === 'night' ? 'Late Night' : 'Leave Now'}
          </Text>
        </View>
        {customDest ? (
          <TouchableOpacity
            onPress={() => {
              setCustomDest(null);
              setHighlightedHubId(null);
              setRoadCoords([]);
              setRouteFromMe(false);
              setDestQuery('');
              onClearPreviewRoute();
            }}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          >
            <Ionicons name="close-circle" size={20} color={t.textMuted} />
          </TouchableOpacity>
        ) : (
          <Ionicons name="options-outline" size={18} color={t.textMuted} />
        )}
      </TouchableOpacity>

      {/* Slide-Up Route Planner Sheet (Editable From, To, Swap, Time Mode & Recent Trips) */}
      <Modal
        visible={showPlannerSheet}
        transparent
        animationType="slide"
        onRequestClose={() => setShowPlannerSheet(false)}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.sheetBackdrop}
        >
          <TouchableOpacity
            style={{ flex: 1 }}
            activeOpacity={1}
            onPress={() => {
              Keyboard.dismiss();
              setShowPlannerSheet(false);
            }}
          />
          <View style={[styles.sheetCard, { backgroundColor: t.surface }]}>
            <View
              style={{
                width: 38,
                height: 4,
                borderRadius: 2,
                backgroundColor: t.border,
                alignSelf: 'center',
                marginBottom: 8,
              }}
            />
            <View style={styles.sheetHeader}>
              <Text style={[styles.sheetTitle, { color: t.text }]}>Plan route</Text>
              <TouchableOpacity
                onPress={() => {
                  Keyboard.dismiss();
                  setShowPlannerSheet(false);
                }}
                style={[styles.sheetCloseCircle, { backgroundColor: t.pillBg }]}
              >
                <Ionicons name="close" size={18} color={t.text} />
              </TouchableOpacity>
            </View>

            <View
              style={[
                styles.plannerCard,
                {
                  backgroundColor: t.surfaceElevated,
                  borderColor: 'transparent',
                  borderWidth: 0,
                  borderRadius: 22,
                  paddingHorizontal: 14,
                  paddingVertical: 12,
                },
              ]}
            >
              {/* Vertical Swiss Transit Connector */}
              <View style={{ alignItems: 'center', justifyContent: 'center', paddingVertical: 8, width: 16 }}>
                <View style={{ width: 9, height: 9, borderRadius: 5, backgroundColor: t.accentText }} />
                <View style={{ width: 1.5, flex: 1, minHeight: 24, backgroundColor: t.border, marginVertical: 4 }} />
                <View style={{ width: 9, height: 9, borderRadius: 5, backgroundColor: '#F43F5E' }} />
              </View>

              <View style={{ flex: 1, gap: 6 }}>
                <View style={[styles.plannerFieldRow, { minHeight: 40 }]}>
                  <TextInput
                    value={originQuery}
                    onFocus={() => setActiveField('from')}
                    onChangeText={(val) => {
                      setOriginQuery(val);
                      setActiveField('from');
                      if (val.trim().length === 0) setCustomOrigin(null);
                    }}
                    onSubmitEditing={handleSubmitOrigin}
                    returnKeyType="next"
                    placeholder={`From: ${myAddressLabel}`}
                    placeholderTextColor={t.textMuted}
                    style={[
                      styles.plannerInput,
                      { color: t.text, ...(Platform.OS === 'web' ? ({ outlineStyle: 'none' } as any) : {}) },
                    ]}
                  />
                  <TouchableOpacity
                    onPress={() => {
                      setCustomOrigin(null);
                      setOriginQuery('');
                      fetchMyExactLocation(true);
                    }}
                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                    style={{ padding: 4 }}
                  >
                    <Ionicons name="locate-outline" size={17} color={t.accentText} />
                  </TouchableOpacity>
                </View>

                <View style={{ height: StyleSheet.hairlineWidth, backgroundColor: t.border }} />

                <View style={[styles.plannerFieldRow, { minHeight: 40 }]}>
                  <TextInput
                    autoFocus
                    value={destQuery}
                    onFocus={() => setActiveField('to')}
                    onChangeText={(val) => {
                      setDestQuery(val);
                      setActiveField('to');
                    }}
                    onSubmitEditing={handleSubmitQuery}
                    returnKeyType="search"
                    placeholder="Where to? (One Ayala, Nuvali, Indang…)"
                    placeholderTextColor={t.textMuted}
                    style={[
                      styles.plannerInput,
                      { color: t.text, ...(Platform.OS === 'web' ? ({ outlineStyle: 'none' } as any) : {}) },
                    ]}
                  />
                </View>
              </View>

              <TouchableOpacity
                onPress={handleSwapOriginDest}
                style={[
                  styles.swapBtn,
                  {
                    backgroundColor: t.surface,
                    borderWidth: StyleSheet.hairlineWidth,
                    borderColor: t.border,
                  },
                ]}
              >
                <Ionicons name="swap-vertical" size={17} color={t.text} />
              </TouchableOpacity>
            </View>

            {/* 3 Clean Departure Time Pills */}
            <View style={styles.timeModeRow}>
              {(
                [
                  { key: 'now', label: 'Now' },
                  { key: 'day', label: 'Daytime' },
                  { key: 'night', label: 'Late Night' },
                ] as const
              ).map((tm) => {
                const active = timeMode === tm.key;
                return (
                  <TouchableOpacity
                    key={tm.key}
                    onPress={() => setTimeMode(tm.key)}
                    style={[
                      styles.timeModePill,
                      {
                        backgroundColor: active ? t.accent : t.pillBg,
                        borderColor: 'transparent',
                        flex: 1,
                        justifyContent: 'center',
                      },
                    ]}
                  >
                    <Text
                      style={{
                        fontFamily: FONTS.sansBold,
                        fontSize: 12,
                        color: active ? (darkMode ? '#111214' : '#FFFFFF') : t.textSecondary,
                      }}
                    >
                      {tm.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {/* Autocomplete Results or Recent Trips */}
            {suggestions.length > 0 ? (
              <ScrollView
                style={{ marginTop: 8, maxHeight: 220 }}
                keyboardShouldPersistTaps="handled"
                showsVerticalScrollIndicator={false}
              >
                {suggestions.map((item, idx) => (
                  <TouchableOpacity
                    key={`${item.name}-${idx}`}
                    onPress={() => {
                      Keyboard.dismiss();
                      handleSelectAutocompletePlace(item);
                    }}
                    style={[
                      styles.dropdownItem,
                      idx < suggestions.length - 1 && {
                        borderBottomWidth: StyleSheet.hairlineWidth,
                        borderBottomColor: t.border,
                      },
                    ]}
                  >
                    <Ionicons name="location-outline" size={16} color={t.accentText} />
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.dropdownTitle, { color: t.text }]} numberOfLines={1}>
                        {item.name}
                      </Text>
                      <Text style={[styles.dropdownSub, { color: t.textMuted }]} numberOfLines={1}>
                        {item.subtitle}
                      </Text>
                    </View>
                  </TouchableOpacity>
                ))}
              </ScrollView>
            ) : recentTrips.length > 0 ? (
              <ScrollView
                style={{ marginTop: 10, maxHeight: 190 }}
                keyboardShouldPersistTaps="handled"
                showsVerticalScrollIndicator={false}
              >
                <Text style={{ fontFamily: FONTS.sansSemiBold, fontSize: 11, color: t.textMuted, marginBottom: 4 }}>
                  Recent trips
                </Text>
                {recentTrips.map((trip) => (
                  <TouchableOpacity
                    key={trip.id}
                    onPress={() => {
                      Keyboard.dismiss();
                      setShowPlannerSheet(false);
                      handleOpenRecentTrip(trip);
                    }}
                    style={[styles.dropdownItem, { paddingHorizontal: 4 }]}
                  >
                    <Ionicons name="time-outline" size={15} color={t.textMuted} />
                    <Text style={[styles.dropdownTitle, { color: t.text, flex: 1 }]} numberOfLines={1}>
                      {trip.fromName.split(',')[0]} → {trip.toPlace.name.split(',')[0]}
                    </Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>
            ) : null}
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* Optional Compact Layer Strip (Only shown when user taps Map Layers icon!) */}
      {showLayersBar && (
        <View style={styles.chipRow}>
          {[
            { label: 'Buses', active: showBuses, toggle: () => setShowBuses((v) => !v) },
            { label: 'Rail', active: showRail, toggle: () => setShowRail((v) => !v) },
            { label: 'Traffic', active: showTraffic, toggle: () => setShowTraffic((v) => !v) },
            { label: 'Floods', active: showFloods, toggle: () => setShowFloods((v) => !v) },
          ].map((chip) => (
            <TouchableOpacity
              key={chip.label}
              onPress={chip.toggle}
              style={[
                styles.layerChip,
                {
                  backgroundColor: chip.active ? t.accent : t.surface,
                  borderColor: t.border,
                },
              ]}
            >
              <Text
                style={{
                  fontFamily: FONTS.sansSemiBold,
                  color: chip.active ? (darkMode ? '#111214' : '#FFFFFF') : t.textSecondary,
                  fontSize: 11,
                }}
              >
                {chip.label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      )}

      {/* Tall, Airy Rounded Map with 2 Minimal Floating Action Circles */}
      <View style={[styles.mapWrapper, { borderColor: t.border }]}>
        <View style={styles.mapFloatingBtns} pointerEvents="box-none">
          <TouchableOpacity
            onPress={() => setShowLayersBar((v) => !v)}
            style={[styles.mapFloatCircle, { backgroundColor: t.surface }]}
          >
            <Ionicons
              name="layers-outline"
              size={18}
              color={showLayersBar ? t.accentText : t.text}
            />
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => {
              fetchMyExactLocation(true);
              setFlyToTrigger((n) => n + 1);
            }}
            style={[styles.mapFloatCircle, { backgroundColor: t.surface }]}
          >
            <Ionicons name="locate-outline" size={18} color={t.text} />
          </TouchableOpacity>
        </View>
        {Platform.OS === 'web' ? (
          <WebLeafletMap
            darkMode={darkMode}
            hubs={HUB_POINTS.map((h) => ({
              id: h.id,
              label: h.label,
              latitude: h.latitude,
              longitude: h.longitude,
              color: h.color,
            }))}
            selectedHubId={selectedHub.id}
            myLocation={myLocation ?? { latitude: 14.482, longitude: 120.896 }}
            customDest={customDest}
            roadCoords={roadCoords}
            beacons={showBuses ? liveBeacons : []}
            flyToTrigger={flyToTrigger}
            onSelectBeacon={(b) => setTappedBeacon(b)}
            onSelectHub={(id) => {
              const found = HUB_POINTS.find((h) => h.id === id);
              if (found) setSelectedHub(found);
              setCustomDest(null);
              setHighlightedHubId(id);
            }}
          />
        ) : (
          <MapView
            ref={mapRef}
            style={styles.map}
            initialRegion={INITIAL_REGION}
            showsTraffic={showTraffic && !isOffline}
            showsUserLocation
            showsMyLocationButton
            userInterfaceStyle={darkMode ? 'dark' : 'light'}
            onPress={(e: any) => {
              if (e.nativeEvent.action === 'marker-press') return;
              if (highlightedHubId && !customDest) {
                setHighlightedHubId(null);
                setRoadCoords([]);
              }
            }}
            onLongPress={async (e: any) => {
              const { latitude, longitude } = e.nativeEvent.coordinate;
              Vibration.vibrate(250);
              const exactLabel = await reverseGeocodeExactAddress({ latitude, longitude }, isOffline);
              onSetPara({ name: exactLabel, latitude, longitude, radiusMeters: 500 });
            }}
          >
            {showRail && (
              <>
                <Polyline coordinates={LRT1_LINE} strokeColor="#FACC15" strokeWidth={4} />
                <Polyline coordinates={MRT3_LINE} strokeColor="#3B82F6" strokeWidth={4} />
                <Polyline coordinates={LRT2_LINE} strokeColor="#A855F7" strokeWidth={4} />
              </>
            )}

            {roadCoords.length >= 2 && (
              <Polyline
                coordinates={roadCoords}
                strokeColor={routeFromMe ? '#3B82F6' : '#14B8A6'}
                strokeWidth={6}
              />
            )}

            {customDest && (
              <Marker
                coordinate={{ latitude: customDest.latitude, longitude: customDest.longitude }}
                pinColor="#3B82F6"
                title={customDest.name}
                description="Tap pin again to clear highlight"
                onPress={() => {
                  setCustomDest(null);
                  setHighlightedHubId(null);
                  setRoadCoords([]);
                  setRouteFromMe(false);
                }}
              />
            )}

            {showFloods &&
              FLOOD_ZONES.map((fz) => (
                <Circle
                  key={fz.id}
                  center={{ latitude: fz.latitude, longitude: fz.longitude }}
                  radius={550}
                  fillColor={fz.color}
                  strokeColor={fz.stroke}
                  strokeWidth={2}
                />
              ))}

            {paraTarget && (
              <>
                <Circle
                  center={{ latitude: paraTarget.latitude, longitude: paraTarget.longitude }}
                  radius={paraTarget.radiusMeters}
                  fillColor="rgba(239, 68, 68, 0.22)"
                  strokeColor="#EF4444"
                  strokeWidth={3}
                />
                <Marker
                  coordinate={{ latitude: paraTarget.latitude, longitude: paraTarget.longitude }}
                  pinColor="#EF4444"
                  title={`Para! Drop-Off: ${paraTarget.name}`}
                  description="Tap pin again to disarm Para!"
                  onPress={() => onSetPara(null)}
                />
              </>
            )}

            {HUB_POINTS.map((hub) => (
              <Marker
                key={hub.id}
                coordinate={{ latitude: hub.latitude, longitude: hub.longitude }}
                pinColor={highlightedHubId === hub.id ? '#7C3AED' : hub.color}
                title={hub.label}
                description={
                  highlightedHubId === hub.id
                    ? 'Tap pin again to remove highlight'
                    : hub.info
                }
                onPress={() => {
                  setCustomDest(null);
                  setSelectedOptionIdx(0);
                  if (highlightedHubId === hub.id) {
                    setHighlightedHubId(null);
                    setRoadCoords([]);
                    setRouteFromMe(false);
                  } else {
                    setSelectedHub(hub);
                    setHighlightedHubId(hub.id);
                  }
                }}
              />
            ))}

            {showBuses && !IS_PRODUCTION_LIVE_ONLY && (
              <>
                <Marker coordinate={bus1Pos} anchor={{ x: 0.5, y: 0.5 }}>
                  <View style={[styles.busMarker, { backgroundColor: t.accent }]}>
                    <Ionicons name="bus" size={11} color="#FFFFFF" />
                    <Text style={styles.busMarkerText}>Live #1</Text>
                  </View>
                </Marker>
                {bus2Pos && (
                  <Marker coordinate={bus2Pos} anchor={{ x: 0.5, y: 0.5 }}>
                    <View style={[styles.busMarker, { backgroundColor: '#D97706' }]}>
                      <Ionicons name="bus" size={11} color="#FFFFFF" />
                      <Text style={styles.busMarkerText}>Live #2</Text>
                    </View>
                  </Marker>
                )}
              </>
            )}
            {showBuses &&
              liveBeacons.map((b) => {
                const op = getBusOperatorMeta(b.operatorId);
                return (
                  <Marker
                    key={b.id}
                    coordinate={{ latitude: b.lat, longitude: b.lng }}
                    onPress={() => setTappedBeacon(b)}
                    title={`${op.name} → ${b.routeName}`}
                    description={`${formatSeatLabel(b.seatStatus)} · ${b.riders} rider${b.riders > 1 ? 's' : ''} · ${b.ageSecs}s ago`}
                  >
                    <View
                      style={[
                        styles.busMarker,
                        {
                          backgroundColor: op.color,
                          borderRadius: 999,
                          paddingLeft: 2,
                          paddingRight: 7,
                          paddingVertical: 2,
                        },
                      ]}
                    >
                      <Image
                        source={BUS_OPERATOR_ICONS[op.id]}
                        style={{ width: 18, height: 18, borderRadius: 9 }}
                      />
                      <Text style={styles.busMarkerText}>
                        {b.verified ? `✓ ${op.shortName} (${b.riders})` : `${op.shortName} →`}
                      </Text>
                    </View>
                  </Marker>
                );
              })}
          </MapView>
        )}
      </View>

      {/* Multi-Option "What to Board" Route Planner (Bus vs. LRT/MRT vs. P2P) */}
      {activeOption && (
        <View
          style={[
            styles.detailCard,
            { backgroundColor: t.surface, borderColor: darkMode ? t.border : t.accent },
          ]}
        >
          <View style={styles.detailHeader}>
            <Ionicons name="trail-sign-outline" size={16} color={t.accentText} />
            <Text style={[styles.detailTitle, { color: t.text }]} numberOfLines={1}>
              Routes to {customDest ? customDest.name : selectedHub.label}
            </Text>
            <TouchableOpacity
              onPress={handleShareRouteSummary}
              hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
              style={[styles.regionBadge, { backgroundColor: t.pillBg, flexDirection: 'row', alignItems: 'center', gap: 3 }]}
            >
              <Ionicons name="share-outline" size={12} color={t.text} />
              <Text style={[styles.regionBadgeText, { color: t.text }]}>Share</Text>
            </TouchableOpacity>
            {(aiOptions || aiLoading) && (
              <View style={[styles.regionBadge, { backgroundColor: t.accentSoft }]}>
                <Text style={[styles.regionBadgeText, { color: t.accentText }]}>
                  {aiLoading ? 'UPDATING' : aiSource === 'ai-cached' ? 'SAVED' : 'LIVE'}
                </Text>
              </View>
            )}
            <View style={[styles.regionBadge, { backgroundColor: t.accentSoft }]}>
              <Text style={[styles.regionBadgeText, { color: t.accentText }]}>
                {formatEtaMinutes(activeOption.totalEtaMins)}
              </Text>
            </View>
            <View style={[styles.regionBadge, { backgroundColor: t.successBg }]}>
              <Text style={[styles.regionBadgeText, { color: t.successText }]}>
                ₱{activeOption.totalFarePhp}
              </Text>
            </View>
          </View>

          <Text style={[styles.etaBadge, { color: t.textMuted }]}>
            ₱{activeOption.totalFarePhp} one-way · ₱{activeOption.totalFarePhp * 2} round-trip
            {(() => {
              const beepNeeded = activeOption.steps
                .filter((st) => st.mode === 'rail' || st.title.toLowerCase().includes('bgc bus'))
                .reduce((acc, st) => acc + st.farePhp, 0);
              return beepNeeded > 0 ? ` · Beep load: ₱${beepNeeded}` : '';
            })()}
          </Text>

          {/* Selectable Option Tabs (Jira-style crisp bordered cards) */}
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.optionTabsRow}
          >
            {routeOptions.map((opt, idx) => {
              const isSelected = idx === selectedOptionIdx;
              return (
                <TouchableOpacity
                  key={opt.id}
                  onPress={() => setSelectedOptionIdx(idx)}
                  style={[
                    styles.optionTab,
                    {
                      backgroundColor: isSelected ? t.accentSoft : t.surfaceElevated,
                      borderColor: isSelected ? t.accent : t.border,
                      opacity: opt.isAvailableNow ? 1 : 0.65,
                    },
                  ]}
                >
                  <View style={styles.optionTabTop}>
                    <Text
                      style={[
                        styles.optionTabLabel,
                        { color: isSelected ? t.accentText : t.text },
                      ]}
                      numberOfLines={1}
                    >
                      Opt {idx + 1}: {opt.label}
                    </Text>
                  </View>
                  <View style={styles.optionTabMetaRow}>
                    <Text style={[styles.optionTabMeta, { color: t.textMuted }]}>
                      {formatEtaMinutes(opt.totalEtaMins)} · ₱{opt.totalFarePhp}
                    </Text>
                    <View
                      style={[
                        styles.optionMiniBadge,
                        {
                          backgroundColor: opt.isAvailableNow ? t.pillBg : t.dangerBg,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.optionMiniBadgeText,
                          { color: opt.isAvailableNow ? t.textSecondary : t.dangerText },
                        ]}
                      >
                        {opt.isAvailableNow ? opt.badge : 'CLOSED 10PM'}
                      </Text>
                    </View>
                  </View>
                </TouchableOpacity>
              );
            })}
          </ScrollView>

          {/* Per-Step Breakdown with Mode Icon, Gate/Transfer Detail, Step ETA, and Step Fare */}
          {activeOption.steps.map((s) => (
            <View key={s.stepNumber} style={styles.stepRow}>
              <View style={[styles.stepNum, { backgroundColor: t.accentSoft }]}>
                <Ionicons name={iconForMode(s.mode)} size={12} color={t.accentText} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.stepTitle, { color: t.text }]}>
                  {s.stepNumber}. {s.title}
                </Text>
                <Text style={[styles.stepDetail, { color: t.textMuted }]}>{s.detail}</Text>
                {s.mode === 'mc_taxi' && (
                  <TouchableOpacity
                    onPress={handleOpenMoveIt}
                    style={[styles.moveItBtn, { backgroundColor: '#E11D48' }]}
                  >
                    <Ionicons name="open-outline" size={12} color="#FFFFFF" />
                    <Text style={styles.moveItBtnText}>Book in Move It</Text>
                  </TouchableOpacity>
                )}
              </View>
              <View style={styles.stepRightCol}>
                <View style={[styles.regionBadge, { backgroundColor: t.pillBg }]}>
                  <Text style={[styles.regionBadgeText, { color: t.text }]}>
                    {s.farePhp > 0 ? `₱${s.farePhp}` : 'FREE'}
                  </Text>
                </View>
                <Text style={[styles.stepEtaText, { color: t.textMuted }]}>
                  {formatEtaMinutes(s.etaMins)}
                </Text>
              </View>
            </View>
          ))}
        </View>
      )}

      {/* Action & Safety Control Card */}
      <View
        style={[
          styles.detailCard,
          { backgroundColor: t.surface, borderColor: t.border },
        ]}
      >
        <View style={styles.detailHeader}>
          <View style={[styles.regionBadge, { backgroundColor: t.accentSoft }]}>
            <Text style={[styles.regionBadgeText, { color: t.accentText }]}>
              {customDest
                ? 'FROM MY GPS'
                : previewRoute
                ? previewRoute.mode.toUpperCase()
                : selectedHub.region.toUpperCase()}
            </Text>
          </View>
          <Text style={[styles.detailTitle, { color: t.text }]} numberOfLines={1}>
            {customDest
              ? customDest.name
              : previewRoute
              ? previewRoute.destination
              : selectedHub.label}
          </Text>
        </View>

        <Text style={[styles.detailSub, { color: t.textMuted }]}>
          {customDest
            ? `${customDest.subtitle} · Real road-snapped highway route`
            : previewRoute
            ? `${previewRoute.gateOrBay} · ${previewRoute.via}`
            : selectedHub.info}
        </Text>

        {paraTarget && (
          <View style={styles.paraRow}>
            <Text style={[styles.paraActiveBanner, { color: t.dangerText }]} numberOfLines={1}>
              Para! Armed: {paraTarget.name}
            </Text>
            <TouchableOpacity
              onPress={handleTestBuzz}
              style={[
                styles.testBuzzBtn,
                { backgroundColor: isBuzzing ? '#E11D48' : t.dangerBg },
              ]}
            >
              <Text
                style={[
                  styles.testBuzzText,
                  { color: isBuzzing ? '#FFFFFF' : t.dangerText },
                ]}
              >
                {isBuzzing ? 'Buzzing!' : 'Test Buzz'}
              </Text>
            </TouchableOpacity>
          </View>
        )}

        {/* Clean 2-Tier Swiss Action Hierarchy (No Cramped 4-Button Row!) */}
        <View style={{ gap: 8, marginTop: 4 }}>
          <View style={styles.actionRow}>
            <TouchableOpacity
              onPress={() => {
                const target = customDest
                  ? { name: customDest.name, latitude: customDest.latitude, longitude: customDest.longitude, radiusMeters: 500 }
                  : { name: selectedHub.label, latitude: selectedHub.latitude, longitude: selectedHub.longitude, radiusMeters: 500 };
                onSetPara(paraTarget?.name === target.name ? null : target);
              }}
              style={[
                styles.actionBtn,
                {
                  backgroundColor: t.accent,
                  borderRadius: 999,
                  paddingVertical: 12,
                  flexDirection: 'row',
                  justifyContent: 'center',
                  gap: 6,
                },
              ]}
            >
              <Ionicons
                name={paraTarget ? 'notifications-off-outline' : 'notifications-outline'}
                size={15}
                color={t.accentContrast}
              />
              <Text style={[styles.actionBtnText, { color: t.accentContrast }]}>
                {paraTarget ? 'Disarm Para!' : 'Arm Para!'}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              onPress={() => {
                if (beaconActive) {
                  onToggleBeacon(customDest ? customDest.name : selectedHub.label);
                } else {
                  setShowAllOperators(false);
                  if (corridorOperators.length > 0) {
                    setSelectedOperatorId(corridorOperators[0].id);
                  }
                  setShowBeaconPicker(true);
                }
              }}
              style={[
                styles.actionBtn,
                {
                  backgroundColor: beaconActive
                    ? getBusOperatorMeta(selectedOperatorId).color
                    : t.surfaceElevated,
                  borderRadius: 999,
                  paddingVertical: 12,
                  borderWidth: StyleSheet.hairlineWidth,
                  borderColor: beaconActive
                    ? getBusOperatorMeta(selectedOperatorId).color
                    : t.border,
                  flexDirection: 'row',
                  justifyContent: 'center',
                  gap: 6,
                },
              ]}
            >
              <Ionicons
                name="bus-outline"
                size={15}
                color={beaconActive ? '#FFFFFF' : t.text}
              />
              <Text style={[styles.actionBtnText, { color: beaconActive ? '#FFFFFF' : t.text }]}>
                {beaconActive
                  ? `${getBusOperatorMeta(selectedOperatorId).shortName} ON`
                  : 'On Board (+25)'}
              </Text>
            </TouchableOpacity>
          </View>

          {/* Quiet Utility Bar Underneath */}
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <TouchableOpacity
              onPress={handleOpenInNativeMaps}
              style={{
                flex: 1,
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 5,
                paddingVertical: 9,
                borderRadius: 999,
                backgroundColor: t.pillBg,
              }}
            >
              <Ionicons name="navigate-outline" size={14} color={t.accentText} />
              <Text style={{ fontFamily: FONTS.sansBold, fontSize: 11, color: t.text }}>
                {Platform.OS === 'ios' ? 'Apple Maps' : 'Maps'}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              onPress={handleToggleFamilySafetyLink}
              style={{
                flex: 1,
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 5,
                paddingVertical: 9,
                borderRadius: 999,
                backgroundColor: familyLinkToken ? t.dangerBg : t.pillBg,
              }}
            >
              <Ionicons
                name={familyLinkToken ? 'stop-circle-outline' : 'shield-checkmark-outline'}
                size={14}
                color={familyLinkToken ? t.dangerText : t.successText}
              />
              <Text
                style={{
                  fontFamily: FONTS.sansBold,
                  fontSize: 11,
                  color: familyLinkToken ? t.dangerText : t.text,
                }}
              >
                {familyLinkToken ? 'Stop Link' : 'Family Link'}
              </Text>
            </TouchableOpacity>

            {activeOption ? (
              <TouchableOpacity
                onPress={handleShareRouteSummary}
                style={{
                  flex: 1,
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 5,
                  paddingVertical: 9,
                  borderRadius: 999,
                  backgroundColor: t.pillBg,
                }}
              >
                <Ionicons name="share-outline" size={14} color={t.textSecondary} />
                <Text style={{ fontFamily: FONTS.sansBold, fontSize: 11, color: t.text }}>
                  Share
                </Text>
              </TouchableOpacity>
            ) : null}
          </View>
        </View>
        {tappedBeacon && (
          <View
            style={{
              marginTop: 8,
              padding: 10,
              borderRadius: 14,
              backgroundColor: t.surfaceElevated,
              borderWidth: 1,
              borderColor: getBusOperatorMeta(tappedBeacon.operatorId).color,
              flexDirection: 'row',
              alignItems: 'center',
              gap: 10,
            }}
          >
            <Image
              source={BUS_OPERATOR_ICONS[getBusOperatorMeta(tappedBeacon.operatorId).id]}
              style={{ width: 34, height: 34, borderRadius: 17 }}
            />
            <View style={{ flex: 1 }}>
              <Text style={{ fontFamily: FONTS.sansBold, fontSize: 12, color: t.text }}>
                {getBusOperatorMeta(tappedBeacon.operatorId).name} → {tappedBeacon.routeName}
              </Text>
              <Text style={{ fontFamily: FONTS.sansMedium, fontSize: 11, color: t.textMuted }}>
                {formatSeatLabel(tappedBeacon.seatStatus)} ·{' '}
                {tappedBeacon.verified
                  ? `Verified (${tappedBeacon.riders} riders)`
                  : `${tappedBeacon.riders} rider onboard`}{' '}
                · {tappedBeacon.ageSecs}s ago
              </Text>
            </View>
            <TouchableOpacity onPress={() => setTappedBeacon(null)}>
              <Ionicons name="close" size={16} color={t.textMuted} />
            </TouchableOpacity>
          </View>
        )}
        {beaconStatusText && (
          <Text style={{ fontFamily: FONTS.sansSemiBold, fontSize: 11, color: '#D97706', marginTop: 6 }}>
            {beaconStatusText}
          </Text>
        )}
        {familyCopyNote && (
          <Text style={{ fontFamily: FONTS.sansSemiBold, fontSize: 11, color: t.successText, marginTop: 6 }}>
            {familyCopyNote}
          </Text>
        )}
      </View>

      {/* 1-Tap Operator & Seat Picker Modal when tapping "On Board (+25)" */}
      <Modal
        visible={showBeaconPicker}
        transparent
        animationType="slide"
        onRequestClose={() => setShowBeaconPicker(false)}
      >
        <View style={styles.sheetBackdrop}>
          <TouchableOpacity
            style={{ flex: 1 }}
            activeOpacity={1}
            onPress={() => setShowBeaconPicker(false)}
          />
          <View style={[styles.sheetCard, { backgroundColor: t.surface }]}>
            <View style={styles.sheetHeader}>
              <Text style={[styles.sheetTitle, { color: t.text }]}>What are you riding?</Text>
              <TouchableOpacity
                onPress={() => setShowBeaconPicker(false)}
                style={[styles.sheetCloseCircle, { backgroundColor: t.pillBg }]}
              >
                <Ionicons name="close" size={18} color={t.text} />
              </TouchableOpacity>
            </View>
            <Text style={{ fontFamily: FONTS.sansRegular, fontSize: 12, color: t.textMuted }}>
              Heading to {customDest ? customDest.name : selectedHub.label} · Anonymous live beacon (goes public once moving ≥80m)
            </Text>

            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 6 }}>
              {displayedOperators.map((op) => {
                const active = selectedOperatorId === op.id;
                return (
                  <TouchableOpacity
                    key={op.id}
                    onPress={() => setSelectedOperatorId(op.id)}
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: 8,
                      paddingVertical: 8,
                      paddingHorizontal: 10,
                      borderRadius: 16,
                      borderWidth: 1.5,
                      borderColor: active ? op.color : t.border,
                      backgroundColor: active ? t.surfaceElevated : t.surface,
                      width: '48%',
                    }}
                  >
                    <Image
                      source={BUS_OPERATOR_ICONS[op.id]}
                      style={{ width: 28, height: 28, borderRadius: 14 }}
                    />
                    <Text
                      style={{
                        fontFamily: FONTS.sansBold,
                        fontSize: 12,
                        color: t.text,
                        flex: 1,
                      }}
                      numberOfLines={1}
                    >
                      {op.name}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
            {corridorOperators.length < BUS_OPERATORS.length && (
              <TouchableOpacity
                onPress={() => setShowAllOperators((v) => !v)}
                style={{ alignSelf: 'flex-start', paddingVertical: 2 }}
              >
                <Text style={{ fontFamily: FONTS.sansSemiBold, fontSize: 11, color: t.accentText }}>
                  {showAllOperators
                    ? 'Show corridor vehicles only'
                    : `Showing ${corridorOperators.length} vehicles for this route · Show all`}
                </Text>
              </TouchableOpacity>
            )}

            <Text style={{ fontFamily: FONTS.sansSemiBold, fontSize: 11, color: t.textMuted, marginTop: 6 }}>
              Seat availability
            </Text>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              {(
                [
                  { key: 'seats', label: 'Seats Open' },
                  { key: 'standing', label: 'Standing' },
                  { key: 'full', label: 'Full' },
                ] as const
              ).map((s) => {
                const active = selectedSeatStatus === s.key;
                return (
                  <TouchableOpacity
                    key={s.key}
                    onPress={() => setSelectedSeatStatus(s.key)}
                    style={{
                      flex: 1,
                      paddingVertical: 9,
                      borderRadius: 999,
                      alignItems: 'center',
                      backgroundColor: active ? t.accent : t.pillBg,
                    }}
                  >
                    <Text
                      style={{
                        fontFamily: FONTS.sansBold,
                        fontSize: 12,
                        color: active ? t.accentContrast : t.textSecondary,
                      }}
                    >
                      {s.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <TouchableOpacity
              onPress={() => {
                setShowBeaconPicker(false);
                const op = getBusOperatorMeta(selectedOperatorId);
                const dest = customDest ? customDest.name : selectedHub.label;
                onToggleBeacon(`${op.shortName} → ${dest}`);
              }}
              style={{
                marginTop: 8,
                backgroundColor: getBusOperatorMeta(selectedOperatorId).color,
                borderRadius: 999,
                paddingVertical: 13,
                alignItems: 'center',
              }}
            >
              <Text style={{ fontFamily: FONTS.sansBold, fontSize: 13, color: '#FFFFFF' }}>
                Start {getBusOperatorMeta(selectedOperatorId).shortName} Beacon (+25 Karma)
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  plannerCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderWidth: 1,
    borderRadius: 18,
    paddingHorizontal: 12,
    paddingVertical: 10,
    shadowColor: '#4C1D95',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  plannerFieldRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    minHeight: 32,
  },
  plannerInput: {
    flex: 1,
    fontSize: Platform.OS === 'web' ? 16 : 13,
    fontWeight: '600',
    paddingVertical: 2,
  },
  plannerDivider: {
    height: StyleSheet.hairlineWidth,
    marginLeft: 22,
  },
  swapBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  timeModeRow: {
    flexDirection: 'row',
    gap: 6,
    marginTop: 8,
  },
  timeModePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
  },
  recentRow: {
    flexDirection: 'row',
    gap: 6,
    marginTop: 8,
    paddingBottom: 2,
  },
  recentChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    borderWidth: 1,
    maxWidth: 210,
  },
  recentChipText: {
    fontSize: 11,
    fontWeight: '600',
  },
  originPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  originLabel: { fontSize: 11, fontWeight: '700' },
  originValue: { flex: 1, fontSize: 12, fontWeight: '600' },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 14,
    height: 44,
    shadowColor: '#4C1D95',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    fontWeight: '500',
  },
  dropdown: {
    marginTop: 6,
    borderWidth: 1,
    borderRadius: 16,
    overflow: 'hidden',
  },
  dropdownItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  dropdownTitle: { fontSize: 13, fontWeight: '600' },
  dropdownSub: { fontSize: 11, marginTop: 1 },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  layerChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
  },
  mapWrapper: {
    height: 390,
    borderRadius: 26,
    borderWidth: 1,
    overflow: 'hidden',
  },
  mapFloatingBtns: {
    position: 'absolute',
    top: 12,
    right: 12,
    zIndex: 10,
    gap: 8,
  },
  mapFloatCircle: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.12,
    shadowRadius: 8,
    elevation: 4,
  },
  whereToPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderRadius: 999,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 10,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.05,
    shadowRadius: 12,
    elevation: 2,
  },
  whereToIcon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  whereToTitle: {
    fontFamily: FONTS.sansBold,
    fontSize: 14,
  },
  whereToSub: {
    fontFamily: FONTS.sansRegular,
    fontSize: 11,
    marginTop: 1,
  },
  sheetBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(17, 18, 20, 0.4)',
    justifyContent: 'flex-end',
  },
  sheetCard: {
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    padding: 20,
    paddingBottom: 24,
    gap: 10,
  },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  sheetTitle: {
    fontFamily: FONTS.sansBold,
    fontSize: 20,
    letterSpacing: -0.4,
  },
  sheetCloseCircle: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  map: { flex: 1 },
  webFallback: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  busMarker: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 6,
    paddingVertical: 3,
    borderRadius: 4,
    borderWidth: 1,
    borderColor: '#FFFFFF',
  },
  busMarkerText: { color: '#FFFFFF', fontSize: 10, fontWeight: '700' },
  detailCard: {
    borderRadius: 18,
    borderWidth: 1,
    padding: 14,
    gap: 10,
    shadowColor: '#4C1D95',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.05,
    shadowRadius: 10,
    elevation: 2,
  },
  detailHeader: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  regionBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
  },
  regionBadgeText: { fontSize: 10, fontWeight: '700', letterSpacing: 0.4 },
  detailTitle: { fontFamily: FONTS.serifSemiBold, fontSize: 16, flex: 1 },
  etaBadge: { fontFamily: FONTS.sansSemiBold, fontSize: 11, fontVariant: ['tabular-nums'] },
  detailSub: { fontFamily: FONTS.sansRegular, fontSize: 12, lineHeight: 17 },
  stepRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, marginTop: 2 },
  stepNum: {
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 1,
  },
  stepNumText: { fontFamily: FONTS.sansBold, fontSize: 11, fontVariant: ['tabular-nums'] },
  stepTitle: { fontFamily: FONTS.sansBold, fontSize: 13 },
  stepDetail: { fontFamily: FONTS.sansRegular, fontSize: 12, lineHeight: 17, marginTop: 1 },
  moveItBtn: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    marginTop: 6,
  },
  moveItBtnText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '700',
  },
  stepRightCol: { alignItems: 'flex-end', gap: 3 },
  stepEtaText: { fontSize: 10, fontWeight: '600', fontVariant: ['tabular-nums'] },
  optionTabsRow: { flexDirection: 'row', gap: 6, paddingVertical: 2 },
  optionTab: {
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 11,
    paddingVertical: 8,
    minWidth: 152,
    gap: 4,
  },
  optionTabTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  optionTabLabel: { fontSize: 12, fontWeight: '700' },
  optionTabMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
  },
  optionTabMeta: { fontSize: 11, fontWeight: '600', fontVariant: ['tabular-nums'] },
  optionMiniBadge: { paddingHorizontal: 4, paddingVertical: 1, borderRadius: 2 },
  optionMiniBadgeText: { fontSize: 9, fontWeight: '700', letterSpacing: 0.3 },
  paraRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  paraActiveBanner: { fontSize: 12, fontWeight: '600', flex: 1 },
  testBuzzBtn: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 4 },
  testBuzzText: { fontSize: 11, fontWeight: '700' },
  actionRow: { flexDirection: 'row', gap: 6, marginTop: 4 },
  actionBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 999,
    alignItems: 'center',
  },
  actionBtnSmall: {
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 999,
    borderWidth: 1,
    alignItems: 'center',
  },
  actionBtnText: { fontSize: 11, fontWeight: '700' },
});
