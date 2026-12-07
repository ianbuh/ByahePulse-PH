# ByahePulse PH

Offline-first Philippine transit companion for **Metro Manila, Cavite, Laguna, Rizal, Batangas, and Central Luzon**. Built with Expo / React Native (iOS, Android, and Web PWA) and a Cloudflare Workers edge backend.

**[Live Web App (PWA)](https://byahepulse.expo.app)**

---

## Overview

Commuting in the Philippines means juggling provincial buses, Cavite baby buses, modern e-jeeps, EDSA Carousel, and rail cutoff times — often with weak mobile signal. **ByahePulse PH** puts verified terminal gates, official fare tables, multimodal routing, and crowd-sourced transit updates into a single lightweight app that works offline.

## Core Features

- **Multimodal Route Planner** — Compares Bus, Rail (LRT-1 / MRT-3 / LRT-2), P2P, Baby Bus, and Move It hybrid legs with per-step ETAs, one-way/round-trip fares (Regular & 20% Student/PWD/Senior), Beep Card load totals, and automatic 10 PM rail-cutoff switching.
- **Interactive Vector Map** — 60fps MapLibre GL + OpenFreeMap (`liberty` light / `fiord` dark) on Web and native Apple Maps / Google Maps on mobile, with OSRM road-snapped route polylines.
- **Corridor-Aware Live Bus Beacons (`On Board`)** — Riders broadcast anonymous live bus pins with operator badges (Saulog Transit, Cavite Baby Bus, EDSA Carousel, Modern E-Jeep, P2P) and seat availability (`Seats Open` / `Standing` / `Full`). Includes movement verification (`≥ 80m`), spoof shadow-filtering, multi-rider verification clustering, and 2-minute auto-expiry.
- **Live Family Safety Link** — Generates a private session URL (`?track=BP-XXXXXX`) that streams live GPS updates every 5 seconds onto a shared map and wipes immediately when stopped.
- **Para! Drop-Off Wake-Up Alarm** — Geofenced drop-off alert with audio chime and haptic vibration.
- **Offline-First Terminal & Flood Advisories** — Terminal gates, 24/7 night routes, and flood checkpoints stay cached offline via AsyncStorage and a PWA Service Worker, with 10-minute cooldowns and 2.5 km GPS proximity checks on new reports.

## Architecture

| Layer | Technology |
| --- | --- |
| Mobile & Web App | Expo, React Native, TypeScript, `react-native-maps`, `expo-location` |
| Web Maps & Routing | MapLibre GL JS, OpenFreeMap vector tiles, OSRM |
| Offline & PWA | `AsyncStorage`, Service Worker (`public/sw.js`), Web App Manifest |
| Edge API & Live State | Cloudflare Workers + Workers KV (`cloudflare-worker/worker.js`) |

## Project Structure

```text
byahepulse/
├── App.tsx                       # App shell, navigation dock, offline state & PWA lifecycle
├── src/
│   ├── components/
│   │   ├── CalabarzonTrafficMap.tsx   # Interactive map, Plan Route sheet & On Board picker
│   │   ├── LiveFamilyTrackerModal.tsx # Real-time shared Family Safety map view
│   │   ├── WebLeafletMap.tsx          # MapLibre GL web map renderer
│   │   ├── RouteCard.tsx              # Terminal route rows
│   │   ├── ReportModal.tsx            # Queue status reporting modal
│   │   ├── SettingsModal.tsx          # Preferences & fare matrix metadata
│   │   └── InstallPwaBanner.tsx       # Mobile Add-to-Home-Screen prompt
│   ├── data/hubs.ts                   # Offline terminal, gate, fare & flood seed data
│   ├── utils/                         # Geocoding, OSRM routing, live beacons, tracker & guards
│   └── theme.ts                       # Light & Dark design tokens
├── public/                            # PWA manifest, icons, version.json & Service Worker
└── cloudflare-worker/worker.js        # Edge API for /beacons, /track/:token & /reports
```

## Getting Started

```bash
npm install
npx expo start
```

### Build & Export Web PWA

```bash
npx expo export --platform web --output-dir dist
```

### Edge Backend (Cloudflare Workers)

1. Create a KV namespace in Cloudflare Dashboard and bind it as `REPORTS_KV`.
2. Deploy `cloudflare-worker/worker.js` to Cloudflare Workers.
3. Point `EXPO_PUBLIC_TRACKER_URL` and `EXPO_PUBLIC_REPORTS_URL` to your Worker URL.

## License

MIT
