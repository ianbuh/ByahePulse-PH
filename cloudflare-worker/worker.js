/**
 * Free Cloudflare Worker Backend for ByahePulse PH
 * ---------------------------------------------------------------
 * Deploy for FREE (100,000 requests/day) at https://dash.cloudflare.com -> Workers & Pages:
 * 1. Create a Worker and paste this file.
 * 2. (Optional) Add KV Namespace binding: `REPORTS_KV` for shared live Queue & Flood reports
 *    with server-side 10-min rate limits + 45-min auto-expiry.
 * 3. (Optional) Add Secret `GEMINI_API_KEY` for cloud route planning.
 * 4. Copy your Worker URL (e.g. https://byahepulse-api.<you>.workers.dev)
 *    into `EXPO_PUBLIC_REPORTS_URL` in F:\byahepulse\.env!
 */
const REPORT_TTL_SECONDS = 45 * 60; // 45-minute auto-expiry
const RATE_LIMIT_SECONDS = 10 * 60; // 10-minute anti-troll cooldown per IP + target
const BEACON_TTL_MS = 2 * 60 * 1000; // 2-minute auto-expiry (no ghost buses)
const MIN_MOVEMENT_METERS = 80; // Must move >= 80m before becoming publicly visible
const MAX_SPEED_KMH = 120; // > 120 km/h jump silently shadow-filters GPS spoofers

