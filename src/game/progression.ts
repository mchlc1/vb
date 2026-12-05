import { type CharacterId } from './characters.ts';
import { type DifficultyId, type DuelMode } from './combatEngine.ts';
import { type LocationId } from './locations.ts';
import { type WeaponId } from './weapons.ts';

export type RankTierId = 'perunggu' | 'perak' | 'emas' | 'adipati' | 'legenda';

export interface RankTierSpec {
  id: RankTierId;
  label: string;
  minRating: number;
  accentHex: string;
}

export const RANK_TIERS: readonly RankTierSpec[] = [
  { id: 'perunggu', label: 'Perunggu', minRating: 0, accentHex: '#cd7f32' },
  { id: 'perak', label: 'Perak', minRating: 1050, accentHex: '#cbd5e1' },
  { id: 'emas', label: 'Emas', minRating: 1200, accentHex: '#fbbf24' },
  { id: 'adipati', label: 'Adipati', minRating: 1400, accentHex: '#38bdf8' },
  { id: 'legenda', label: 'Legenda', minRating: 1650, accentHex: '#f43f5e' },
] as const;

export interface WeaponMasteryEntry {
  xp: number;
  matches: number;
  wins: number;
  damageDealt: number;
}

export interface CharacterProgressEntry {
  xp: number;
  matches: number;
  wins: number;
  parries: number;
}

export interface MatchHistoryRecord {
  id: string;
  timestamp: number;
  mode: DuelMode;
  location: LocationId;
  difficulty: DifficultyId;
  character: CharacterId;
  weapon: WeaponId;
  opponentName: string;
  won: boolean;
  damageDealt: number;
  parries: number;
  maxCombo: number;
  durationSec: number;
  xpEarned: number;
  ratingDelta: number;
}

export interface PlayerProfile {
  profileId: string;
  displayName: string;
  totalXp: number;
  rating: number;
  wins: number;
  losses: number;
  bestCombo: number;
  totalParries: number;
  totalDamage: number;
  updatedAt: number;
  weapons: Partial<Record<WeaponId, WeaponMasteryEntry>>;
  characters: Partial<Record<CharacterId, CharacterProgressEntry>>;
  history: MatchHistoryRecord[];
}

export interface MatchOutcomeInput {
  mode: DuelMode;
  location: LocationId;
  difficulty: DifficultyId;
  character: CharacterId;
  weapon: WeaponId;
  opponentName: string;
  opponentRating?: number;
  won: boolean;
  damageDealt: number;
  parries: number;
  maxCombo: number;
  durationSec: number;
  timestamp?: number;
}

export interface MatchRewardSummary {
  xpEarned: number;
  weaponXpEarned: number;
  characterXpEarned: number;
  ratingDelta: number;
  newRating: number;
  leveledUp: boolean;
  levelBefore: number;
  levelAfter: number;
  rankBefore: RankTierSpec;
  rankAfter: RankTierSpec;
}

export interface LeaderboardEntry {
  profileId: string;
  displayName: string;
  rating: number;
  level: number;
  rankLabel: string;
  wins: number;
  losses: number;
  totalXp: number;
  favoriteCharacter: CharacterId;
  favoriteWeapon: WeaponId;
  isNpc?: boolean;
  updatedAt: number;
}

export interface LevelProgressInfo {
  level: number;
  currentLevelXp: number;
  nextLevelXp: number;
  progressPct: number;
}

const STORAGE_KEY = 'aether_blade_player_profile_v1';
const MAX_HISTORY_ITEMS = 25;
export const STARTING_RATING = 1000;
export const MIN_RATING = 600;
export const MAX_RATING = 3000;

export function xpForNextLevel(level: number): number {
  const safeLevel = Math.max(1, Math.floor(level));
  return 100 + (safeLevel - 1) * 75;
}

export function computeLevelFromXp(totalXp: number): LevelProgressInfo {
  let remaining = Math.max(0, Math.floor(totalXp));
  let level = 1;
  while (level < 99) {
    const req = xpForNextLevel(level);
    if (remaining < req) {
      return {
        level,
        currentLevelXp: remaining,
        nextLevelXp: req,
        progressPct: Math.min(100, Math.round((remaining / req) * 100)),
      };
    }
    remaining -= req;
    level++;
  }
  const capReq = xpForNextLevel(level);
  return {
    level,
    currentLevelXp: Math.min(remaining, capReq),
    nextLevelXp: capReq,
    progressPct: 100,
  };
}

