import React from 'react';
import { type CameraPerspective } from '../game/arenaScene';
import { getCharactersForLocation, getCharacterSpec, type CharacterId } from '../game/characters';
import {
  DIFFICULTY_LIST,
  type DifficultyId,
  type DuelMode,
  type GameScreenState,
  type MatchStats,
} from '../game/combatEngine';
import {
  getLocationSpec,
  isSengokuLocation,
  LOCATION_LIST,
  type LocationId,
} from '../game/locations';
import { type PlayerSlotNumber, type RoomSnapshot } from '../game/multiplayerProtocol';
import { getWeaponsForLocation, type WeaponId } from '../game/weapons';
import { GRAPHICS_QUALITY_LIST, type GraphicsQualityId } from '../game/renderConfig';
import { type MatchRewardSummary } from '../game/progression';
import { CharacterIcon } from './CharacterIcon';
import { LocationIcon } from './LocationIcon';
import { WeaponIcon } from './WeaponIcon';

interface GameModalProps {
  duelMode: DuelMode;
  screen: Exclude<GameScreenState, 'title' | 'playing'>;
  winner: 'player' | 'bot' | null;
  botHpRemaining: number;
  playerHpRemaining?: number;
  botCharacter?: CharacterId;
  stats: MatchStats;
  lastMatchReward?: MatchRewardSummary | null;
  onOpenProgression?: () => void;
  selectedLocation: LocationId;
  onSelectLocation: (location: LocationId) => void;
  selectedDifficulty: DifficultyId;
  onSelectDifficulty: (difficulty: DifficultyId) => void;
  selectedCharacter: CharacterId;
  onSelectCharacter: (character: CharacterId) => void;
  selectedWeapon: WeaponId;
  onSelectWeapon: (weapon: WeaponId) => void;
  perspective?: CameraPerspective;
  onTogglePerspective?: () => void;
  graphicsQuality?: GraphicsQualityId;
  onSelectGraphicsQuality?: (quality: GraphicsQualityId) => void;
  onResume: () => void;
  onRestart: () => void;
  onReturnTitle: () => void;
  mpSlot?: PlayerSlotNumber | null;
  mpRoom?: RoomSnapshot | null;
  onMpRematch?: () => void;
  onMpBackToLobby?: () => void;
}

