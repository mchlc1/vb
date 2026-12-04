import React from 'react';
import { getCharactersForLocation, type CharacterId } from '../game/characters';
import {
  DIFFICULTY_LIST,
  type DifficultyId,
  type GameScreenState,
  type MatchStats,
} from '../game/combatEngine';
import { getLocationSpec, LOCATION_LIST, type LocationId } from '../game/locations';
import { getWeaponsForLocation, type WeaponId } from '../game/weapons';
import { CharacterIcon } from './CharacterIcon';
import { LocationIcon } from './LocationIcon';
import { WeaponIcon } from './WeaponIcon';

interface GameModalProps {
  screen: Exclude<GameScreenState, 'title' | 'playing'>;
  winner: 'player' | 'bot' | null;
  botHpRemaining: number;
  stats: MatchStats;
  selectedLocation: LocationId;
  onSelectLocation: (location: LocationId) => void;
  selectedDifficulty: DifficultyId;
  onSelectDifficulty: (difficulty: DifficultyId) => void;
  selectedCharacter: CharacterId;
  onSelectCharacter: (character: CharacterId) => void;
  selectedWeapon: WeaponId;
  onSelectWeapon: (weapon: WeaponId) => void;
  onResume: () => void;
  onRestart: () => void;
  onReturnTitle: () => void;
}

export const GameModal: React.FC<GameModalProps> = ({
  screen,
  winner,
  botHpRemaining,
  stats,
  selectedLocation,
  onSelectLocation,
  selectedDifficulty,
  onSelectDifficulty,
  selectedCharacter,
  onSelectCharacter,
  selectedWeapon,
  onSelectWeapon,
  onResume,
  onRestart,
  onReturnTitle,
}) => {
  const isPause = screen === 'paused';
  const isVictory = screen === 'gameover' && winner === 'player';
  const activeLoc = getLocationSpec(selectedLocation);
  const characters = getCharactersForLocation(selectedLocation);
  const weapons = getWeaponsForLocation(selectedLocation);

  const heading = isPause ? 'Duel Paused' : isVictory ? 'Victory' : 'Defeat';
  const accentClass = isPause
    ? 'text-cyan-300'
    : isVictory
    ? 'text-cyan-300'
    : 'text-rose-400';

  const subtitle = isPause
    ? `Berhenti sejenak di ${activeLoc.name}`
    : isVictory
    ? `${activeLoc.opponentName} berhasil ditumbangkan di ${activeLoc.name}`
    : `Tumbang di medan ${activeLoc.name}`;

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
              {isVictory || isPause ? Math.round(stats.damageDealt) : Math.round(botHpRemaining)}
            </div>
          </div>

          <div className="bg-[#060a14] border border-slate-800 rounded-md p-3">
            <div className="text-[11px] text-slate-400">Parries</div>
            <div className="font-mono-num text-xl font-bold text-cyan-300 mt-0.5">
              {stats.perfectParries}
            </div>
          </div>

          <div className="bg-[#060a14] border border-slate-800 rounded-md p-3">
            <div className="text-[11px] text-slate-400">Max Combo</div>
            <div className="font-mono-num text-xl font-bold text-amber-300 mt-0.5">
              {stats.maxCombo}x
            </div>
          </div>
        </div>

        {/* Location, Character & Weapon Switcher */}
        <div className="mb-4 text-left space-y-2.5">
          <div>
            <div className="text-[11px] font-mono-num text-amber-300/90 mb-1">
              Pindah Tempat
            </div>
            <div className="grid grid-cols-3 gap-1.5" role="group" aria-label="Pindah tempat">
              {LOCATION_LIST.map((loc) => {
                const active = loc.id === selectedLocation;
                return (
                  <button
                    key={loc.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => onSelectLocation(loc.id)}
                    className={`flex flex-col items-center gap-1 py-1.5 px-1 rounded border text-[10px] font-semibold transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#2a190a] border-amber-400 text-amber-100'
                        : 'bg-[#060a14] border-slate-800 text-slate-300 hover:border-amber-500/70'
                    }`}
                  >
                    <LocationIcon location={loc.id} className="w-3.5 h-3.5" />
                    <span className="truncate max-w-full">{loc.shortName}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <div className="text-[11px] font-mono-num text-amber-300/90 mb-1">
              Pilih Tokoh
            </div>
            <div className="grid grid-cols-4 gap-1.5" role="group" aria-label="Pilih karakter">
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
            <div className="grid grid-cols-4 gap-1.5" role="group" aria-label="Pilih senjata">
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

        <div className="flex flex-col gap-2.5">
          {isPause ? (
            <button
              type="button"
              onClick={onResume}
              className="w-full py-3 px-5 rounded-md bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-display font-bold text-sm tracking-wide cursor-pointer"
            >
              Resume Duel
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
            {isPause && (
              <button
                type="button"
                onClick={onRestart}
                className="py-2.5 px-4 rounded-md border border-slate-700 hover:border-slate-500 text-slate-200 text-xs font-semibold cursor-pointer"
              >
                Restart
              </button>
            )}
            <button
              type="button"
              onClick={onReturnTitle}
              className={`py-2.5 px-4 rounded-md border border-slate-700 hover:border-slate-500 text-slate-300 text-xs font-semibold cursor-pointer ${
                isPause ? '' : 'col-span-2'
              }`}
            >
              Back to Title
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
