export type TierGrade = 'S' | 'A' | 'B' | 'C' | 'D' | 'F';

export interface ApiStarPower {
  id: number;
  name: string;
  path: string;
  version: number;
  description: string;
  descriptionHtml?: string;
  imageUrl: string;
  released: boolean;
}

export interface ApiGadget {
  id: number;
  name: string;
  path: string;
  version: number;
  description: string;
  descriptionHtml?: string;
  imageUrl: string;
  released: boolean;
}

export interface ApiBrawler {
  id: number;
  avatarId?: number;
  name: string;
  hash: string;
  path: string;
  fankit?: string;
  released: boolean;
  version?: number;
  link?: string;
  imageUrl: string;
  imageUrl2: string;
  imageUrl3?: string;
  class: {
    id: number;
    name: string;
  };
  rarity: {
    id: number;
    name: string;
    color: string;
  };
  unlock?: number | null;
  description: string;
  descriptionHtml?: string;
  starPowers: ApiStarPower[];
  gadgets: ApiGadget[];
}

export interface ApiGameMode {
  id: number;
  scId?: number;
  name: string;
  hash: string;
  version?: number;
  color: string;
  bgColor?: string;
  link?: string;
  imageUrl: string;
}

export interface ApiMap {
  id: number;
  new?: boolean;
  disabled: boolean;
  name: string;
  hash: string;
  version?: number;
  link?: string;
  imageUrl: string;
  credit?: string | null;
  environment?: {
    id: number;
    name: string;
    imageUrl?: string;
  };
  gameMode: ApiGameMode;
  lastActive?: number;
  dataUpdated?: number;
}

export interface ApiEventSlot {
  slot?: {
    id: number;
    name: string;
    emoji?: string;
    hash?: string;
    listAlone?: boolean;
    hideable?: boolean;
    hideForSlot?: number;
    background?: string | null;
  };
  predicted?: boolean;
  startTime: string;
  endTime: string;
  reward?: number;
  map: ApiMap;
  modifier?: unknown;
}

export interface ApiEventsResponse {
  active: ApiEventSlot[];
  upcoming: ApiEventSlot[];
  source?: 'supercell' | 'brawlify' | 'fallback';
  fetchedAt?: string;
}

export interface SupercellEventRotationItem {
  slotId: number;
  startTime: string;
  endTime: string;
  event: {
    id: number;
    mode: string;
    rawMode?: string;
    map: string;
    modifiers?: unknown[];
  };
}

export interface SupercellEventsApiResponse {
  ok: boolean;
  source?: 'supercell';
  fetchedAt?: string;
  events?: SupercellEventRotationItem[];
  code?: string;
  error?: string;
}

export interface SupercellBrawlerItem {
  id: number;
  name: string;
  starPowers?: { id: number; name: string }[];
  gadgets?: { id: number; name: string }[];
}

export interface SupercellBrawlersApiResponse {
  ok: boolean;
  source?: 'supercell';
  fetchedAt?: string;
  brawlers?: SupercellBrawlerItem[];
  code?: string;
  error?: string;
}

export interface Build3v3 {
  starPower: string;
  starPowerEs?: string;
  starPowerReason: string;
  gadget: string;
  gadgetEs?: string;
  gadgetReason: string;
  gearsPrimary: string[];
  gearsPrimaryReason?: string;
  gearsSituational: string[];
  gearsSituationalReason?: string;
}

export interface BuildAlt {
  modeLabel: string;
  starPower: string;
  starPowerEs?: string;
  gadget: string;
  gadgetEs?: string;
  reason: string;
  gearsPrimary?: string[];
  gearsPrimaryReason?: string;
  gearsSituational?: string[];
  gearsSituationalReason?: string;
}

