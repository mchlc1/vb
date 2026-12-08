import React, { useEffect, useState } from 'react';
import {
  getCharacterSpec,
  MAJAPAHIT_CHARACTER_LIST,
  ROME_CHARACTER_LIST,
  SENGOKU_CHARACTER_LIST,
} from '../game/characters';
import { getLocationSpec } from '../game/locations';
import {
  computeLevelFromXp,
  getMasteryTierLabel,
  getRankTierForRating,
  mergeAndSortLeaderboard,
  type LeaderboardEntry,
  type PlayerProfile,
} from '../game/progression';
import { fetchLeaderboardWithProfile } from '../game/progressionClient';
import {
  getWeaponSpec,
  MAJAPAHIT_WEAPON_LIST,
  ROME_WEAPON_LIST,
  SENGOKU_WEAPON_LIST,
} from '../game/weapons';
import { CharacterIcon } from './CharacterIcon';
import { WeaponIcon } from './WeaponIcon';

interface ProgressionModalProps {
  profile: PlayerProfile;
  onChangeDisplayName: (name: string) => void;
  onClose: () => void;
}

type ProgressionTab = 'overview' | 'weapons' | 'leaderboard';

export const ProgressionModal: React.FC<ProgressionModalProps> = ({
  profile,
  onChangeDisplayName,
  onClose,
}) => {
  const [tab, setTab] = useState<ProgressionTab>('overview');
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>(() =>
    mergeAndSortLeaderboard([], profile)
  );
  const [loadingBoard, setLoadingBoard] = useState(false);

  useEffect(() => {
    let active = true;
    setLoadingBoard(true);
    void fetchLeaderboardWithProfile(profile).then((entries) => {
      if (active) {
        setLeaderboard(entries);
        setLoadingBoard(false);
      }
    });
    return () => {
      active = false;
    };
  }, [profile]);

  const lvlInfo = computeLevelFromXp(profile.totalXp);
  const rankSpec = getRankTierForRating(profile.rating);
  const totalMatches = profile.wins + profile.losses;
  const winRatePct = totalMatches > 0 ? Math.round((profile.wins / totalMatches) * 100) : 0;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="progression-modal-title"
      data-testid="progression-modal"
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/80 p-4"
    >
      <div className="w-full max-w-3xl max-h-[90vh] overflow-y-auto bg-[#0b1221] border border-amber-800/60 rounded-lg p-5 md:p-6 text-slate-100">
        {/* Header */}
        <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
          <div>
            <div className="flex items-center gap-2">
              <h2
                id="progression-modal-title"
                className="font-display text-xl md:text-2xl font-bold text-amber-100"
              >
                PROFIL &amp; KLASEMEN PETARUNG
              </h2>
              <span
                className="px-2 py-0.5 rounded text-[11px] font-mono-num font-bold border"
                style={{
                  color: rankSpec.accentHex,
                  borderColor: rankSpec.accentHex,
                  backgroundColor: '#121826',
                }}
              >
                {rankSpec.label} · {profile.rating} ELO
              </span>
            </div>
            <p className="text-xs text-slate-400 mt-1">
              Level {lvlInfo.level} · {profile.totalXp} Total XP · {profile.wins}M / {profile.losses}K ({winRatePct}%)
            </p>
          </div>

          <button
            type="button"
            data-testid="close-progression-btn"
            onClick={onClose}
            className="px-3 py-1.5 rounded-md border border-slate-700 hover:border-amber-400 text-xs font-semibold text-slate-200 cursor-pointer"
          >
            Tutup
          </button>
        </div>

        {/* Navigation Tabs */}
        <div
          role="tablist"
          aria-label="Bagian progresi"
          className="grid grid-cols-3 gap-1.5 mb-4 bg-[#060a14] p-1 rounded-md border border-slate-800"
        >
          {(
            [
              { id: 'overview', label: 'Profil & Tokoh' },
              { id: 'weapons', label: 'Mastery Senjata' },
              { id: 'leaderboard', label: 'Riwayat & Klasemen' },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              role="tab"
              data-prog-tab={item.id}
              aria-selected={tab === item.id}
              onClick={() => setTab(item.id)}
              className={`py-1.5 px-2 rounded text-xs font-semibold transition-colors cursor-pointer ${
                tab === item.id
                  ? 'bg-amber-500 text-stone-950'
                  : 'text-slate-300 hover:text-amber-100'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        {tab === 'overview' && (
          <div className="space-y-4">
            {/* Player Name + Level XP Bar */}
            <div className="bg-[#060a14] border border-slate-800 rounded-md p-4">
              <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
                <label className="flex items-center gap-2 text-xs text-slate-300">
                  <span className="font-mono-num uppercase text-amber-300">Nama Petarung:</span>
                  <input
                    type="text"
                    maxLength={20}
                    value={profile.displayName}
                    onChange={(e) => onChangeDisplayName(e.target.value)}
                    className="px-2.5 py-1 rounded bg-[#0f172a] border border-slate-700 focus:border-amber-400 outline-none text-xs font-semibold text-amber-50 w-44"
                  />
                </label>
                <div className="text-xs font-mono-num text-cyan-300">
                  Lv.{lvlInfo.level} ({lvlInfo.currentLevelXp} / {lvlInfo.nextLevelXp} XP)
                </div>
              </div>
              <div className="h-2.5 w-full bg-slate-900 rounded overflow-hidden border border-slate-800">
                <div
                  className="h-full bg-amber-400 transition-all"
                  style={{ width: `${lvlInfo.progressPct}%` }}
                />
              </div>

              <div className="grid grid-cols-4 gap-2 mt-3 text-center">
                <div className="bg-[#0b1221] rounded p-2 border border-slate-800/80">
                  <div className="text-[10px] text-slate-400">Menang</div>
                  <div className="font-mono-num text-base font-bold text-emerald-300">
                    {profile.wins}
                  </div>
                </div>
                <div className="bg-[#0b1221] rounded p-2 border border-slate-800/80">
                  <div className="text-[10px] text-slate-400">Parry Sukses</div>
                  <div className="font-mono-num text-base font-bold text-cyan-300">
                    {profile.totalParries}
                  </div>
                </div>
                <div className="bg-[#0b1221] rounded p-2 border border-slate-800/80">
                  <div className="text-[10px] text-slate-400">Kombo Terbaik</div>
                  <div className="font-mono-num text-base font-bold text-amber-300">
                    {profile.bestCombo}x
                  </div>
                </div>
                <div className="bg-[#0b1221] rounded p-2 border border-slate-800/80">
                  <div className="text-[10px] text-slate-400">Total Damage</div>
                  <div className="font-mono-num text-base font-bold text-rose-300">
                    {profile.totalDamage}
                  </div>
                </div>
              </div>
            </div>

            {/* Character Progression */}
            <div>
              <h3 className="text-xs font-mono-num uppercase tracking-wider text-amber-300 mb-2">
                Progresi Tokoh (Roma, Majapahit &amp; Sengoku)
              </h3>
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                {[...ROME_CHARACTER_LIST, ...MAJAPAHIT_CHARACTER_LIST, ...SENGOKU_CHARACTER_LIST].map((c) => {
                  const entry = profile.characters[c.id];
                  const cLvl = computeLevelFromXp(entry?.xp ?? 0);
                  return (
                    <div
                      key={c.id}
                      className="bg-[#060a14] border border-slate-800 rounded-md p-2.5 flex flex-col gap-1"
                    >
                      <div className="flex items-center justify-between gap-1">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <CharacterIcon character={c.id} className="w-4 h-4 shrink-0" />
                          <span className="text-xs font-bold text-slate-100 truncate">
                            {c.name}
                          </span>
                        </div>
                        <span className="text-[10px] font-mono-num text-amber-300 shrink-0">
                          Lv.{cLvl.level}
                        </span>
                      </div>
                      <div className="h-1 bg-slate-900 rounded overflow-hidden">
                        <div
                          className="h-full bg-cyan-400"
                          style={{ width: `${cLvl.progressPct}%` }}
                        />
                      </div>
                      <div className="text-[10px] font-mono-num text-slate-400 flex justify-between">
                        <span>{entry?.wins ?? 0}M / {entry?.matches ?? 0}L</span>
                        <span>{entry?.parries ?? 0} Parry</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {tab === 'weapons' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {[...ROME_WEAPON_LIST, ...MAJAPAHIT_WEAPON_LIST, ...SENGOKU_WEAPON_LIST].map((w) => {
              const entry = profile.weapons[w.id];
              const wLvl = computeLevelFromXp(entry?.xp ?? 0);
              const tierLabel = getMasteryTierLabel(wLvl.level);
              return (
                <div
                  key={w.id}
                  className="bg-[#060a14] border border-slate-800 rounded-md p-3 flex flex-col gap-1.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <WeaponIcon weapon={w.id} className="w-4 h-4 shrink-0" />
                      <span className="font-display text-xs font-bold text-amber-100 truncate">
                        {w.name}
                      </span>
                      <span className="text-[10px] text-slate-400">
                        ({w.era === 'rome' ? 'Roma' : w.era === 'majapahit' ? 'Majapahit' : 'Sengoku'})
                      </span>
                    </div>
                    <span className="text-[10px] font-mono-num text-amber-300 font-bold shrink-0">
                      {tierLabel} · Lv.{wLvl.level}
                    </span>
                  </div>
                  <div className="h-1.5 bg-slate-900 rounded overflow-hidden">
                    <div
                      className="h-full bg-amber-400"
                      style={{ width: `${wLvl.progressPct}%` }}
                    />
                  </div>
                  <div className="flex justify-between text-[10px] font-mono-num text-slate-400">
                    <span>Duel: {entry?.matches ?? 0} ({entry?.wins ?? 0} Menang)</span>
                    <span>DMG Total: {entry?.damageDealt ?? 0}</span>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {tab === 'leaderboard' && (
          <div className="space-y-4">
            {/* Ranked Leaderboard */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <h3 className="text-xs font-mono-num uppercase tracking-wider text-amber-300">
                  Klasemen Peringkat Arena
                </h3>
                {loadingBoard && (
                  <span className="text-[10px] font-mono-num text-slate-400">Memuat...</span>
                )}
              </div>
              <div className="bg-[#060a14] border border-slate-800 rounded-md overflow-hidden">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#0f172a] text-[10px] font-mono-num text-slate-400 uppercase">
                    <tr>
                      <th className="py-2 px-3">#</th>
                      <th className="py-2 px-3">Petarung</th>
                      <th className="py-2 px-3">Peringkat</th>
                      <th className="py-2 px-3">Lv</th>
                      <th className="py-2 px-3">W / L</th>
                      <th className="py-2 px-3 text-right">ELO</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/70">
                    {leaderboard.slice(0, 10).map((entry, idx) => {
                      const isMe = entry.profileId === profile.profileId;
                      return (
                        <tr
                          key={entry.profileId}
                          className={isMe ? 'bg-amber-950/40 text-amber-100' : 'text-slate-300'}
                        >
                          <td className="py-2 px-3 font-mono-num text-slate-400">{idx + 1}</td>
                          <td className="py-2 px-3 font-semibold">
                            {entry.displayName}
                            {isMe && (
                              <span className="ml-1.5 text-[10px] font-mono-num text-cyan-300">
                                (KAMU)
                              </span>
                            )}
                          </td>
                          <td className="py-2 px-3 text-[11px]">{entry.rankLabel}</td>
                          <td className="py-2 px-3 font-mono-num">{entry.level}</td>
                          <td className="py-2 px-3 font-mono-num">
                            {entry.wins}/{entry.losses}
                          </td>
                          <td className="py-2 px-3 font-mono-num font-bold text-amber-300 text-right">
                            {entry.rating}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Match History */}
            <div>
              <h3 className="text-xs font-mono-num uppercase tracking-wider text-amber-300 mb-2">
                Riwayat Pertarungan Terakhir ({profile.history.length})
              </h3>
              {profile.history.length === 0 ? (
                <div className="bg-[#060a14] border border-slate-800 rounded-md p-4 text-center text-xs text-slate-400">
                  Belum ada catatan duel. Selesaikan pertarungan Solo atau PvP untuk mendapatkan XP dan peringkat!
                </div>
              ) : (
                <div className="space-y-1.5 max-h-52 overflow-y-auto pr-1">
                  {profile.history.map((h) => {
                    const charName = getCharacterSpec(h.character).name;
                    const weaponName = getWeaponSpec(h.weapon).name;
                    const locName = getLocationSpec(h.location).shortName;
                    return (
                      <div
                        key={h.id}
                        className="bg-[#060a14] border border-slate-800 rounded px-3 py-2 flex items-center justify-between gap-2 text-xs"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span
                              className={`font-bold font-mono-num ${
                                h.won ? 'text-emerald-400' : 'text-rose-400'
                              }`}
                            >
                              {h.won ? 'MENANG' : 'KALAH'}
                            </span>
                            <span className="text-slate-200 truncate">
                              vs {h.opponentName} · {locName}
                            </span>
                          </div>
                          <div className="text-[10px] font-mono-num text-slate-400">
                            {charName} ({weaponName}) · {h.damageDealt} DMG · {h.parries} Parry · {h.durationSec}s
                          </div>
                        </div>
                        <div className="text-right font-mono-num shrink-0">
                          <div className="text-amber-300 font-bold">+{h.xpEarned} XP</div>
                          <div
                            className={`text-[10px] ${
                              h.ratingDelta >= 0 ? 'text-emerald-300' : 'text-rose-300'
                            }`}
                          >
                            {h.ratingDelta >= 0 ? `+${h.ratingDelta}` : h.ratingDelta} ELO
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