export function getMasteryTierLabel(level: number): string {
  if (level >= 8) return 'Empu';
  if (level >= 5) return 'Ahli';
  if (level >= 3) return 'Terlatih';
  return 'Pemula';
}

export function getRankTierForRating(rating: number): RankTierSpec {
  const safe = Number.isFinite(rating) ? rating : STARTING_RATING;
  let chosen = RANK_TIERS[0];
  for (let i = 0; i < RANK_TIERS.length; i++) {
    if (safe >= RANK_TIERS[i].minRating) {
      chosen = RANK_TIERS[i];
    }
  }
  return chosen;
}

export function computeRatingDelta(
  playerRating: number,
  opponentRating: number,
  won: boolean,
  mode: DuelMode,
  difficulty: DifficultyId
): number {
  const expected = 1 / (1 + Math.pow(10, (opponentRating - playerRating) / 400));
  const actual = won ? 1 : 0;
  let kFactor = mode === 'multiplayer' ? 28 : 16;
  if (mode === 'solo') {
    if (difficulty === 'normal') kFactor = 12;
    else if (difficulty === 'hard') kFactor = 18;
    else if (difficulty === 'brutal') kFactor = 24;
  }
  const rawDelta = Math.round(kFactor * (actual - expected));
  // Guarantee at least +4 for any win, and avoid punishing too harshly in solo losses
  if (won) return Math.max(4, rawDelta);
  return Math.min(-3, rawDelta);
}

