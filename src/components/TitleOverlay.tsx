import React from 'react';
import { getCharactersForLocation, getCharacterSpec, type CharacterId } from '../game/characters';
import {
  DIFFICULTY_LIST,
  getDifficultySpec,
  type DifficultyId,
  type DuelMode,
} from '../game/combatEngine';
import { type CameraPerspective } from '../game/arenaScene';
import { getLocationSpec, LOCATION_LIST, type LocationId } from '../game/locations';
import { type TransportMode, type WsConnectionStatus } from '../game/multiplayerClient';
import {
  type PlayerSlotNumber,
  type PublicRoomSummary,
  type RoomSnapshot,
} from '../game/multiplayerProtocol';
import { getWeaponsForLocation, getWeaponSpec, type WeaponId } from '../game/weapons';
import { GRAPHICS_QUALITY_LIST, type GraphicsQualityId } from '../game/renderConfig';
import {
  computeLevelFromXp,
  getRankTierForRating,
  type PlayerProfile,
} from '../game/progression';
import { CharacterIcon } from './CharacterIcon';
import { LocationIcon } from './LocationIcon';
import { MultiplayerLobbyPanel } from './MultiplayerLobbyPanel';
import { WeaponIcon } from './WeaponIcon';

interface TitleOverlayProps {
  duelMode: DuelMode;
  onSelectDuelMode: (mode: DuelMode) => void;
  selectedLocation: LocationId;
  onSelectLocation: (location: LocationId) => void;
  selectedDifficulty: DifficultyId;
  onSelectDifficulty: (difficulty: DifficultyId) => void;
  selectedCharacter: CharacterId;
  onSelectCharacter: (character: CharacterId) => void;
  selectedWeapon: WeaponId;
  onSelectWeapon: (weapon: WeaponId) => void;
  perspective: CameraPerspective;
  onTogglePerspective: () => void;
  visionEnabled: boolean;
  onToggleVision: () => void;
  graphicsQuality: GraphicsQualityId;
  onSelectGraphicsQuality: (quality: GraphicsQualityId) => void;
  playerProfile: PlayerProfile;
  onOpenProgression: () => void;
  onStart: () => void;
  onOpenAudit: () => void;
  onOpenGuideBook: () => void;
  wsStatus: WsConnectionStatus;
  mpTransportMode: TransportMode;
  mpBusy: boolean;
  mpPlayerName: string;
  onChangeMpPlayerName: (name: string) => void;
  mpRoom: RoomSnapshot | null;
  mpSlot: PlayerSlotNumber | null;
  mpPublicRooms: PublicRoomSummary[];
  mpError: string | null;
  onMpCreateRoom: () => void;
  onMpQuickMatch: () => void;
  onMpJoinRoom: (code: string) => void;
  onMpLeaveRoom: () => void;
  onMpToggleReady: () => void;
  onMpRefreshRooms: () => void;
}

