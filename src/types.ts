export type QueueStatus = 'smooth' | 'moderate' | 'long' | 'none';

export type FloodLevel = 'clear' | 'gutter' | 'knee' | 'impassable';

export type CommuterType = 'student' | 'worker';

export type TransportMode =
  | 'City Bus'
  | 'Provincial Bus'
  | 'EDSA Carousel'
  | 'Baby Bus'
  | 'Jeepney'
  | 'Modern Jeep'
  | 'UV Express'
  | 'Rail'
  | 'BGC Bus'
  | 'P2P Bus';

export interface RouteBay {
  id: string;
  hubId: string;
  gateOrBay: string;
  destination: string;
  via: string;
  mode: TransportMode;
  regularFare: number; // PHP
  studentFare: number; // PHP (20% discount)
  firstTrip: string;
  lastTrip: string;
  is24Hours?: boolean;
  nightAlternative?: string;
  status: QueueStatus;
  waitMins: number;
  confirmations: number;
  lastUpdatedIso: string;
  note?: string;
}

export interface TerminalHub {
  id: string;
  name: string;
  shortName: string;
  city: string;
  tagline: string;
  connections: string[];
  accentColor: string;
  routes: RouteBay[];
}

export interface ChokepointAlert {
  id: string;
  location: string;
  corridor: string;
  relatedHubIds: string[];
  floodLevel: FloodLevel;
  advisory: string;
  alternateTip: string;
  confirmations: number;
  lastUpdatedIso: string;
}

export interface PendingReport {
  id: string;
  kind: 'queue' | 'flood';
  targetId: string;
  targetLabel: string;
  hubName: string;
  statusValue: QueueStatus | FloodLevel;
  note?: string;
  createdAtIso: string;
}

export interface AppPersistedState {
  hubs: TerminalHub[];
  chokepoints: ChokepointAlert[];
  pinnedRouteIds: string[];
  commuterType: CommuterType;
  karmaPoints: number;
  lastSyncedIso: string;
  pendingReports: PendingReport[];
  simulatedOffline: boolean;
  darkMode?: boolean;
  paraDestination?: string | null;
}