export function createDefaultProfile(displayName = 'Petarung'): PlayerProfile {
  const cleanName = displayName.trim().slice(0, 20) || 'Petarung';
  const id =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID()
      : `p-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;

  return {
    profileId: id,
    displayName: cleanName,
    totalXp: 0,
    rating: STARTING_RATING,
    wins: 0,
    losses: 0,
    bestCombo: 0,
    totalParries: 0,
    totalDamage: 0,
    updatedAt: Date.now(),
    weapons: {},
    characters: {},
    history: [],
  };
}

export function sanitizeLoadedProfile(raw: unknown, fallbackName = 'Petarung'): PlayerProfile {
  if (!raw || typeof raw !== 'object') {
    return createDefaultProfile(fallbackName);
  }
  const r = raw as Record<string, unknown>;
  const base = createDefaultProfile(
    typeof r.displayName === 'string' ? r.displayName : fallbackName
  );
  if (typeof r.profileId === 'string' && r.profileId.length >= 3 && r.profileId.length <= 64) {
    base.profileId = r.profileId;
  }
  if (typeof r.totalXp === 'number' && Number.isFinite(r.totalXp) && r.totalXp >= 0) {
    base.totalXp = Math.floor(r.totalXp);
  }
  if (typeof r.rating === 'number' && Number.isFinite(r.rating)) {
    base.rating = Math.max(MIN_RATING, Math.min(MAX_RATING, Math.round(r.rating)));
  }
  if (typeof r.wins === 'number' && Number.isFinite(r.wins) && r.wins >= 0) {
    base.wins = Math.floor(r.wins);
  }
  if (typeof r.losses === 'number' && Number.isFinite(r.losses) && r.losses >= 0) {
    base.losses = Math.floor(r.losses);
  }
  if (typeof r.bestCombo === 'number' && Number.isFinite(r.bestCombo) && r.bestCombo >= 0) {
    base.bestCombo = Math.floor(r.bestCombo);
  }
  if (typeof r.totalParries === 'number' && Number.isFinite(r.totalParries) && r.totalParries >= 0) {
    base.totalParries = Math.floor(r.totalParries);
  }
  if (typeof r.totalDamage === 'number' && Number.isFinite(r.totalDamage) && r.totalDamage >= 0) {
    base.totalDamage = Math.floor(r.totalDamage);
  }
  if (typeof r.updatedAt === 'number' && Number.isFinite(r.updatedAt)) {
    base.updatedAt = r.updatedAt;
  }
  if (r.weapons && typeof r.weapons === 'object') {
    base.weapons = r.weapons as Partial<Record<WeaponId, WeaponMasteryEntry>>;
  }
  if (r.characters && typeof r.characters === 'object') {
    base.characters = r.characters as Partial<Record<CharacterId, CharacterProgressEntry>>;
  }
  if (Array.isArray(r.history)) {
    base.history = (r.history as MatchHistoryRecord[]).slice(0, MAX_HISTORY_ITEMS);
  }
  return base;
}

export function loadPlayerProfile(fallbackName = 'Petarung'): PlayerProfile {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return createDefaultProfile(fallbackName);
    }
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const created = createDefaultProfile(fallbackName);
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(created));
      return created;
    }
    return sanitizeLoadedProfile(JSON.parse(raw), fallbackName);
  } catch {
    return createDefaultProfile(fallbackName);
  }
}

export function savePlayerProfile(profile: PlayerProfile): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(profile));
  } catch {
    // Ignore storage restriction
  }
}

export function recordMatchOutcome(
  profile: PlayerProfile,
  outcome: MatchOutcomeInput
): { nextProfile: PlayerProfile; reward: MatchRewardSummary } {
  const now = outcome.timestamp ?? Date.now();
  const levelBeforeInfo = computeLevelFromXp(profile.totalXp);
  const rankBefore = getRankTierForRating(profile.rating);

  const safeDamage = Math.max(0, Math.round(outcome.damageDealt));
  const safeParries = Math.max(0, Math.round(outcome.parries));
  const safeCombo = Math.max(0, Math.round(outcome.maxCombo));

  // Deterministic XP calculation
  const baseWinXp = outcome.won ? 70 : 28;
  const modeBonus = outcome.mode === 'multiplayer' ? 25 : 0;
  const diffMult =
    outcome.mode === 'solo'
      ? outcome.difficulty === 'brutal'
        ? 1.4
        : outcome.difficulty === 'hard'
        ? 1.2
        : 1.0
      : 1.25;
  const perfBonus = Math.min(50, Math.round(safeDamage * 0.16) + safeParries * 10 + safeCombo * 4);
  const xpEarned = Math.round((baseWinXp + modeBonus + perfBonus) * diffMult);
  const weaponXpEarned = Math.round(xpEarned * 0.85);
  const characterXpEarned = Math.round(xpEarned * 0.9);

  const opponentRating =
    outcome.opponentRating ??
    (outcome.mode === 'solo'
      ? outcome.difficulty === 'brutal'
        ? 1350
        : outcome.difficulty === 'hard'
        ? 1120
        : 920
      : 1050);

  const ratingDelta = computeRatingDelta(
    profile.rating,
    opponentRating,
    outcome.won,
    outcome.mode,
    outcome.difficulty
  );
  const newRating = Math.max(MIN_RATING, Math.min(MAX_RATING, profile.rating + ratingDelta));

  const prevWeapon: WeaponMasteryEntry = profile.weapons[outcome.weapon] ?? {
    xp: 0,
    matches: 0,
    wins: 0,
    damageDealt: 0,
  };
  const nextWeapons: Partial<Record<WeaponId, WeaponMasteryEntry>> = {
    ...profile.weapons,
    [outcome.weapon]: {
      xp: prevWeapon.xp + weaponXpEarned,
      matches: prevWeapon.matches + 1,
      wins: prevWeapon.wins + (outcome.won ? 1 : 0),
      damageDealt: prevWeapon.damageDealt + safeDamage,
    },
  };

  const prevChar: CharacterProgressEntry = profile.characters[outcome.character] ?? {
    xp: 0,
    matches: 0,
    wins: 0,
    parries: 0,
  };
  const nextChars: Partial<Record<CharacterId, CharacterProgressEntry>> = {
    ...profile.characters,
    [outcome.character]: {
      xp: prevChar.xp + characterXpEarned,
      matches: prevChar.matches + 1,
      wins: prevChar.wins + (outcome.won ? 1 : 0),
      parries: prevChar.parries + safeParries,
    },
  };

  const matchRecord: MatchHistoryRecord = {
    id: `m-${now.toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    timestamp: now,
    mode: outcome.mode,
    location: outcome.location,
    difficulty: outcome.difficulty,
    character: outcome.character,
    weapon: outcome.weapon,
    opponentName: outcome.opponentName.slice(0, 28),
    won: outcome.won,
    damageDealt: safeDamage,
    parries: safeParries,
    maxCombo: safeCombo,
    durationSec: Math.max(1, Math.round(outcome.durationSec)),
    xpEarned,
    ratingDelta,
  };

  const nextTotalXp = profile.totalXp + xpEarned;
  const levelAfterInfo = computeLevelFromXp(nextTotalXp);
  const rankAfter = getRankTierForRating(newRating);

  const nextProfile: PlayerProfile = {
    ...profile,
    totalXp: nextTotalXp,
    rating: newRating,
    wins: profile.wins + (outcome.won ? 1 : 0),
    losses: profile.losses + (outcome.won ? 0 : 1),
    bestCombo: Math.max(profile.bestCombo, safeCombo),
    totalParries: profile.totalParries + safeParries,
    totalDamage: profile.totalDamage + safeDamage,
    updatedAt: now,
    weapons: nextWeapons,
    characters: nextChars,
    history: [matchRecord, ...profile.history].slice(0, MAX_HISTORY_ITEMS),
  };

  return {
    nextProfile,
    reward: {
      xpEarned,
      weaponXpEarned,
      characterXpEarned,
      ratingDelta,
      newRating,
      leveledUp: levelAfterInfo.level > levelBeforeInfo.level,
      levelBefore: levelBeforeInfo.level,
      levelAfter: levelAfterInfo.level,
      rankBefore,
      rankAfter,
    },
  };
}