export const TitleOverlay: React.FC<TitleOverlayProps> = ({
  duelMode,
  onSelectDuelMode,
  selectedLocation,
  onSelectLocation,
  selectedDifficulty,
  onSelectDifficulty,
  selectedCharacter,
  onSelectCharacter,
  selectedWeapon,
  onSelectWeapon,
  perspective,
  onTogglePerspective,
  visionEnabled,
  onToggleVision,
  graphicsQuality,
  onSelectGraphicsQuality,
  playerProfile,
  onOpenProgression,
  onStart,
  onOpenAudit,
  onOpenGuideBook,
  wsStatus,
  mpTransportMode,
  mpBusy,
  mpPlayerName,
  onChangeMpPlayerName,
  mpRoom,
  mpSlot,
  mpPublicRooms,
  mpError,
  onMpCreateRoom,
  onMpQuickMatch,
  onMpJoinRoom,
  onMpLeaveRoom,
  onMpToggleReady,
  onMpRefreshRooms,
}) => {
  const effectiveLocation = mpRoom ? mpRoom.location : selectedLocation;
  const activeLoc = getLocationSpec(effectiveLocation);
  const activeDiff = getDifficultySpec(selectedDifficulty);
  const characters = getCharactersForLocation(effectiveLocation);
  const weapons = getWeaponsForLocation(effectiveLocation);
  const activeChar = getCharacterSpec(selectedCharacter);
  const activeWeapon = getWeaponSpec(selectedWeapon);
  const effectiveDamage = Math.round(activeWeapon.damage * activeChar.damageMult);
  const effectiveRange = (activeWeapon.strikeRange + activeChar.rangeBonus).toFixed(2);
  const speedPct = Math.round(activeChar.moveSpeedMult * 100);
  const isMajapahit = activeLoc.era === 'majapahit';
  const isSengoku = activeLoc.era === 'sengoku';
  const lvlInfo = computeLevelFromXp(playerProfile.totalXp);
  const rankSpec = getRankTierForRating(playerProfile.rating);

  return (
    <div className="fixed inset-0 z-20 pointer-events-none flex flex-col justify-between p-4 md:p-7 bg-gradient-to-r from-[#140d07]/92 via-[#140d07]/54 to-transparent">
      {/* Asymmetric Left-Third Composition over Active 3D World */}
      <div className="my-auto max-w-md pointer-events-auto overflow-y-auto max-h-[88vh] pr-1">
        <div className="mb-2.5 flex items-center justify-between gap-2 max-w-[396px]">
          <div className="flex items-center gap-2.5 min-w-0">
            <svg viewBox="0 0 48 48" className="w-9 h-9 shrink-0" aria-hidden="true">
              <polygon
                points="24,2 44,14 44,34 24,46 4,34 4,14"
                fill="#24160b"
                stroke="#f59e0b"
                strokeWidth="2.2"
              />
              <path d="M24 9 L28 28 L24 37 L20 28 Z" fill="#fbbf24" />
              <path d="M15 27 L33 27" stroke="#e11d48" strokeWidth="2.6" strokeLinecap="round" />
            </svg>
            <div>
              <h1 className="font-display text-2xl font-bold tracking-tight text-amber-50 leading-none whitespace-nowrap">
                AETHER BLADE
              </h1>
              <p className="text-[10px] font-mono-num tracking-wider text-amber-400 mt-1 whitespace-nowrap">
                {activeLoc.eraLabel}
              </p>
            </div>
          </div>

          <button
            type="button"
            data-testid="open-progression-btn"
            onClick={onOpenProgression}
            className="px-2 py-1.5 rounded-md bg-[#1a1109]/95 border border-amber-500/45 hover:border-amber-300 text-right cursor-pointer shrink-0 transition-colors whitespace-nowrap"
            title="Buka Profil, Mastery Senjata & Klasemen"
          >
            <div className="text-[10px] font-mono-num font-bold text-amber-300 leading-none">
              Lv.{lvlInfo.level} · {rankSpec.label}
            </div>
            <div className="text-[10px] font-mono-num text-cyan-300 mt-0.5 leading-none">
              {playerProfile.rating} ELO
            </div>
          </button>
        </div>

        {/* Mode Switcher: Solo vs Online 1v1 PvP vs Movement Reference */}
        <div
          className="mb-2.5 max-w-[396px] grid grid-cols-3 gap-1.5"
          role="group"
          aria-label="Mode permainan"
        >
          <button
            type="button"
            data-mode="solo"
            aria-pressed={duelMode === 'solo'}
            onClick={() => onSelectDuelMode('solo')}
            className={`py-1.5 px-2 rounded-md border font-display text-[11px] font-bold tracking-wide transition-colors cursor-pointer truncate ${
              duelMode === 'solo'
                ? 'bg-amber-500 border-amber-300 text-stone-950'
                : 'bg-[#170f08]/90 border-amber-900/65 text-amber-200/85 hover:border-amber-500/75'
            }`}
          >
            Solo vs Bot
          </button>
          <button
            type="button"
            data-mode="multiplayer"
            aria-pressed={duelMode === 'multiplayer'}
            onClick={() => onSelectDuelMode('multiplayer')}
            className={`py-1.5 px-2 rounded-md border font-display text-[11px] font-bold tracking-wide transition-colors cursor-pointer truncate ${
              duelMode === 'multiplayer'
                ? 'bg-cyan-500 border-cyan-300 text-slate-950'
                : 'bg-[#170f08]/90 border-amber-900/65 text-amber-200/85 hover:border-cyan-400/75'
            }`}
          >
            Online PvP
          </button>
          <button
            type="button"
            data-mode="reference"
            aria-pressed={duelMode === 'reference'}
            onClick={() => onSelectDuelMode('reference')}
            className={`py-1.5 px-2 rounded-md border font-display text-[11px] font-bold tracking-wide transition-colors cursor-pointer truncate ${
              duelMode === 'reference'
                ? 'bg-emerald-400 border-emerald-200 text-slate-950'
                : 'bg-[#170f08]/90 border-amber-900/65 text-amber-200/85 hover:border-emerald-400/75'
            }`}
          >
            Latihan Gerakan
          </button>
        </div>

        {duelMode === 'multiplayer' && (
          <div className="mb-2.5">
            <MultiplayerLobbyPanel
              wsStatus={wsStatus}
              transportMode={mpTransportMode}
              mpBusy={mpBusy}
              playerName={mpPlayerName}
              onChangeName={onChangeMpPlayerName}
              room={mpRoom}
              mySlot={mpSlot}
              publicRooms={mpPublicRooms}
              mpError={mpError}
              selectedLocation={selectedLocation}
              selectedCharacter={selectedCharacter}
              selectedWeapon={selectedWeapon}
              onSelectLocation={onSelectLocation}
              onSelectCharacter={onSelectCharacter}
              onSelectWeapon={onSelectWeapon}
              onCreateRoom={onMpCreateRoom}
              onQuickMatch={onMpQuickMatch}
              onJoinRoom={onMpJoinRoom}
              onLeaveRoom={onMpLeaveRoom}
              onToggleReady={onMpToggleReady}
              onRefreshRooms={onMpRefreshRooms}
            />
          </div>
        )}

        {/* Shared Location / Character / Weapon Pickers (Solo, Reference, or pre-room PvP loadout) */}
        {(duelMode === 'solo' || duelMode === 'reference' || !mpRoom) && (
          <>
            {/* Step 0: Pindah Tempat */}
            <div className="mb-2.5 max-w-[396px]">
              <div className="flex items-baseline justify-between mb-1">
                <span className="text-[11px] font-mono-num uppercase tracking-wider text-amber-300 font-semibold">
                  Pindah Tempat [L]
                </span>
                <span className="text-[10px] font-mono-num text-amber-200/80 truncate ml-2">
                  {activeLoc.shortName}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-1.5" role="group" aria-label="Pindah tempat">
                {LOCATION_LIST.map((loc) => {
                  const isSelected = loc.id === selectedLocation;
                  return (
                    <button
                      key={loc.id}
                      type="button"
                      data-location={loc.id}
                      aria-pressed={isSelected}
                      onClick={() => onSelectLocation(loc.id)}
                      className={`flex flex-col items-start px-2 py-1.5 rounded-md border transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-amber-400 ${
                        isSelected
                          ? 'bg-[#2a190a]/95 border-amber-400 text-amber-50'
                          : 'bg-[#170f08]/90 border-amber-900/65 text-amber-200/85 hover:border-amber-500/75 hover:text-amber-50'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1 min-w-0 w-full">
                        <div className="flex items-center gap-1 min-w-0">
                          <LocationIcon location={loc.id} className="w-3.5 h-3.5 shrink-0" />
                          <span className="font-display text-[11px] font-bold truncate">
                            {loc.shortName}
                          </span>
                        </div>
                        <span className="text-[9px] font-mono-num text-amber-400/80 shrink-0">
                          [{loc.hotkey}]
                        </span>
                      </div>
                      <span className="text-[9px] text-amber-200/70 truncate w-full mt-0.5">
                        {loc.era === 'rome'
                          ? 'Roma 80 M'
                          : loc.era === 'majapahit'
                          ? 'Majapahit'
                          : 'Sengoku'}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Step 1: Character Selection */}
            <div className="mb-2.5 max-w-[396px]">
              <div className="flex items-baseline justify-between mb-1">
                <span className="text-[11px] font-mono-num uppercase tracking-wider text-amber-300 font-semibold">
                  {isSengoku
                    ? 'Pilih Samurai'
                    : isMajapahit
                    ? 'Pilih Tokoh Jawa'
                    : 'Pilih Gladiator (Keahlian)'}
                </span>
                <span className="text-[11px] font-mono-num text-amber-200/85">
                  {activeChar.titleLabel}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-1.5" role="group" aria-label="Pilih karakter">
                {characters.map((c) => {
                  const isSelected = c.id === selectedCharacter;
                  return (
                    <button
                      key={c.id}
                      type="button"
                      data-character={c.id}
                      aria-pressed={isSelected}
                      onClick={() => onSelectCharacter(c.id)}
                      className={`text-left px-2.5 py-1.5 rounded-md border transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-amber-400 ${
                        isSelected
                          ? 'bg-[#2a190a]/95 border-amber-400 text-amber-50'
                          : 'bg-[#170f08]/90 border-amber-900/65 text-amber-200/85 hover:border-amber-500/75 hover:text-amber-50'
                      }`}
                    >
                      <div className="flex items-center gap-1.5 min-w-0">
                        <CharacterIcon character={c.id} className="w-4 h-4 shrink-0" />
                        <span className="font-display text-xs font-bold tracking-wide truncate">
                          {c.name}
                        </span>
                      </div>
                      <div className="text-[10px] text-amber-200/75 mt-0.5 truncate">
                        {c.perkSummary}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Step 2: Historical Armory */}
            <div className="mb-2.5 max-w-[396px]">
              <div className="flex items-baseline justify-between mb-1">
                <span className="text-[11px] font-mono-num uppercase tracking-wider text-amber-300 font-semibold">
                  Pilih Senjata [1–{weapons.length}]
                </span>
                <span className="text-[11px] font-mono-num text-amber-200/80">
                  {activeWeapon.roleLabel}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-1.5" role="group" aria-label="Pilih senjata">
                {weapons.map((w) => {
                  const isSelected = w.id === selectedWeapon;
                  return (
                    <button
                      key={w.id}
                      type="button"
                      data-weapon={w.id}
                      aria-pressed={isSelected}
                      onClick={() => onSelectWeapon(w.id)}
                      className={`text-left px-2.5 py-1.5 rounded-md border transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-amber-400 ${
                        isSelected
                          ? 'bg-[#2a190a]/95 border-amber-400 text-amber-50'
                          : 'bg-[#170f08]/90 border-amber-900/65 text-amber-200/85 hover:border-amber-500/75 hover:text-amber-50'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1.5">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <WeaponIcon weapon={w.id} className="w-4 h-4 shrink-0" />
                          <span className="font-display text-xs font-bold tracking-wide truncate">
                            {w.name}
                          </span>
                        </div>
                        <span className="text-[10px] font-mono-num text-amber-400/90 shrink-0">
                          [{w.hotkey}]
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>

              <div
                data-testid="selected-build-stats"
                className="mt-1.5 px-2.5 py-1.5 rounded bg-[#140d07]/90 border border-amber-900/50 text-[11px] font-mono-num text-amber-200 flex items-center justify-between"
              >
                <span>HP {activeChar.maxHp}</span>
                <span>DMG {effectiveDamage}</span>
                <span>Jarak {effectiveRange}m</span>
                <span>Gerak {speedPct}%</span>
              </div>
            </div>
          </>
        )}

        {duelMode === 'solo' && (
          <>
            {/* Step 3: Tingkat Kesulitan (Solo only) */}
            <div className="mb-2.5 max-w-[396px]">
              <div className="flex items-baseline justify-between mb-1">
                <span className="text-[11px] font-mono-num uppercase tracking-wider text-amber-300 font-semibold">
                  Tingkat Kesulitan
                </span>
                <span className="text-[10px] font-mono-num text-amber-200/80 truncate ml-2">
                  HP Lawan {activeDiff.botMaxHp} · DMG {activeDiff.botDamage}
                </span>
              </div>
              <div className="grid grid-cols-3 gap-1.5" role="group" aria-label="Pilih tingkat kesulitan">
                {DIFFICULTY_LIST.map((d) => {
                  const isSelected = d.id === selectedDifficulty;
                  return (
                    <button
                      key={d.id}
                      type="button"
                      data-difficulty={d.id}
                      aria-pressed={isSelected}
                      onClick={() => onSelectDifficulty(d.id)}
                      className={`px-2 py-1.5 rounded-md border text-center transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-amber-400 ${
                        isSelected
                          ? d.id === 'brutal'
                            ? 'bg-rose-950/95 border-rose-400 text-rose-100'
                            : 'bg-[#2a190a]/95 border-amber-400 text-amber-50'
                          : 'bg-[#170f08]/90 border-amber-900/65 text-amber-200/85 hover:border-amber-500/75 hover:text-amber-50'
                      }`}
                    >
                      <div className="font-display text-xs font-bold">{d.label}</div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* <= 3 Menu Actions Total */}
            <div className="flex flex-col gap-2 max-w-[396px]">
              <button
                type="button"
                data-start="true"
                onClick={onStart}
                className="w-full py-2.5 px-3 rounded-md bg-amber-500 hover:bg-amber-400 active:bg-amber-600 text-stone-950 font-display font-bold text-xs md:text-sm tracking-wide transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-300 whitespace-nowrap truncate"
              >
                Mulai Duel · {activeChar.name} ({activeWeapon.name})
              </button>

              <div className="grid grid-cols-3 gap-1.5">
                <button
                  type="button"
                  onClick={onToggleVision}
                  aria-pressed={visionEnabled}
                  className={`py-2 px-2 rounded-md border text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap truncate focus-visible:outline-2 focus-visible:outline-amber-400 ${
                    visionEnabled
                      ? 'bg-amber-950/90 border-amber-400 text-amber-200'
                      : 'bg-[#1a1109]/92 border-amber-900/70 text-amber-100 hover:border-amber-500/70'
                  }`}
                >
                  {visionEnabled ? 'CV Webcam' : 'Keys & Mouse'}
                </button>

                <button
                  type="button"
                  onClick={onOpenAudit}
                  className="py-2 px-2 rounded-md border border-amber-900/70 bg-[#1a1109]/92 hover:border-amber-400/70 text-amber-100 text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap truncate focus-visible:outline-2 focus-visible:outline-amber-400"
                >
                  Poster &amp; Info
                </button>

                <button
                  type="button"
                  data-testid="open-guidebook-btn"
                  onClick={onOpenGuideBook}
                  className="py-2 px-2 rounded-md border border-amber-500/65 bg-[#24160a]/95 hover:border-amber-300 text-amber-200 text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap truncate focus-visible:outline-2 focus-visible:outline-amber-400"
                >
                  Guide Book
                </button>
              </div>
            </div>
          </>
        )}

        {duelMode === 'reference' && (
          <div className="flex flex-col gap-2 max-w-[396px]">
            <div className="px-2.5 py-1.5 rounded bg-[#0c1c18]/90 border border-emerald-500/40 text-[11px] text-emerald-100/90">
              Simulasi biomekanik 19 gerakan (stance, footwork, guard, deflect, evade, 4 pola serangan &amp; recovery) di kamera FPP atau 3PP.
            </div>
            <button
              type="button"
              data-start="true"
              onClick={onStart}
              className="w-full py-2.5 px-3 rounded-md bg-emerald-400 hover:bg-emerald-300 active:bg-emerald-500 text-slate-950 font-display font-bold text-xs md:text-sm tracking-wide transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-200 whitespace-nowrap truncate"
            >
              Mulai Simulasi Gerakan · {activeChar.name} ({activeWeapon.name})
            </button>

            <div className="grid grid-cols-3 gap-1.5">
              <button
                type="button"
                onClick={onToggleVision}
                aria-pressed={visionEnabled}
                className={`py-2 px-2 rounded-md border text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap truncate focus-visible:outline-2 focus-visible:outline-amber-400 ${
                  visionEnabled
                    ? 'bg-amber-950/90 border-amber-400 text-amber-200'
                    : 'bg-[#1a1109]/92 border-amber-900/70 text-amber-100 hover:border-amber-500/70'
                }`}
              >
                {visionEnabled ? 'CV Webcam' : 'Keys & Mouse'}
              </button>

              <button
                type="button"
                onClick={onOpenAudit}
                className="py-2 px-2 rounded-md border border-amber-900/70 bg-[#1a1109]/92 hover:border-amber-400/70 text-amber-100 text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap truncate focus-visible:outline-2 focus-visible:outline-amber-400"
              >
                Poster &amp; Info
              </button>

              <button
                type="button"
                data-testid="open-guidebook-btn"
                onClick={onOpenGuideBook}
                className="py-2 px-2 rounded-md border border-amber-500/65 bg-[#24160a]/95 hover:border-amber-300 text-amber-200 text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap truncate focus-visible:outline-2 focus-visible:outline-amber-400"
              >
                Guide Book
              </button>
            </div>
          </div>
        )}

        {duelMode === 'multiplayer' && (
          <div className="grid grid-cols-3 gap-1.5 max-w-[396px]">
            <button
              type="button"
              onClick={onToggleVision}
              aria-pressed={visionEnabled}
              className={`py-2 px-2 rounded-md border text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap truncate focus-visible:outline-2 focus-visible:outline-amber-400 ${
                visionEnabled
                  ? 'bg-amber-950/90 border-amber-400 text-amber-200'
                  : 'bg-[#1a1109]/92 border-amber-900/70 text-amber-100 hover:border-amber-500/70'
              }`}
            >
              {visionEnabled ? 'CV Webcam' : 'Keys & Mouse'}
            </button>

            <button
              type="button"
              onClick={onOpenAudit}
              className="py-2 px-2 rounded-md border border-amber-900/70 bg-[#1a1109]/92 hover:border-amber-400/70 text-amber-100 text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap truncate focus-visible:outline-2 focus-visible:outline-amber-400"
            >
              Poster &amp; Info
            </button>

            <button
              type="button"
              data-testid="open-guidebook-btn"
              onClick={onOpenGuideBook}
              className="py-2 px-2 rounded-md border border-amber-500/65 bg-[#24160a]/95 hover:border-amber-300 text-amber-200 text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap truncate focus-visible:outline-2 focus-visible:outline-amber-400"
            >
              Guide Book
            </button>
          </div>
        )}

        {/* Compact Camera Perspective + Graphics Quality Row */}
        <div className="mt-2 max-w-[396px] flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-md bg-[#140d07]/85 border border-amber-900/50">
          <button
            type="button"
            data-testid="title-perspective-btn"
            onClick={onTogglePerspective}
            aria-pressed={perspective === 'fpp'}
            title="Ganti sudut pandang duel [V]"
            className={`px-2 py-0.5 rounded text-[10px] font-mono-num font-bold border transition-colors cursor-pointer shrink-0 ${
              perspective === 'fpp'
                ? 'bg-cyan-500 text-slate-950 border-cyan-300'
                : 'bg-[#1f140b] text-amber-200 border-amber-700/70 hover:border-amber-400'
            }`}
          >
            Kamera: {perspective === 'fpp' ? 'FPP' : '3PP'} [V]
          </button>

          <div className="flex items-center gap-1.5">
            <span className="text-[10px] font-mono-num uppercase tracking-wider text-amber-300/90 shrink-0">
              Grafis
            </span>
            <div className="grid grid-cols-3 gap-1" role="group" aria-label="Kualitas grafis">
              {GRAPHICS_QUALITY_LIST.map((q) => {
                const active = q.id === graphicsQuality;
                return (
                  <button
                    key={q.id}
                    type="button"
                    data-quality={q.id}
                    aria-pressed={active}
                    onClick={() => onSelectGraphicsQuality(q.id)}
                    className={`px-2 py-0.5 rounded text-[10px] font-mono-num font-semibold transition-colors cursor-pointer ${
                      active
                        ? 'bg-amber-500 text-stone-950'
                        : 'bg-[#1f140b] text-amber-200/80 hover:text-amber-50'
                    }`}
                  >
                    {q.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* High-Contrast Control Hint */}
      <div className="self-start text-xs text-amber-100 bg-[#140d07]/85 px-3 py-1.5 rounded-md tracking-wide">
        <span>V Kamera FPP/3PP</span>
        <span className="mx-2 text-amber-500/70">·</span>
        <span>A/D Maju/Mundur</span>
        <span className="mx-2 text-amber-500/70">·</span>
        <span>Z/X Step</span>
        <span className="mx-2 text-amber-500/70">·</span>
        <span>G Evade</span>
        <span className="mx-2 text-amber-500/70">·</span>
        <span>T Thrust</span>
        <span className="mx-2 text-amber-500/70">·</span>
        <span>Space/Click Strike</span>
        <span className="mx-2 text-amber-500/70">·</span>
        <span>E/Right-Click Parry</span>
      </div>
    </div>
  );
};
