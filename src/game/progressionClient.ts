import {
  getFavoriteCharacter,
  getFavoriteWeapon,
  mergeAndSortLeaderboard,
  type LeaderboardEntry,
  type PlayerProfile,
} from './progression';

export async function fetchLeaderboardWithProfile(
  localProfile: PlayerProfile
): Promise<LeaderboardEntry[]> {
  try {
    const res = await fetch('/api/progression/leaderboard', {
      method: 'GET',
      headers: { Accept: 'application/json' },
    });
    if (!res.ok) {
      return mergeAndSortLeaderboard([], localProfile);
    }
    const contentType = res.headers.get('content-type') || '';
    if (!contentType.includes('application/json')) {
      return mergeAndSortLeaderboard([], localProfile);
    }
    const data = (await res.json()) as { entries?: LeaderboardEntry[] };
    const serverEntries = Array.isArray(data?.entries) ? data.entries : [];
    return mergeAndSortLeaderboard(serverEntries, localProfile);
  } catch {
    return mergeAndSortLeaderboard([], localProfile);
  }
}

export async function syncProfileToServer(profile: PlayerProfile): Promise<LeaderboardEntry[]> {
  try {
    const res = await fetch('/api/progression/sync', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({
        profileId: profile.profileId,
        displayName: profile.displayName,
        rating: profile.rating,
        wins: profile.wins,
        losses: profile.losses,
        totalXp: profile.totalXp,
        favoriteCharacter: getFavoriteCharacter(profile),
        favoriteWeapon: getFavoriteWeapon(profile),
      }),
    });
    if (!res.ok) {
      return mergeAndSortLeaderboard([], profile);
    }
    const contentType = res.headers.get('content-type') || '';
    if (!contentType.includes('application/json')) {
      return mergeAndSortLeaderboard([], profile);
    }
    const data = (await res.json()) as { entries?: LeaderboardEntry[] };
    const serverEntries = Array.isArray(data?.entries) ? data.entries : [];
    return mergeAndSortLeaderboard(serverEntries, profile);
  } catch {
    return mergeAndSortLeaderboard([], profile);
  }
}