function haversineMeters(lat1, lng1, lat2, lng2) {
  const R = 6371000;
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

export default {
  async fetch(request, env) {
    const cors = {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, POST, DELETE, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
    };

    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: cors });
    }

    const url = new URL(request.url);

    // ---------------------------------------------------------
    // 0A. CROWD-SOURCED LIVE BUS BEACONS (/beacons)
    //     4 "No-Ban" Anti-Troll Filters:
    //     1) >=80m real movement before public broadcast
    //     2) >120 km/h teleport -> silent shadow mode (200 OK, hidden from others)
    //     3) 2-minute auto-expiry (zero ghost buses)
    //     4) Nearby riders (<150m) cluster into Verified Bus (2+ riders)
    // ---------------------------------------------------------
    if (url.pathname === '/beacons' || url.pathname.startsWith('/beacons/')) {
      if (!env.REPORTS_KV) {
        return new Response(JSON.stringify({ beacons: [] }), {
          status: 200,
          headers: { ...cors, 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
        });
      }

      const raw = await env.REPORTS_KV.get('live_beacons_v1');
      const nowMs = Date.now();
      const all = (raw ? JSON.parse(raw) : []).filter((b) => nowMs - (b.updatedAtMs || 0) < BEACON_TTL_MS);

      if (request.method === 'GET') {
        // Only expose non-shadow beacons that have actually moved >= 80m
        const valid = all.filter((b) => !b.shadow && b.movedEnough);
        // Cluster riders within 150m on same route into 1 bus pin with rider count
        const clustered = [];
        for (const b of valid) {
          const match = clustered.find(
            (c) =>
              c.routeName === b.routeName &&
              haversineMeters(c.lat, c.lng, b.lat, b.lng) <= 150
          );
          if (match) {
            match.riders += 1;
            match.verified = match.riders >= 2;
            if (b.seatStatus) match.seatStatus = b.seatStatus;
            match.ageSecs = Math.min(match.ageSecs, Math.max(0, Math.round((nowMs - b.updatedAtMs) / 1000)));
          } else {
            clustered.push({
              id: b.id,
              routeName: b.routeName,
              operatorId: b.operatorId || 'saulog',
              operatorName: b.operatorName || 'Transit Bus',
              seatStatus: b.seatStatus || 'seats',
              lat: b.lat,
              lng: b.lng,
              riders: 1,
              verified: false,
              ageSecs: Math.max(0, Math.round((nowMs - b.updatedAtMs) / 1000)),
            });
          }
        }
        return new Response(JSON.stringify({ beacons: clustered }), {
          status: 200,
          headers: { ...cors, 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
        });
      }

      if (request.method === 'DELETE') {
        const id = url.pathname.replace('/beacons/', '').trim();
        const remaining = all.filter((b) => b.id !== id);
        await env.REPORTS_KV.put('live_beacons_v1', JSON.stringify(remaining), {
          expirationTtl: 180,
        });
        return new Response(JSON.stringify({ ok: true }), {
          status: 200,
          headers: { ...cors, 'Content-Type': 'application/json' },
        });
      }

      if (request.method === 'POST') {
        try {
          const body = await request.json();
          const id = String(body?.id || '').trim().slice(0, 32);
          const routeName = String(body?.routeName || 'Transit Bus').trim().slice(0, 60);
          const operatorId = String(body?.operatorId || 'saulog').trim().slice(0, 24);
          const operatorName = String(body?.operatorName || 'Transit Bus').trim().slice(0, 40);
          const seatStatus = ['seats', 'standing', 'full'].includes(body?.seatStatus)
            ? body.seatStatus
            : 'seats';
          const lat = Number(body?.lat);
          const lng = Number(body?.lng);
          if (!id || !Number.isFinite(lat) || !Number.isFinite(lng)) {
            return new Response(JSON.stringify({ error: 'Invalid beacon payload' }), {
              status: 400,
              headers: { ...cors, 'Content-Type': 'application/json' },
            });
          }

          const idx = all.findIndex((b) => b.id === id);
          let movedEnough = false;
          let shadow = false;

          if (idx >= 0) {
            const prev = all[idx];
            const dtHours = Math.max(0.001, (nowMs - prev.updatedAtMs) / 3600000);
            const stepMeters = haversineMeters(prev.lat, prev.lng, lat, lng);
            const speedKmh = (stepMeters / 1000) / dtHours;
            const totalMetersFromAnchor = haversineMeters(prev.anchorLat, prev.anchorLng, lat, lng);

            // Rule 2: Silent shadow filter for unrealistic >120 km/h GPS jumps (never bans user!)
            shadow = prev.shadow || speedKmh > MAX_SPEED_KMH;
            // Rule 1: Must move >=80m from starting spot before going public
            movedEnough = prev.movedEnough || totalMetersFromAnchor >= MIN_MOVEMENT_METERS;

            all[idx] = {
              ...prev,
              routeName,
              operatorId,
              operatorName,
              seatStatus,
              lat,
              lng,
              movedEnough,
              shadow,
              updatedAtMs: nowMs,
            };
          } else {
            all.push({
              id,
              routeName,
              operatorId,
              operatorName,
              seatStatus,
              anchorLat: lat,
              anchorLng: lng,
              lat,
              lng,
              movedEnough: false,
              shadow: false,
              updatedAtMs: nowMs,
            });
          }

          await env.REPORTS_KV.put('live_beacons_v1', JSON.stringify(all), {
            expirationTtl: 180,
          });

          // Always return 200 OK (no bans!) with honest movement status
          return new Response(JSON.stringify({ ok: true, publicVisible: movedEnough && !shadow }), {
            status: 200,
            headers: { ...cors, 'Content-Type': 'application/json' },
          });
        } catch {
          return new Response(JSON.stringify({ error: 'Invalid JSON' }), {
            status: 400,
            headers: { ...cors, 'Content-Type': 'application/json' },
          });
        }
      }
    }

    // ---------------------------------------------------------
    // 0. GRAB-STYLE LIVE FAMILY GPS TRACKING (/track/:token)
    // ---------------------------------------------------------
    if (url.pathname.startsWith('/track/')) {
      const token = url.pathname.replace('/track/', '').trim().slice(0, 24);
      if (!token || !env.REPORTS_KV) {
        return new Response(JSON.stringify({ active: false }), {
          status: 200,
          headers: { ...cors, 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
        });
      }
      const kvKey = `track:${token}`;

      if (request.method === 'GET') {
        const raw = await env.REPORTS_KV.get(kvKey);
        if (!raw) {
          return new Response(JSON.stringify({ active: false }), {
            status: 200,
            headers: { ...cors, 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
          });
        }
        const session = JSON.parse(raw);
        return new Response(
          JSON.stringify({
            active: true,
            ...session,
            ageSecs: Math.max(0, Math.round((Date.now() - (session.updatedAtMs || Date.now())) / 1000)),
          }),
          {
            status: 200,
            headers: { ...cors, 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
          }
        );
      }

      if (request.method === 'POST') {
        try {
          const body = await request.json();
          const lat = Number(body?.lat);
          const lng = Number(body?.lng);
          if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
            return new Response(JSON.stringify({ error: 'Invalid lat/lng' }), {
              status: 400,
              headers: { ...cors, 'Content-Type': 'application/json' },
            });
          }
          const payload = {
            token,
            lat,
            lng,
            dest: String(body?.dest || 'Destination').slice(0, 80),
            destLat: Number.isFinite(Number(body?.destLat)) ? Number(body.destLat) : null,
            destLng: Number.isFinite(Number(body?.destLng)) ? Number(body.destLng) : null,
            etaMins: Number.isFinite(Number(body?.etaMins)) ? Number(body.etaMins) : 0,
            distanceKm: Number.isFinite(Number(body?.distanceKm)) ? Number(body.distanceKm) : 0,
            updatedAtMs: Date.now(),
          };
          await env.REPORTS_KV.put(kvKey, JSON.stringify(payload), {
            expirationTtl: 4 * 60 * 60, // 4-hour privacy auto-expiry
          });
          return new Response(JSON.stringify({ ok: true }), {
            status: 200,
            headers: { ...cors, 'Content-Type': 'application/json' },
          });
        } catch {
          return new Response(JSON.stringify({ error: 'Invalid payload' }), {
            status: 400,
            headers: { ...cors, 'Content-Type': 'application/json' },
          });
        }
      }

      if (request.method === 'DELETE') {
        await env.REPORTS_KV.delete(kvKey);
        return new Response(JSON.stringify({ ok: true, stopped: true }), {
          status: 200,
          headers: { ...cors, 'Content-Type': 'application/json' },
        });
      }
    }

    // ---------------------------------------------------------
    // 1. LIVE SHARED QUEUE & FLOOD REPORTS (GET / POST /reports)
    // ---------------------------------------------------------
    if (url.pathname === '/reports') {
      if (!env.REPORTS_KV) {
        return new Response(JSON.stringify({ reports: [], mode: 'local-only' }), {
          status: 200,
          headers: { ...cors, 'Content-Type': 'application/json' },
        });
      }

      if (request.method === 'GET') {
        const raw = await env.REPORTS_KV.get('live_reports_v1');
        const list = raw ? JSON.parse(raw) : [];
        const cutoff = Date.now() - REPORT_TTL_SECONDS * 1000;
        const fresh = list.filter((r) => r.updatedAtMs > cutoff);
        return new Response(JSON.stringify({ reports: fresh }), {
          status: 200,
          headers: { ...cors, 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
        });
      }

      if (request.method === 'POST') {
        try {
          const body = await request.json();
          const { kind, targetId, statusValue, note } = body || {};
          if (!kind || !targetId || !statusValue) {
            return new Response(JSON.stringify({ error: 'Missing fields' }), {
              status: 400,
              headers: { ...cors, 'Content-Type': 'application/json' },
            });
          }

          // Server-side anti-troll rate limit per IP + targetId (10 mins)
          const ip = request.headers.get('CF-Connecting-IP') || 'anon';
          const rlKey = `rl:${ip}:${kind}:${targetId}`;
          const existingRl = await env.REPORTS_KV.get(rlKey);
          if (existingRl) {
            return new Response(
              JSON.stringify({ error: 'Cooldown active (10 min per spot).' }),
              { status: 429, headers: { ...cors, 'Content-Type': 'application/json' } }
            );
          }
          await env.REPORTS_KV.put(rlKey, '1', { expirationTtl: RATE_LIMIT_SECONDS });

          const raw = await env.REPORTS_KV.get('live_reports_v1');
          const list = raw ? JSON.parse(raw) : [];
          const cutoff = Date.now() - REPORT_TTL_SECONDS * 1000;
          const fresh = list.filter((r) => r.updatedAtMs > cutoff);

          const idx = fresh.findIndex((r) => r.kind === kind && r.targetId === targetId);
          const nowMs = Date.now();
          if (idx >= 0) {
            fresh[idx] = {
              ...fresh[idx],
              statusValue,
              note: typeof note === 'string' ? note.slice(0, 140) : fresh[idx].note,
              confirmations: (fresh[idx].confirmations || 1) + 1,
              updatedAtMs: nowMs,
              updatedAtIso: new Date(nowMs).toISOString(),
            };
          } else {
            fresh.push({
              kind,
              targetId,
              statusValue,
              note: typeof note === 'string' ? note.slice(0, 140) : undefined,
              confirmations: 1,
              updatedAtMs: nowMs,
              updatedAtIso: new Date(nowMs).toISOString(),
            });
          }

          await env.REPORTS_KV.put('live_reports_v1', JSON.stringify(fresh), {
            expirationTtl: REPORT_TTL_SECONDS,
          });

          return new Response(JSON.stringify({ ok: true, reports: fresh }), {
            status: 200,
            headers: { ...cors, 'Content-Type': 'application/json' },
          });
        } catch {
          return new Response(JSON.stringify({ error: 'Invalid report payload' }), {
            status: 400,
            headers: { ...cors, 'Content-Type': 'application/json' },
          });
        }
      }
    }

    // ---------------------------------------------------------
    // 2. CLOUD ROUTE PLANNER PROXY (POST /)
    // ---------------------------------------------------------
    if (request.method !== 'POST') {
      return new Response(JSON.stringify({ error: 'POST required' }), {
        status: 405,
        headers: { ...cors, 'Content-Type': 'application/json' },
      });
    }
    if (!env.GEMINI_API_KEY) {
      return new Response(JSON.stringify({ error: 'Missing GEMINI_API_KEY secret' }), {
        status: 500,
        headers: { ...cors, 'Content-Type': 'application/json' },
      });
    }

    try {
      const { prompt } = await request.json();
      if (!prompt || typeof prompt !== 'string' || prompt.length > 4000) {
        return new Response(JSON.stringify({ error: 'Invalid prompt' }), {
          status: 400,
          headers: { ...cors, 'Content-Type': 'application/json' },
        });
      }

      const upstream = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(
          env.GEMINI_API_KEY
        )}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ parts: [{ text: prompt }] }],
            generationConfig: {
              responseMimeType: 'application/json',
              temperature: 0.2,
            },
          }),
        }
      );

      const data = await upstream.json();
      const text = data?.candidates?.[0]?.content?.parts?.[0]?.text ?? null;
      return new Response(JSON.stringify({ text }), {
        status: upstream.ok ? 200 : upstream.status,
        headers: { ...cors, 'Content-Type': 'application/json' },
      });
    } catch {
      return new Response(JSON.stringify({ error: 'Upstream request failed' }), {
        status: 502,
        headers: { ...cors, 'Content-Type': 'application/json' },
      });
    }
  },
};
