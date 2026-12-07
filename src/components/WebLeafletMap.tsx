import React, { useEffect, useRef, useState } from 'react';
import { Platform, View } from 'react-native';
import {
  formatSeatLabel,
  getBusOperatorMeta,
  LiveBusBeacon,
} from '../utils/liveBusBeacons';

export interface WebMapHubPin {
  id: string;
  label: string;
  latitude: number;
  longitude: number;
  color: string;
}

interface Props {
  darkMode: boolean;
  hubs: WebMapHubPin[];
  selectedHubId: string;
  myLocation: { latitude: number; longitude: number };
  customDest: { name: string; latitude: number; longitude: number } | null;
  roadCoords: { latitude: number; longitude: number }[];
  beacons?: LiveBusBeacon[];
  flyToTrigger?: number;
  onSelectHub: (hubId: string) => void;
  onSelectBeacon?: (beacon: LiveBusBeacon) => void;
}

let mapLibreLoadPromise: Promise<any> | null = null;

function ensureMapLibreLoaded(): Promise<any> {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return Promise.resolve(null);
  }
  const win = window as any;
  if (win.maplibregl) return Promise.resolve(win.maplibregl);
  if (mapLibreLoadPromise) return mapLibreLoadPromise;

  mapLibreLoadPromise = new Promise((resolve, reject) => {
    if (!document.getElementById('byahepulse-maplibre-css')) {
      const link = document.createElement('link');
      link.id = 'byahepulse-maplibre-css';
      link.rel = 'stylesheet';
      link.href = 'https://unpkg.com/maplibre-gl@4.7.1/dist/maplibre-gl.css';
      document.head.appendChild(link);
    }
    if (!document.getElementById('byahepulse-maplibre-style')) {
      const style = document.createElement('style');
      style.id = 'byahepulse-maplibre-style';
      style.textContent = `
        .bp-hub-marker { display:flex; flex-direction:column; align-items:center; cursor:pointer; }
        .bp-hub-dot { width:14px; height:14px; border-radius:50%; border:2.5px solid #fff; box-shadow:0 2px 8px rgba(0,0,0,0.28); transition:transform .15s ease; }
        .bp-hub-dot.active { width:18px; height:18px; border-width:3px; transform:scale(1.08); }
        .bp-hub-pill { margin-top:3px; padding:2px 7px; border-radius:999px; font-size:10px; font-weight:700; white-space:nowrap; font-family:-apple-system,BlinkMacSystemFont,"SF Pro Text",sans-serif; box-shadow:0 1px 4px rgba(0,0,0,0.18); }
        .bp-me-dot { width:15px; height:15px; border-radius:50%; background:#2563EB; border:3px solid #fff; box-shadow:0 0 0 6px rgba(37,99,235,0.25); }
        .bp-dest-dot { width:18px; height:18px; border-radius:50%; background:#F43F5E; border:3px solid #fff; box-shadow:0 2px 10px rgba(244,63,94,0.45); }
        .bp-bus-pin { display:flex; align-items:center; gap:5px; padding:2px 8px 2px 2px; border-radius:999px; font-size:10px; font-weight:700; color:#fff; background:#111214; border:2px solid #fff; box-shadow:0 3px 10px rgba(0,0,0,0.32); white-space:nowrap; cursor:pointer; font-family:-apple-system,BlinkMacSystemFont,"SF Pro Text",sans-serif; }
        .bp-bus-pin img { width:22px; height:22px; border-radius:50%; object-fit:cover; display:block; flex-shrink:0; }
        .bp-bus-pin.verified { box-shadow:0 0 0 2px #10B981, 0 3px 10px rgba(0,0,0,0.32); }
        .maplibregl-ctrl-attrib { font-size:9px !important; opacity:0.7; }
      `;
      document.head.appendChild(style);
    }

    const script = document.createElement('script');
    script.src = 'https://unpkg.com/maplibre-gl@4.7.1/dist/maplibre-gl.js';
    script.async = true;
    script.onload = () => resolve((window as any).maplibregl);
    script.onerror = (err) => reject(err);
    document.head.appendChild(script);
  });

  return mapLibreLoadPromise;
}

