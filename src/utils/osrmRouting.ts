export interface LatLngPoint {
  latitude: number;
  longitude: number;
}

export interface RoadRouteResult {
  coordinates: LatLngPoint[];
  distanceKm: number;
  durationMins: number;
  isRoadSnapped: boolean;
}

/**
 * Fetches real road-snapped driving geometry from free OSRM (OpenStreetMap) routing.
 * Zero API key required. Falls back cleanly to the provided waypoints when offline.
 */
export async function fetchOsrmRoadRoute(
  waypoints: LatLngPoint[],
  isOffline: boolean
): Promise<RoadRouteResult> {
  if (isOffline || waypoints.length < 2) {
    return {
      coordinates: waypoints,
      distanceKm: estimateStraightKm(waypoints),
      durationMins: Math.max(5, Math.round(estimateStraightKm(waypoints) * 2.4)),
      isRoadSnapped: false,
    };
  }

  try {
    const coordsParam = waypoints
      .map((p) => `${p.longitude.toFixed(5)},${p.latitude.toFixed(5)}`)
      .join(';');
    const url = `https://router.project-osrm.org/route/v1/driving/${coordsParam}?overview=full&geometries=geojson`;
    const res = await fetch(url);
    if (!res.ok) throw new Error('OSRM HTTP ' + res.status);
    const data = await res.json();
    const route = data?.routes?.[0];
    const geoCoords: [number, number][] | undefined = route?.geometry?.coordinates;
    if (!geoCoords || geoCoords.length < 2) {
      throw new Error('Empty OSRM route');
    }
    const mapped: LatLngPoint[] = geoCoords.map(([lng, lat]) => ({
      latitude: lat,
      longitude: lng,
    }));
    const distanceKm = Math.round(((route.distance ?? 0) / 1000) * 10) / 10;
    const durationMins = Math.max(3, Math.round((route.duration ?? 0) / 60));
    return {
      coordinates: mapped,
      distanceKm,
      durationMins,
      isRoadSnapped: true,
    };
  } catch {
    return {
      coordinates: waypoints,
      distanceKm: estimateStraightKm(waypoints),
      durationMins: Math.max(5, Math.round(estimateStraightKm(waypoints) * 2.4)),
      isRoadSnapped: false,
    };
  }
}

function estimateStraightKm(pts: LatLngPoint[]): number {
  let total = 0;
  for (let i = 1; i < pts.length; i++) {
    const dLat = (pts[i].latitude - pts[i - 1].latitude) * 111.0;
    const dLng = (pts[i].longitude - pts[i - 1].longitude) * 107.0;
    total += Math.sqrt(dLat * dLat + dLng * dLng);
  }
  return Math.round(total * 10) / 10;
}