export interface MetaBuildEntry {
  displayName?: string;
  rarity?: string;
  className?: string;
  officialId?: number;
  tier3v3: TierGrade;
  tierSolo: TierGrade;
  metaVerdict: string;
  hasBuffies: boolean;
  buffiesSummary: string;
  hyperchargeName: string;
  hyperchargeNameEs?: string;
  hyperchargeTip: string;
  build3v3: Build3v3;
  buildAlt: BuildAlt;
  howToPlay: string[];
  bestModes: string[];
  bestMaps: string[];
  avoidMaps: string[];
  strongAgainst: string[];
  weakAgainst: string[];
  difficulty: 1 | 2 | 3 | 4 | 5;
}

export type MetaBuildsMap = Record<string, MetaBuildEntry>;

export interface PatchChange {
  brawler: string;
  type: 'buff' | 'nerf' | 'rework' | 'new';
  tierChange: string;
  impact: string;
}

export interface PatchHistoryData {
  lastUpdated: string;
  seasonName: string;
  summary: string;
  changes: PatchChange[];
}

export type AutoUpdateChangeType =
  | 'tier_up'
  | 'tier_down'
  | 'build_change'
  | 'new_brawler'
  | 'buff'
  | 'nerf'
  | 'rework';

export type AutoUpdateCategory = 'patch' | 'meta_shift' | 'new_brawler';

export interface AutoUpdateChange {
  brawler: string;
  changeType: AutoUpdateChangeType;
  detail: string;
  reason: string;
}

export interface AutoUpdateEntry {
  id: string;
  category?: AutoUpdateCategory;
  date: string;
  title: string;
  summary: string;
  changes: AutoUpdateChange[];
}

export interface TrendingBrawlerItem {
  brawler: string;
  metric?: string;
  reason: string;
}

export interface MetaTrendingData {
  rising: TrendingBrawlerItem[];
  falling: TrendingBrawlerItem[];
}

export interface AutoUpdateLogData {
  lastCheckedAt?: string;
  lastCheckStatus?: string;
  trending?: MetaTrendingData;
  updates: AutoUpdateEntry[];
}

export interface GarageEntry {
  level11: boolean;
  hypercharge: boolean;
  buffies: boolean;
  power?: number;
  trophies?: number;
  highestTrophies?: number;
  rank?: number;
  starPowers?: string[];
  gadgets?: string[];
  gears?: string[];
}

export type GarageToggleField = 'level11' | 'hypercharge' | 'buffies';

export type GarageState = Record<string, GarageEntry>;

export interface ImportedAccountSummary {
  tag: string;
  name: string;
  trophies: number;
  highestTrophies: number;
  expLevel: number;
  soloVictories: number;
  duoVictories: number;
  victories3v3: number;
  clubName: string | null;
  clubTag: string | null;
  brawlersUnlocked: number;
  importedAt: string;
}

export interface PlayerApiAbility {
  id: number;
  name: string;
}

export interface PlayerApiGear {
  id: number;
  name: string;
  nameEs?: string;
  level?: number;
}

export interface PlayerApiBrawler {
  id: number;
  name: string;
  power: number;
  rank: number;
  trophies: number;
  highestTrophies: number;
  starPowers: PlayerApiAbility[];
  gadgets: PlayerApiAbility[];
  gears: PlayerApiGear[];
}

export interface PlayerApiProfile {
  tag: string;
  name: string;
  trophies: number;
  highestTrophies: number;
  expLevel: number;
  soloVictories: number;
  duoVictories: number;
  victories3v3: number;
  clubName: string | null;
  clubTag: string | null;
  importedAt: string;
  brawlers: PlayerApiBrawler[];
}

export type PlayerApiResponse =
  | { ok: true; player: PlayerApiProfile }
  | { ok: false; code?: string; error: string };

export interface EnrichedBrawler {
  slug: string;
  api: ApiBrawler;
  meta: MetaBuildEntry | null;
  garage: GarageEntry;
}

export type AppTab = 'brawlers' | 'tiers' | 'today' | 'draft' | 'garage' | 'patches';