export function getFavoriteWeapon(profile: PlayerProfile): WeaponId {
  let best: WeaponId = 'gladius';
  let bestMatches = -1;
  for (const [k, entry] of Object.entries(profile.weapons)) {
    if (entry && entry.matches > bestMatches) {
      bestMatches = entry.matches;
      best = k as WeaponId;
    }
  }
  return best;
}

export function getFavoriteCharacter(profile: PlayerProfile): CharacterId {
  let best: CharacterId = 'murmillo';
  let bestMatches = -1;
  for (const [k, entry] of Object.entries(profile.characters)) {
    if (entry && entry.matches > bestMatches) {
      bestMatches = entry.matches;
      best = k as CharacterId;
    }
  }
  return best;
}

export function profileToLeaderboardEntry(profile: PlayerProfile): LeaderboardEntry {
  const lvl = computeLevelFromXp(profile.totalXp);
  const rank = getRankTierForRating(profile.rating);
  return {
    profileId: profile.profileId,
    displayName: profile.displayName,
    rating: profile.rating,
    level: lvl.level,
    rankLabel: rank.label,
    wins: profile.wins,
    losses: profile.losses,
    totalXp: profile.totalXp,
    favoriteCharacter: getFavoriteCharacter(profile),
    favoriteWeapon: getFavoriteWeapon(profile),
    updatedAt: profile.updatedAt,
  };
}

export const BASELINE_RIVALS: readonly LeaderboardEntry[] = [
  {
    profileId: 'npc-ranggalawe',
    displayName: 'Senopati Ranggalawe',
    rating: 1460,
    level: 12,
    rankLabel: 'Adipati',
    wins: 38,
    losses: 11,
    totalXp: 4850,
    favoriteCharacter: 'jawa_prajurit',
    favoriteWeapon: 'tombak',
    isNpc: true,
    updatedAt: 0,
  },
  {
    profileId: 'npc-verus',
    displayName: 'Gladiator Verus',
    rating: 1290,
    level: 9,
    rankLabel: 'Emas',
    wins: 24,
    losses: 9,
    totalXp: 2900,
    favoriteCharacter: 'murmillo',
    favoriteWeapon: 'gladius',
    isNpc: true,
    updatedAt: 0,
  },
  {
    profileId: 'npc-gandring',
    displayName: 'Empu Tirtayasa',
    rating: 1130,
    level: 6,
    rankLabel: 'Perak',
    wins: 14,
    losses: 8,
    totalXp: 1450,
    favoriteCharacter: 'jawa_pandai',
    favoriteWeapon: 'keris',
    isNpc: true,
    updatedAt: 0,
  },
  {
    profileId: 'npc-priscus',
    displayName: 'Retiarius Priscus',
    rating: 980,
    level: 3,
    rankLabel: 'Perunggu',
    wins: 6,
    losses: 6,
    totalXp: 420,
    favoriteCharacter: 'retiarius',
    favoriteWeapon: 'trident',
    isNpc: true,
    updatedAt: 0,
  },
];

export function mergeAndSortLeaderboard(
  serverEntries: readonly LeaderboardEntry[],
  localProfile?: PlayerProfile | null
): LeaderboardEntry[] {
  const byId = new Map<string, LeaderboardEntry>();
  for (const npc of BASELINE_RIVALS) {
    byId.set(npc.profileId, npc);
  }
  for (const e of serverEntries) {
    if (e && typeof e.profileId === 'string') {
      byId.set(e.profileId, e);
    }
  }
  if (localProfile) {
    byId.set(localProfile.profileId, profileToLeaderboardEntry(localProfile));
  }

  return Array.from(byId.values()).sort((a, b) => {
    if (b.rating !== a.rating) return b.rating - a.rating;
    if (b.wins !== a.wins) return b.wins - a.wins;
    return b.totalXp - a.totalXp;
  });
}