export const GameModal: React.FC<GameModalProps> = ({
  duelMode,
  screen,
  winner,
  botHpRemaining,
  playerHpRemaining = 0,
  botCharacter,
  stats,
  lastMatchReward = null,
  onOpenProgression,
  selectedLocation,
  onSelectLocation,
  selectedDifficulty,
  onSelectDifficulty,
  selectedCharacter,
  onSelectCharacter,
  selectedWeapon,
  onSelectWeapon,
  perspective = 'fpp',
  onTogglePerspective,
  graphicsQuality = 'high',
  onSelectGraphicsQuality,
  onResume,
  onRestart,
  onReturnTitle,
  mpSlot = null,
  mpRoom = null,
  onMpRematch,
  onMpBackToLobby,
}) => {
  const isPvp = duelMode === 'multiplayer';
  const isPause = screen === 'paused';
  const isP2 = isPvp && mpSlot === 2;
  const isVictory =
    screen === 'gameover' && (isP2 ? winner === 'bot' : winner === 'player');

  const activeLoc = getLocationSpec(mpRoom ? mpRoom.location : selectedLocation);
  const characters = getCharactersForLocation(selectedLocation);
  const weapons = getWeaponsForLocation(selectedLocation);

  const opponentName = isPvp
    ? (isP2 ? mpRoom?.players[1]?.name : mpRoom?.players[2]?.name) ?? 'Lawan'
    : isSengokuLocation(activeLoc.id) && botCharacter
    ? getCharacterSpec(botCharacter).name
    : activeLoc.opponentName;

  const heading = isPause
    ? isPvp
      ? 'Duel Online Berjalan'
      : 'Duel Paused'
    : isVictory
    ? 'Victory'
    : 'Defeat';
  const accentClass = isPause
    ? 'text-cyan-300'
    : isVictory
    ? 'text-cyan-300'
    : 'text-rose-400';

  const subtitle = isPause
    ? isPvp
      ? `Pertarungan di ${activeLoc.name} tetap berjalan secara real-time`
      : `Berhenti sejenak di ${activeLoc.name}`
    : isVictory
    ? `${opponentName} berhasil ditumbangkan di ${activeLoc.name}`
    : `Tumbang oleh ${opponentName} di ${activeLoc.name}`;

  const myDamageDealt = isP2 ? stats.damageTaken : stats.damageDealt;
  const myParries = isP2 ? stats.p2PerfectParries : stats.perfectParries;
  const myMaxCombo = isP2 ? stats.p2MaxCombo : stats.maxCombo;
  const opponentHpLeft = isP2 ? playerHpRemaining : botHpRemaining;

  const myRematchVoted = Boolean(
    isPvp && mpRoom && mpSlot && mpRoom.players[mpSlot]?.rematchRequested
  );
  const rematchCount = isPvp && mpRoom
    ? (mpRoom.players[1]?.rematchRequested ? 1 : 0) +
      (mpRoom.players[2]?.rematchRequested ? 1 : 0)
    : 0;
  const opponentConnected = Boolean(
    isPvp && mpRoom && mpSlot && mpRoom.players[mpSlot === 1 ? 2 : 1]?.connected
  );

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="game-modal-heading"
      className="fixed inset-0 z-30 flex items-center justify-center bg-black/75 p-4"
    >
      <div className="w-full max-w-md bg-[#0b1221] border border-slate-700 rounded-lg p-5 md:p-6 text-center max-h-[92vh] overflow-y-auto">
        <h2
          id="game-modal-heading"
          className={`font-display text-3xl font-bold tracking-wide ${accentClass}`}
        >
          {heading}
        </h2>
        <p className="text-xs text-slate-400 mt-1 mb-4">{subtitle}</p>

        {/* 3 Tabular Stat Tiles */}
        <div className="grid grid-cols-3 gap-2.5 mb-4 text-left">
          <div className="bg-[#060a14] border border-slate-800 rounded-md p-3">
            <div className="text-[11px] text-slate-400">
              {isVictory || isPause ? 'Damage Dealt' : 'Enemy HP Left'}
            </div>
            <div className="font-mono-num text-xl font-bold text-slate-50 mt-0.5">
              {isVictory || isPause ? Math.round(myDamageDealt) : Math.round(opponentHpLeft)}
            </div>
          </div>

          <div className="bg-[#060a14] border border-slate-800 rounded-md p-3">
            <div className="text-[11px] text-slate-400">Parries</div>
            <div className="font-mono-num text-xl font-bold text-cyan-300 mt-0.5">
              {myParries}
            </div>
          </div>

          <div className="bg-[#060a14] border border-slate-800 rounded-md p-3">
            <div className="text-[11px] text-slate-400">Max Combo</div>
            <div className="font-mono-num text-xl font-bold text-amber-300 mt-0.5">
              {myMaxCombo}x
            </div>
          </div>
        </div>

        {/* Post-Match Progression Reward Strip */}
        {!isPause && lastMatchReward && (
          <div
            data-testid="match-reward-banner"
            className="mb-4 px-3 py-2 rounded-md bg-[#0a1628] border border-amber-500/45 flex items-center justify-between gap-2 text-xs font-mono-num"
          >
            <div className="flex items-center gap-2">
              <span className="text-amber-300 font-bold">+{lastMatchReward.xpEarned} XP</span>
              <span
                className={
                  lastMatchReward.ratingDelta >= 0 ? 'text-emerald-300 font-bold' : 'text-rose-300 font-bold'
                }
              >
                {lastMatchReward.ratingDelta >= 0
                  ? `+${lastMatchReward.ratingDelta}`
                  : lastMatchReward.ratingDelta}{' '}
                ELO ({lastMatchReward.newRating})
              </span>
              {lastMatchReward.leveledUp && (
                <span className="px-1.5 py-0.5 rounded bg-amber-500 text-stone-950 font-bold text-[10px]">
                  NAIK LV.{lastMatchReward.levelAfter}!
                </span>
              )}
            </div>
            {onOpenProgression && (
              <button
                type="button"
                data-testid="gameover-progression-btn"
                onClick={onOpenProgression}
                className="text-cyan-300 hover:text-cyan-200 underline cursor-pointer shrink-0"
              >
                Klasemen
              </button>
            )}
          </div>
        )}

        {/* Solo-Only Location, Character, Weapon & Difficulty Switcher */}
        {!isPvp && (
          <div className="mb-4 text-left space-y-2.5">
            <div>
              <div className="text-[11px] font-mono-num text-amber-300/90 mb-1">
                Pindah Tempat
              </div>
              <div className="grid grid-cols-2 gap-1.5" role="group" aria-label="Pindah tempat">
                {LOCATION_LIST.map((loc) => {
                  const active = loc.id === selectedLocation;
                  return (
                    <button
                      key={loc.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => onSelectLocation(loc.id)}
                      className={`flex items-center justify-center gap-1.5 py-1.5 px-2 rounded border text-[10px] font-semibold transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#2a190a] border-amber-400 text-amber-100'
                          : 'bg-[#060a14] border-slate-800 text-slate-300 hover:border-amber-500/70'
                      }`}
                    >
                      <LocationIcon location={loc.id} className="w-3.5 h-3.5 shrink-0" />
                      <span className="truncate">{loc.shortName}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <div className="text-[11px] font-mono-num text-amber-300/90 mb-1">
                Pilih Tokoh
              </div>
              <div
                className={`grid gap-1.5 ${characters.length <= 2 ? 'grid-cols-2' : 'grid-cols-4'}`}
                role="group"
                aria-label="Pilih karakter"
              >
                {characters.map((c) => {
                  const active = c.id === selectedCharacter;
                  return (
                    <button
                      key={c.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => onSelectCharacter(c.id)}
                      className={`flex flex-col items-center gap-1 py-1.5 px-1 rounded border text-[10px] font-semibold transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#2a190a] border-amber-400 text-amber-100'
                          : 'bg-[#060a14] border-slate-800 text-slate-300 hover:border-amber-500/70'
                      }`}
                    >
                      <CharacterIcon character={c.id} className="w-4 h-4" />
                      <span className="truncate max-w-full">{c.name}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <div className="text-[11px] font-mono-num text-amber-300/90 mb-1">
                Pilih Senjata
              </div>
              <div
                className={`grid gap-1.5 ${weapons.length <= 2 ? 'grid-cols-2' : 'grid-cols-4'}`}
                role="group"
                aria-label="Pilih senjata"
              >
                {weapons.map((w) => {
                  const active = w.id === selectedWeapon;
                  return (
                    <button
                      key={w.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => onSelectWeapon(w.id)}
                      className={`flex flex-col items-center gap-1 py-1.5 px-1 rounded border text-[10px] font-semibold transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#2a190a] border-amber-400 text-amber-100'
                          : 'bg-[#060a14] border-slate-800 text-slate-300 hover:border-amber-500/70'
                      }`}
                    >
                      <WeaponIcon weapon={w.id} className="w-4 h-4" />
                      <span className="truncate max-w-full">{w.name}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <div className="text-[11px] font-mono-num text-amber-300/90 mb-1">
                Tingkat Kesulitan
              </div>
              <div className="grid grid-cols-3 gap-1.5" role="group" aria-label="Tingkat kesulitan">
                {DIFFICULTY_LIST.map((d) => {
                  const active = d.id === selectedDifficulty;
                  return (
                    <button
                      key={d.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => onSelectDifficulty(d.id)}
                      className={`py-1.5 px-2 rounded border text-[10px] font-semibold transition-colors cursor-pointer ${
                        active
                          ? d.id === 'brutal'
                            ? 'bg-rose-950 border-rose-400 text-rose-100'
                            : 'bg-[#2a190a] border-amber-400 text-amber-100'
                          : 'bg-[#060a14] border-slate-800 text-slate-300 hover:border-amber-500/70'
                      }`}
                    >
                      {d.label} ({d.botMaxHp} HP)
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {(onSelectGraphicsQuality || onTogglePerspective) && (
          <div className="mb-4 text-left space-y-2">
            {onTogglePerspective && (
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-mono-num text-amber-300/90">
                  Sudut Pandang Kamera [V]
                </span>
                <button
                  type="button"
                  data-testid="modal-perspective-btn"
                  onClick={onTogglePerspective}
                  className={`px-3 py-1 rounded border text-[11px] font-mono-num font-bold cursor-pointer ${
                    perspective === 'fpp'
                      ? 'bg-cyan-500 text-slate-950 border-cyan-300'
                      : 'bg-[#2a190a] text-amber-100 border-amber-400'
                  }`}
                >
                  {perspective === 'fpp' ? 'First-Person (FPP)' : 'Third-Person (3PP)'}
                </button>
              </div>
            )}
            {onSelectGraphicsQuality && (
              <div>
                <div className="text-[11px] font-mono-num text-amber-300/90 mb-1">
                  Kualitas Grafis 3D
                </div>
                <div className="grid grid-cols-3 gap-1.5" role="group" aria-label="Kualitas grafis">
                  {GRAPHICS_QUALITY_LIST.map((q) => {
                    const active = q.id === graphicsQuality;
                    return (
                      <button
                        key={q.id}
                        type="button"
                        aria-pressed={active}
                        onClick={() => onSelectGraphicsQuality(q.id)}
                        className={`py-1.5 px-2 rounded border text-[10px] font-semibold transition-colors cursor-pointer ${
                          active
                            ? 'bg-[#2a190a] border-amber-400 text-amber-100'
                            : 'bg-[#060a14] border-slate-800 text-slate-300 hover:border-amber-500/70'
                        }`}
                      >
                        {q.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}

        {isPvp && mpRoom?.disconnectNotice && (
          <div className="mb-3 px-3 py-2 rounded bg-amber-950/70 border border-amber-500/50 text-xs text-amber-200">
            {mpRoom.disconnectNotice}
          </div>
        )}

        <div className="flex flex-col gap-2.5">
          {isPause ? (
            <button
              type="button"
              onClick={onResume}
              className="w-full py-3 px-5 rounded-md bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-display font-bold text-sm tracking-wide cursor-pointer"
            >
              {isPvp ? 'Kembali ke Duel' : 'Resume Duel'}
            </button>
          ) : isPvp ? (
            <button
              type="button"
              data-testid="mp-rematch-btn"
              disabled={!opponentConnected || myRematchVoted}
              onClick={onMpRematch}
              className="w-full py-3 px-5 rounded-md bg-cyan-500 hover:bg-cyan-400 disabled:opacity-60 text-slate-950 font-display font-bold text-sm tracking-wide cursor-pointer disabled:cursor-not-allowed"
            >
              {!opponentConnected
                ? 'Lawan Telah Keluar'
                : myRematchVoted
                ? `Menunggu Lawan Tanding Ulang (${rematchCount}/2)`
                : `Tanding Ulang (${rematchCount}/2)`}
            </button>
          ) : (
            <button
              type="button"
              data-start="true"
              onClick={onRestart}
              className="w-full py-3 px-5 rounded-md bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-display font-bold text-sm tracking-wide cursor-pointer"
            >
              Play Again
            </button>
          )}

          <div className="grid grid-cols-2 gap-2.5">
            {isPause && !isPvp && (
              <button
                type="button"
                onClick={onRestart}
                className="py-2.5 px-4 rounded-md border border-slate-700 hover:border-slate-500 text-slate-200 text-xs font-semibold cursor-pointer"
              >
                Restart
              </button>
            )}
            {isPvp && onMpBackToLobby ? (
              <button
                type="button"
                onClick={onMpBackToLobby}
                className="col-span-2 py-2.5 px-4 rounded-md border border-slate-700 hover:border-slate-500 text-slate-300 text-xs font-semibold cursor-pointer"
              >
                Keluar dari Room
              </button>
            ) : (
              <button
                type="button"
                onClick={onReturnTitle}
                className={`py-2.5 px-4 rounded-md border border-slate-700 hover:border-slate-500 text-slate-300 text-xs font-semibold cursor-pointer ${
                  isPause ? '' : 'col-span-2'
                }`}
              >
                Back to Title
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