export const WebLeafletMap: React.FC<Props> = ({
  darkMode,
  hubs,
  selectedHubId,
  myLocation,
  customDest,
  roadCoords,
  beacons = [],
  flyToTrigger = 0,
  onSelectHub,
  onSelectBeacon,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapInstanceRef = useRef<any>(null);
  const markersRef = useRef<any[]>([]);
  const meMarkerRef = useRef<any>(null);
  const lastFitSignatureRef = useRef<string>('');
  const onSelectHubRef = useRef(onSelectHub);
  onSelectHubRef.current = onSelectHub;
  const onSelectBeaconRef = useRef(onSelectBeacon);
  onSelectBeaconRef.current = onSelectBeacon;

  const [mapReady, setMapReady] = useState(false);
  const styleUrl = darkMode
    ? 'https://tiles.openfreemap.org/styles/fiord'
    : 'https://tiles.openfreemap.org/styles/liberty';

  // Initialize MapLibre directly in page DOM (real HTTPS origin, no srcdoc null-origin CORS blocks!)
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    let cancelled = false;

    ensureMapLibreLoaded()
      .then((maplibregl) => {
        if (cancelled || !maplibregl || !containerRef.current) return;
        if (mapInstanceRef.current) {
          mapInstanceRef.current.remove();
          mapInstanceRef.current = null;
        }
        const map = new maplibregl.Map({
          container: containerRef.current,
          style: styleUrl,
          center: [121.02, 14.48],
          zoom: 11,
          attributionControl: true,
        });
        mapInstanceRef.current = map;
        map.on('load', () => {
          if (!cancelled) setMapReady(true);
        });
      })
      .catch(() => {});

    return () => {
      cancelled = true;
      setMapReady(false);
      markersRef.current.forEach((m) => m.remove());
      markersRef.current = [];
      if (meMarkerRef.current) {
        meMarkerRef.current.remove();
        meMarkerRef.current = null;
      }
      lastFitSignatureRef.current = '';
      if (mapInstanceRef.current) {
        mapInstanceRef.current.remove();
        mapInstanceRef.current = null;
      }
    };
  }, [styleUrl]);

  // Sync markers and vector route polyline whenever props or mapReady change
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const map = mapInstanceRef.current;
    const maplibregl = (window as any)?.maplibregl;
    if (!map || !maplibregl) return;

    // Clear old markers
    markersRef.current.forEach((m) => m.remove());
    markersRef.current = [];

    const pillBg = darkMode ? 'rgba(22, 24, 29, 0.94)' : 'rgba(255, 255, 255, 0.95)';
    const pillText = darkMode ? '#F7F8FA' : '#111214';
    const pillBorder = darkMode ? '1px solid rgba(255,255,255,0.14)' : '1px solid rgba(17,18,20,0.08)';

    // Update user/commuter GPS blue dot in-place (zero blink, smooth movement!)
    if (myLocation) {
      if (meMarkerRef.current) {
        meMarkerRef.current.setLngLat([myLocation.longitude, myLocation.latitude]);
      } else {
        const meEl = document.createElement('div');
        meEl.className = 'bp-me-dot';
        meMarkerRef.current = new maplibregl.Marker({ element: meEl })
          .setLngLat([myLocation.longitude, myLocation.latitude])
          .addTo(map);
      }
    }

    // Transit hub pins
    hubs.forEach((h) => {
      const isSelected = h.id === selectedHubId;
      const wrap = document.createElement('div');
      wrap.className = 'bp-hub-marker';

      const dot = document.createElement('div');
      dot.className = 'bp-hub-dot' + (isSelected ? ' active' : '');
      dot.style.background = h.color;
      wrap.appendChild(dot);

      if (isSelected) {
        const pill = document.createElement('div');
        pill.className = 'bp-hub-pill';
        pill.style.background = pillBg;
        pill.style.color = pillText;
        pill.style.border = pillBorder;
        pill.textContent = h.label;
        wrap.appendChild(pill);
      }

      wrap.addEventListener('click', (e) => {
        e.stopPropagation();
        onSelectHubRef.current(h.id);
      });

      markersRef.current.push(
        new maplibregl.Marker({ element: wrap, anchor: 'center' })
          .setLngLat([h.longitude, h.latitude])
          .addTo(map)
      );
    });

    // Custom destination pin
    if (customDest) {
      const dWrap = document.createElement('div');
      dWrap.className = 'bp-hub-marker';
      const dDot = document.createElement('div');
      dDot.className = 'bp-dest-dot';
      const dPill = document.createElement('div');
      dPill.className = 'bp-hub-pill';
      dPill.style.background = pillBg;
      dPill.style.color = pillText;
      dPill.style.border = pillBorder;
      dPill.textContent = customDest.name;
      dWrap.appendChild(dDot);
      dWrap.appendChild(dPill);

      markersRef.current.push(
        new maplibregl.Marker({ element: dWrap, anchor: 'center' })
          .setLngLat([customDest.longitude, customDest.latitude])
          .addTo(map)
      );
    }

    // Live crowd-sourced Bus Beacons with custom operator bus icons + direction + seat tag!
    beacons.forEach((b) => {
      const op = getBusOperatorMeta(b.operatorId);
      const el = document.createElement('div');
      el.className = 'bp-bus-pin' + (b.verified ? ' verified' : '');
      el.style.background = op.color;

      const img = document.createElement('img');
      img.src = op.webIconPath;
      img.alt = op.shortName;
      el.appendChild(img);

      const label = document.createElement('span');
      const shortRoute = b.routeName.length > 14 ? `${b.routeName.slice(0, 13)}…` : b.routeName;
      const seatTag = formatSeatLabel(b.seatStatus);
      label.textContent = b.verified
        ? `✓ ${op.shortName} → ${shortRoute} (${b.riders})`
        : `${op.shortName} → ${shortRoute} · ${seatTag}`;
      el.appendChild(label);

      el.addEventListener('click', (e) => {
        e.stopPropagation();
        onSelectBeaconRef.current?.(b);
      });

      markersRef.current.push(
        new maplibregl.Marker({ element: el, anchor: 'center' })
          .setLngLat([b.lng, b.lat])
          .addTo(map)
      );
    });

    // Road route polyline
    if (mapReady && map.isStyleLoaded()) {
      const routeColor = darkMode ? '#818CF8' : '#111214';
      const routeCasing = darkMode ? '#0E0F12' : '#FFFFFF';
      const coords = roadCoords.map((c) => [c.longitude, c.latitude]);

      const geojson =
        coords.length >= 2
          ? {
              type: 'FeatureCollection',
              features: [
                {
                  type: 'Feature',
                  geometry: { type: 'LineString', coordinates: coords },
                },
              ],
            }
          : { type: 'FeatureCollection', features: [] };

      const existingSource = map.getSource('bp-route');
      if (existingSource) {
        existingSource.setData(geojson);
      } else if (coords.length >= 2) {
        map.addSource('bp-route', { type: 'geojson', data: geojson });
        map.addLayer({
          id: 'bp-route-casing',
          type: 'line',
          source: 'bp-route',
          layout: { 'line-join': 'round', 'line-cap': 'round' },
          paint: { 'line-color': routeCasing, 'line-width': 7.5, 'line-opacity': 0.88 },
        });
        map.addLayer({
          id: 'bp-route-line',
          type: 'line',
          source: 'bp-route',
          layout: { 'line-join': 'round', 'line-cap': 'round' },
          paint: { 'line-color': routeColor, 'line-width': 4.5, 'line-opacity': 0.96 },
        });
      }

      if (coords.length >= 2) {
        const destSig = customDest
          ? `${customDest.latitude.toFixed(4)},${customDest.longitude.toFixed(4)}`
          : `${coords[coords.length - 1][0].toFixed(4)},${coords[coords.length - 1][1].toFixed(4)}`;
        if (lastFitSignatureRef.current !== destSig) {
          lastFitSignatureRef.current = destSig;
          const bounds = new maplibregl.LngLatBounds();
          coords.forEach((pt) => bounds.extend(pt));
          map.fitBounds(bounds, { padding: 48, maxZoom: 15, duration: 500 });
        }
      } else {
        lastFitSignatureRef.current = '';
      }
    }
  }, [darkMode, hubs, selectedHubId, myLocation, customDest, roadCoords, beacons, mapReady]);

  // Smoothly fly camera to user GPS blue dot when GPS button is tapped
  useEffect(() => {
    if (Platform.OS !== 'web' || !flyToTrigger) return;
    const map = mapInstanceRef.current;
    if (!map || !myLocation) return;
    try {
      map.flyTo({
        center: [myLocation.longitude, myLocation.latitude],
        zoom: 14.5,
        duration: 850,
      });
    } catch {
      // Ignore
    }
  }, [flyToTrigger, myLocation]);

  if (Platform.OS !== 'web') return <View />;

  return React.createElement('div', {
    ref: containerRef,
    style: {
      width: '100%',
      height: '100%',
      backgroundColor: darkMode ? '#141B29' : '#F4F5F7',
    },
  });
};
