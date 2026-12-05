import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  computeLevelFromXp,
  computeRatingDelta,
  createDefaultProfile,
  getMasteryTierLabel,
  getRankTierForRating,
  mergeAndSortLeaderboard,
  recordMatchOutcome,
  xpForNextLevel,
} from './progression.ts';
import { ProgressionStore } from '../../server/progressionStore.ts';

test('computeLevelFromXp advances levels accurately along quadratic curve', () => {
  assert.equal(xpForNextLevel(1), 100);
  assert.equal(xpForNextLevel(2), 175);

  const lv1 = computeLevelFromXp(0);
  assert.equal(lv1.level, 1);
  assert.equal(lv1.currentLevelXp, 0);
  assert.equal(lv1.nextLevelXp, 100);

  const lv2 = computeLevelFromXp(100);
  assert.equal(lv2.level, 2);
  assert.equal(lv2.currentLevelXp, 0);
  assert.equal(lv2.nextLevelXp, 175);

  const lv3 = computeLevelFromXp(100 + 175 + 25);
  assert.equal(lv3.level, 3);
  assert.equal(lv3.currentLevelXp, 25);

  assert.equal(getMasteryTierLabel(1), 'Pemula');
  assert.equal(getMasteryTierLabel(3), 'Terlatih');
  assert.equal(getMasteryTierLabel(5), 'Ahli');
  assert.equal(getMasteryTierLabel(8), 'Empu');
});

test('getRankTierForRating and computeRatingDelta map Elo ratings accurately', () => {
  assert.equal(getRankTierForRating(950).id, 'perunggu');
  assert.equal(getRankTierForRating(1100).id, 'perak');
  assert.equal(getRankTierForRating(1250).id, 'emas');
  assert.equal(getRankTierForRating(1450).id, 'adipati');
  assert.equal(getRankTierForRating(1700).id, 'legenda');

  const winDelta = computeRatingDelta(1000, 1200, true, 'multiplayer', 'normal');
  const lossDelta = computeRatingDelta(1000, 1200, false, 'multiplayer', 'normal');
  assert.ok(winDelta >= 18, `Beating stronger opponent should give >=18 ELO, got ${winDelta}`);
  assert.ok(lossDelta <= -3 && lossDelta >= -15, `Losing to stronger opponent should lose mild ELO, got ${lossDelta}`);
});

test('recordMatchOutcome updates XP, weapon mastery, character progress, and capped match history', () => {
  let profile = createDefaultProfile('Gajah Mada');
  assert.equal(profile.wins, 0);
  assert.equal(profile.rating, 1000);

  // Win 1 in Majapahit Kotaraja on brutal with Keris
  const res1 = recordMatchOutcome(profile, {
    mode: 'solo',
    location: 'majapahit_kotaraja',
    difficulty: 'brutal',
    character: 'jawa_prajurit',
    weapon: 'keris',
    opponentName: 'Prajurit Rival',
    won: true,
    damageDealt: 140,
    parries: 3,
    maxCombo: 4,
    durationSec: 32,
    timestamp: 1000,
  });
  profile = res1.nextProfile;
  assert.equal(profile.wins, 1);
  assert.equal(profile.losses, 0);
  assert.ok(res1.reward.xpEarned > 100);
  assert.equal(res1.reward.leveledUp, true);
  assert.ok(res1.reward.levelAfter >= 2);
  assert.ok(profile.rating > 1000);
  assert.equal(profile.weapons.keris?.wins, 1);
  assert.equal(profile.weapons.keris?.damageDealt, 140);
  assert.equal(profile.characters.jawa_prajurit?.parries, 3);
  assert.equal(profile.history.length, 1);

  // Record 30 more matches to verify history caps at 25
  for (let i = 0; i < 30; i++) {
    profile = recordMatchOutcome(profile, {
      mode: 'solo',
      location: 'colosseum',
      difficulty: 'normal',
      character: 'murmillo',
      weapon: 'gladius',
      opponentName: 'Secutor',
      won: i % 2 === 0,
      damageDealt: 60,
      parries: 1,
      maxCombo: 2,
      durationSec: 20,
      timestamp: 2000 + i,
    }).nextProfile;
  }
  assert.equal(profile.history.length, 25);
  assert.equal(profile.bestCombo, 4);
});

test('mergeAndSortLeaderboard merges player profile and sorts descending by rating', () => {
  let profile = createDefaultProfile('Pandawa');
  profile = { ...profile, rating: 1380, wins: 20, totalXp: 2100 };

  const board = mergeAndSortLeaderboard([], profile);
  assert.ok(board.length >= 5);
  for (let i = 1; i < board.length; i++) {
    assert.ok(board[i - 1].rating >= board[i].rating);
  }
  const pandawaIdx = board.findIndex((e) => e.profileId === profile.profileId);
  assert.equal(pandawaIdx, 1); // Behind Senopati Ranggalawe (1460) and ahead of Verus (1290)
});

test('ProgressionStore validates payloads, rejects reserved IDs, and persists leaderboard', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ab-prog-'));
  const filePath = path.join(tmpDir, 'leaderboard.json');
  try {
    const store = new ProgressionStore(filePath);

    const bad = store.upsertEntry({ profileId: 'npc-cheater', rating: 2999 });
    assert.equal(bad.ok, false);

    // Extreme rating should be clamped to MAX_RATING (3000)
    const ok = store.upsertEntry({
      profileId: 'player-abc-123',
      displayName: '  Ken Arok  ',
      rating: 99999,
      wins: 12,
      losses: 2,
      totalXp: 1500,
      favoriteCharacter: 'jawa_pengembara',
      favoriteWeapon: 'keris',
    });
    assert.equal(ok.ok, true);
    if (ok.ok) {
      assert.equal(ok.entry.displayName, 'Ken Arok');
      assert.equal(ok.entry.rating, 3000);
      assert.equal(ok.entry.rankLabel, 'Legenda');
    }

    store.flushSync();
    const reloaded = new ProgressionStore(filePath);
    const board = reloaded.getLeaderboard(10);
    assert.equal(board[0].profileId, 'player-abc-123');
    assert.equal(board[0].rating, 3000);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});
