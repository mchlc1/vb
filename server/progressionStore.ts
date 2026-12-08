import fs from 'node:fs';
import path from 'node:path';
import {
  BASELINE_RIVALS,
  computeLevelFromXp,
  getRankTierForRating,
  MAX_RATING,
  mergeAndSortLeaderboard,
  MIN_RATING,
  type LeaderboardEntry,
} from '../src/game/progression.ts';
import { type CharacterId } from '../src/game/characters.ts';
import { type WeaponId } from '../src/game/weapons.ts';

const VALID_CHARS = new Set<string>([
  'murmillo',
  'thraex',
  'retiarius',
  'hoplomachus',
  'jawa_pengembara',
  'jawa_prajurit',
  'jawa_pandai',
  'jawa_pengawal',
  'samurai_ronin',
  'samurai_guardian',
]);

const VALID_WEAPONS = new Set<string>([
  'gladius',
  'sica',
  'trident',
  'hasta',
  'keris',
  'golok',
  'pedang',
  'tombak',
  'katana',
  'yari',
]);

export interface LeaderboardSyncPayload {
  profileId: string;
  displayName: string;
  rating: number;
  wins: number;
  losses: number;
  totalXp: number;
  favoriteCharacter: CharacterId;
  favoriteWeapon: WeaponId;
}

export class ProgressionStore {
  private readonly filePath: string;
  private entries = new Map<string, LeaderboardEntry>();
  private persistTimer: ReturnType<typeof setTimeout> | null = null;

  constructor(dataFilePath?: string) {
    this.filePath =
      dataFilePath ?? path.resolve(process.cwd(), 'server', 'data', 'leaderboard.json');
    this.loadFromDisk();
  }

  private loadFromDisk(): void {
    try {
      if (fs.existsSync(this.filePath)) {
        const raw = fs.readFileSync(this.filePath, 'utf8');
        const parsed = JSON.parse(raw) as unknown;
        if (Array.isArray(parsed)) {
          for (const item of parsed) {
            if (item && typeof item === 'object' && typeof (item as LeaderboardEntry).profileId === 'string') {
              const e = item as LeaderboardEntry;
              this.entries.set(e.profileId, e);
            }
          }
        }
      }
    } catch {
      // Fall back gracefully if file is unreadable
    }
  }

  private schedulePersist(): void {
    if (this.persistTimer) return;
    this.persistTimer = setTimeout(() => {
      this.persistTimer = null;
      this.flushSync();
    }, 300);
  }

  flushSync(): void {
    try {
      const dir = path.dirname(this.filePath);
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }
      const topEntries = Array.from(this.entries.values())
        .sort((a, b) => b.rating - a.rating)
        .slice(0, 50);
      fs.writeFileSync(this.filePath, JSON.stringify(topEntries, null, 2), 'utf8');
    } catch {
      // Ignore write failures in read-only runtimes
    }
  }

  upsertEntry(payload: unknown): { ok: true; entry: LeaderboardEntry } | { ok: false; error: string } {
    if (!payload || typeof payload !== 'object') {
      return { ok: false, error: 'Payload progresi tidak valid.' };
    }
    const p = payload as Record<string, unknown>;
    if (typeof p.profileId !== 'string' || p.profileId.trim().length < 3 || p.profileId.length > 64) {
      return { ok: false, error: 'profileId tidak valid.' };
    }
    if (p.profileId.startsWith('npc-')) {
      return { ok: false, error: 'profileId dicadangkan.' };
    }

    const cleanName =
      typeof p.displayName === 'string' && p.displayName.trim().length > 0
        ? p.displayName.trim().slice(0, 20)
        : 'Petarung';

    const rating =
      typeof p.rating === 'number' && Number.isFinite(p.rating)
        ? Math.max(MIN_RATING, Math.min(MAX_RATING, Math.round(p.rating)))
        : 1000;
    const totalXp =
      typeof p.totalXp === 'number' && Number.isFinite(p.totalXp) && p.totalXp >= 0
        ? Math.min(500_000, Math.floor(p.totalXp))
        : 0;
    const wins =
      typeof p.wins === 'number' && Number.isFinite(p.wins) && p.wins >= 0
        ? Math.min(10_000, Math.floor(p.wins))
        : 0;
    const losses =
      typeof p.losses === 'number' && Number.isFinite(p.losses) && p.losses >= 0
        ? Math.min(10_000, Math.floor(p.losses))
        : 0;

    const favoriteCharacter: CharacterId =
      typeof p.favoriteCharacter === 'string' && VALID_CHARS.has(p.favoriteCharacter)
        ? (p.favoriteCharacter as CharacterId)
        : 'murmillo';
    const favoriteWeapon: WeaponId =
      typeof p.favoriteWeapon === 'string' && VALID_WEAPONS.has(p.favoriteWeapon)
        ? (p.favoriteWeapon as WeaponId)
        : 'gladius';

    const lvl = computeLevelFromXp(totalXp);
    const rank = getRankTierForRating(rating);
    const entry: LeaderboardEntry = {
      profileId: p.profileId.trim(),
      displayName: cleanName,
      rating,
      level: lvl.level,
      rankLabel: rank.label,
      wins,
      losses,
      totalXp,
      favoriteCharacter,
      favoriteWeapon,
      updatedAt: Date.now(),
    };

    this.entries.set(entry.profileId, entry);
    this.schedulePersist();
    return { ok: true, entry };
  }

  getLeaderboard(limit = 30): LeaderboardEntry[] {
    const merged = mergeAndSortLeaderboard(
      this.entries.size > 0 ? Array.from(this.entries.values()) : BASELINE_RIVALS
    );
    return merged.slice(0, Math.max(1, limit));
  }
}
