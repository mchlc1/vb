import React, { useState } from 'react';
import {
  getDifficultySpec,
  type CombatPhase,
  type DifficultyId,
  type DuelMode,
  type MovementStateId,
} from '../game/combatEngine';
import { type CameraPerspective } from '../game/arenaScene';
import { getCharacterSpec, type CharacterId } from '../game/characters';
import {
  getLocationSpec,
  isSengokuLocation,
  LOCATION_LIST,
  type LocationId,
} from '../game/locations';
import { type ReferenceCategoryId, type ReferenceMoveId } from '../game/movementReference';
import { type PlayerSlotNumber } from '../game/multiplayerProtocol';
import { type VisionStateSnapshot } from '../game/visionInput';
import { getWeaponsForLocation, getWeaponSpec, type AttackDirection, type WeaponId } from '../game/weapons';
import {
  getGraphicsQualitySpec,
  type GraphicsQualityId,
  type RenderMetricsSnapshot,
} from '../game/renderConfig';
import { CharacterIcon } from './CharacterIcon';
import { LocationIcon } from './LocationIcon';
import { MovementReferenceDock } from './MovementReferenceDock';
import { VisionCalibrationPanel } from './VisionCalibrationPanel';
import { WeaponIcon } from './WeaponIcon';

export type ScreenFxKind = 'hit' | 'clash' | 'parry' | 'guard_break' | 'dash' | 'evade';

export interface ScreenFxEvent {
  id: number;
  kind: ScreenFxKind;
}

export interface HudSnapshot {
  mode: DuelMode;
  location: LocationId;
  difficulty: DifficultyId;
  waitingForCamera: boolean;
  countdownTimer: number;
  playerCharacter: CharacterId;
  playerWeapon: WeaponId;
  playerHp: number;
  playerMaxHp: number;
  playerGhostHp: number;
  playerStamina: number;
  playerPhase: CombatPhase;
  playerGuarding: boolean;
  playerDirection: AttackDirection;
  playerComboStep: number;
  playerMovementState?: MovementStateId;
  botCharacter: CharacterId;
  botWeapon: WeaponId;
  botHp: number;
  botMaxHp: number;
  botGhostHp: number;
  botStamina: number;
  botPhase: CombatPhase;
  botGuarding: boolean;
  botDirection: AttackDirection;
  combo: number;
  p2Combo: number;
  elapsedTime: number;
}

export interface CalloutItem {
  id: number;
  text: string;
  tone: 'cyan' | 'amber' | 'rose';
}

interface CombatHudProps {
  hud: HudSnapshot;
  callouts: CalloutItem[];
  screenFx?: ScreenFxEvent | null;
  muted: boolean;
  perspective?: CameraPerspective;
  onTogglePerspective?: () => void;
  visionEnabled: boolean;
  visionStatus: VisionStateSnapshot;
  videoRef: React.RefObject<HTMLVideoElement | null>;
  pipCanvasRef: React.RefObject<HTMLCanvasElement | null>;
  graphicsQuality?: GraphicsQualityId;
  renderMetrics?: RenderMetricsSnapshot;
  onCycleGraphicsQuality?: () => void;
  onSelectLocation: (location: LocationId) => void;
  onSelectWeapon: (weapon: WeaponId) => void;
  onToggleMute: () => void;
  onPause: () => void;
  onRestart: () => void;
  onRecalibrateVision?: () => void;
  onChangeVisionSensitivity?: (sensitivity: number) => void;
  onTouchMoveDir?: (dir: -1 | 0 | 1) => void;
  onTouchAttack?: () => void;
  onTouchHeavyAttack?: () => void;
  onTouchDash?: () => void;
  onTouchGuard?: (held: boolean) => void;
  onTouchCycleDirection?: () => void;
  mpSlot?: PlayerSlotNumber | null;
  mpRoomCode?: string | null;
  mpP1Name?: string;
  mpP2Name?: string;
  mpPingMs?: number | null;
  mpDisconnectNotice?: string | null;
  refMoveId?: ReferenceMoveId;
  refCategoryId?: ReferenceCategoryId;
  refAutoCycle?: boolean;
  onSelectRefCategory?: (category: ReferenceCategoryId) => void;
  onSelectRefMove?: (moveId: ReferenceMoveId) => void;
  onToggleRefAutoCycle?: () => void;
}

function getStanceLabel(phase: CombatPhase, guarding: boolean): string {
  if (phase === 'WINDUP') return 'WINDUP';
  if (phase === 'ACTIVE') return 'STRIKE';
  if (phase === 'RECOVERY') return 'RECOVER';
  if (phase === 'STUNNED') return 'STUNNED';
  if (phase === 'KO') return 'KO';
  return guarding ? 'GUARD' : 'READY';
}

function getDirectionLabel(dir: AttackDirection): string {
  if (dir === 'high') return 'ATAS';
  if (dir === 'low') return 'BAWAH';
  return 'TENGAH';
}

export const CombatHud: React.FC<CombatHudProps> = ({
  hud,
  callouts,
  screenFx = null,
  muted,
  perspective = 'fpp',
  onTogglePerspective,
  visionEnabled,
  visionStatus,
  videoRef,
  pipCanvasRef,
  graphicsQuality = 'high',
  renderMetrics,
  onCycleGraphicsQuality,
  onSelectLocation,
  onSelectWeapon,
  onToggleMute,
  onPause,
  onRestart,
  onRecalibrateVision,
  onChangeVisionSensitivity,
  onTouchMoveDir,
  onTouchAttack,
  onTouchHeavyAttack,
  onTouchDash,
  onTouchGuard,
  onTouchCycleDirection,
  mpSlot = null,
  mpRoomCode = null,
  mpP1Name = 'Pemain 1',
  mpP2Name = 'Pemain 2',
  mpPingMs = null,
  mpDisconnectNotice = null,
  refMoveId,
  refCategoryId,
  refAutoCycle = false,
  onSelectRefCategory,
  onSelectRefMove,
  onToggleRefAutoCycle,
}) => {
  const [showCalibration, setShowCalibration] = useState(false);
  const qualitySpec = getGraphicsQualitySpec(graphicsQuality);
  const isPvp = hud.mode === 'multiplayer';
  const isRef = hud.mode === 'reference';
  const playerStance = getStanceLabel(hud.playerPhase, hud.playerGuarding);
  const botStance = getStanceLabel(hud.botPhase, hud.botGuarding);
  const activeLoc = getLocationSpec(hud.location);
  const activeDiff = getDifficultySpec(hud.difficulty);
  const activeChar = getCharacterSpec(hud.playerCharacter);
  const activeWeapon = getWeaponSpec(hud.playerWeapon);
  const p2Char = getCharacterSpec(hud.botCharacter);
  const p2Weapon = getWeaponSpec(hud.botWeapon);
  const weapons = getWeaponsForLocation(hud.location);
  const hpPct = Math.max(0, Math.min(100, (hud.playerHp / Math.max(1, hud.playerMaxHp)) * 100));
  const ghostPct = Math.max(0, Math.min(100, (hud.playerGhostHp / Math.max(1, hud.playerMaxHp)) * 100));
  const botHpPct = Math.max(0, Math.min(100, (hud.botHp / Math.max(1, hud.botMaxHp)) * 100));
  const botGhostPct = Math.max(0, Math.min(100, (hud.botGhostHp / Math.max(1, hud.botMaxHp)) * 100));
  const myCombo = isPvp && mpSlot === 2 ? hud.p2Combo : hud.combo;
  const localHpPct = isPvp && mpSlot === 2 ? botHpPct : hpPct;
  const lowHpWarning = localHpPct > 0 && localHpPct <= 28;
  const localDirection = isPvp && mpSlot === 2 ? hud.botDirection : hud.playerDirection;
  const localGuarding = isPvp && mpSlot === 2 ? hud.botGuarding : hud.playerGuarding;
  const remotePhase = isPvp && mpSlot === 2 ? hud.playerPhase : hud.botPhase;
  const remoteDirection = isPvp && mpSlot === 2 ? hud.playerDirection : hud.botDirection;
  const incomingThreat = remotePhase === 'WINDUP' || remotePhase === 'ACTIVE';
  const duelLive = !hud.waitingForCamera && hud.countdownTimer <= 0;

  return (
    <div className="fixed inset-0 z-10 pointer-events-none flex flex-col justify-between p-2.5 sm:p-4 md:p-6">
      {/* 2D Peripheral Combat Effects (GPU-composited radial vignettes & flash arcs, pointer-pass-through) */}
      {lowHpWarning && duelLive && (
        <div
          aria-hidden="true"
          className="fixed inset-0 pointer-events-none"
          style={{
            background:
              'radial-gradient(circle at center, transparent 58%, rgba(220, 38, 38, 0.34) 100%)',
          }}
        />
      )}

      {screenFx && (screenFx.kind === 'hit' || screenFx.kind === 'guard_break') && (
        <div
          key={screenFx.id}
          aria-hidden="true"
          className="fixed inset-0 pointer-events-none animate-hit-vignette"
          style={{
            background:
              screenFx.kind === 'guard_break'
                ? 'radial-gradient(circle at center, transparent 42%, rgba(249, 115, 22, 0.56) 100%)'
                : 'radial-gradient(circle at center, transparent 48%, rgba(225, 29, 72, 0.52) 100%)',
          }}
        />
      )}

      {screenFx && screenFx.kind === 'clash' && (
        <div key={screenFx.id} aria-hidden="true" className="fixed inset-0 pointer-events-none">
          <div
            className="absolute inset-0 animate-clash-flare"
            style={{
              background:
                'radial-gradient(circle at center, rgba(254, 243, 199, 0.24) 0%, transparent 45%, rgba(245, 158, 11, 0.32) 100%)',
            }}
          />
          <div
            className="absolute top-1/2 left-1/2 w-56 sm:w-72 h-[2px] animate-clash-slash"
            style={{
              background:
                'linear-gradient(90deg, transparent 0%, #fef08a 35%, #ffffff 50%, #f97316 70%, transparent 100%)',
            }}
          />
        </div>
      )}

      {screenFx && screenFx.kind === 'parry' && (
        <div key={screenFx.id} aria-hidden="true" className="fixed inset-0 pointer-events-none">
          <div
            className="absolute inset-0 animate-clash-flare"
            style={{
              background:
                'radial-gradient(circle at center, transparent 52%, rgba(34, 211, 238, 0.38) 100%)',
            }}
          />
          <div className="absolute top-1/2 left-1/2 w-32 h-32 rounded-full border-2 border-cyan-300/80 animate-parry-ring" />
        </div>
      )}

      {screenFx && (screenFx.kind === 'dash' || screenFx.kind === 'evade') && (
        <div
          key={screenFx.id}
          aria-hidden="true"
          className="fixed inset-0 pointer-events-none animate-dash-streak"
          style={{
            background:
              screenFx.kind === 'evade'
                ? 'linear-gradient(90deg, rgba(34, 211, 238, 0.28) 0%, transparent 18%, transparent 82%, rgba(34, 211, 238, 0.28) 100%)'
                : 'linear-gradient(90deg, rgba(186, 230, 253, 0.22) 0%, transparent 16%, transparent 84%, rgba(186, 230, 253, 0.22) 100%)',
          }}
        />
      )}

      {/* Top Perimeter Duel Bars + Live Location Switcher + Utility Buttons */}
      <div className="flex flex-wrap sm:flex-nowrap items-start justify-between gap-2 sm:gap-3 w-full">
        {/* Slot 1 Plate + Compact Live Weapon Bar (Top-Left) */}
        <div className="flex flex-col gap-1 sm:gap-1.5 w-[calc(50%-4px)] sm:w-auto min-w-0">
          <div className="w-full sm:w-[270px] lg:w-[344px] bg-[#0a101f]/90 border border-cyan-500/35 rounded-md p-2 sm:p-3">
            <div className="flex items-baseline justify-between gap-2 mb-1.5">
              <div className="flex items-center gap-1.5 min-w-0">
                <CharacterIcon character={hud.playerCharacter} className="w-4 h-4 shrink-0" />
                <span
                  data-testid="hud-player-weapon"
                  className="font-display text-[11px] font-bold tracking-wide text-sky-300 truncate"
                >
                  {isPvp
                    ? `${mpP1Name}${mpSlot === 1 ? ' (KAMU)' : ''} · ${activeWeapon.name.toUpperCase()}`
                    : `${activeChar.name.toUpperCase()} · ${activeWeapon.name.toUpperCase()}`}
                </span>
              </div>
              <div className="flex items-baseline gap-2 shrink-0">
                <span className="text-[11px] font-mono-num text-slate-400">{playerStance}</span>
                <span
                  data-testid="player-hp-value"
                  className="font-mono-num text-sm sm:text-lg font-bold text-slate-50 leading-none"
                >
                  {Math.round(hud.playerHp)}
                </span>
              </div>
            </div>

            <div className="relative h-3 w-full bg-slate-950 border border-slate-800 rounded-xs overflow-hidden">
              <div
                className="absolute inset-y-0 left-0 bg-amber-400/70 transition-none"
                style={{ width: `${ghostPct}%` }}
              />
              <div
                className="absolute inset-y-0 left-0 bg-cyan-400"
                style={{ width: `${hpPct}%` }}
              />
            </div>

            <div className="mt-1.5 h-1.5 w-full bg-slate-950 rounded-xs overflow-hidden">
              <div
                className="h-full bg-amber-400"
                style={{ width: `${Math.max(0, Math.min(100, hud.playerStamina))}%` }}
              />
            </div>
          </div>

          {/* Quick In-Duel Weapon Switcher (Solo only) */}
          {!isPvp && (
            <div
              className="flex items-center gap-1 pointer-events-auto"
              role="group"
              aria-label="Ganti senjata cepat"
            >
              {weapons.map((w) => {
                const active = w.id === hud.playerWeapon;
                return (
                  <button
                    key={w.id}
                    type="button"
                    tabIndex={-1}
                    data-hud-weapon={w.id}
                    aria-pressed={active}
                    title={`${w.name} [${w.hotkey}] · DMG ${w.damage}`}
                    onClick={(e) => {
                      e.currentTarget.blur();
                      onSelectWeapon(w.id);
                    }}
                    className={`flex items-center gap-1 px-2 py-1 rounded text-[11px] font-mono-num border transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#1b1208]/95 border-amber-400 text-amber-200'
                        : 'bg-[#0a101f]/85 border-slate-700/80 text-slate-300 hover:border-amber-400/70 hover:text-amber-100'
                    }`}
                  >
                    <WeaponIcon weapon={w.id} className="w-3.5 h-3.5 shrink-0" />
                    <span>{w.hotkey}</span>
                    <span className="hidden sm:inline">{w.name}</span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Center Compact Pindah Tempat Bar (Solo) / PvP Match Info + Clock & Combo */}
        <div className="hidden md:flex flex-col items-center gap-1 pt-0.5 pointer-events-auto">
          {!isPvp && (
            <div
              className="flex items-center gap-1 bg-[#140d07]/88 border border-amber-900/60 rounded-md p-1"
              role="group"
              aria-label="Pindah tempat cepat"
            >
              {LOCATION_LIST.map((loc) => {
                const active = loc.id === hud.location;
                return (
                  <button
                    key={loc.id}
                    type="button"
                    tabIndex={-1}
                    data-hud-location={loc.id}
                    aria-pressed={active}
                    title={`Pindah ke ${loc.name} [L]`}
                    onClick={(e) => {
                      e.currentTarget.blur();
                      onSelectLocation(loc.id);
                    }}
                    className={`flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-semibold transition-colors cursor-pointer ${
                      active
                        ? 'bg-amber-500 text-stone-950'
                        : 'text-amber-200/85 hover:text-amber-50 hover:bg-amber-950/60'
                    }`}
                  >
                    <LocationIcon location={loc.id} className="w-3 h-3 shrink-0" />
                    <span>{loc.shortName}</span>
                  </button>
                );
              })}
            </div>
          )}
          <span className="font-mono-num text-[11px] text-amber-100 bg-[#140d07]/75 px-2.5 py-0.5 rounded tracking-wider">
            {Math.floor(hud.elapsedTime)}s · {activeLoc.shortName} ·{' '}
            {isPvp ? (
              <span className="text-cyan-300 font-bold">
                PvP #{mpRoomCode ?? ''}
                {mpPingMs !== null ? ` · ${mpPingMs}ms` : ''}
              </span>
            ) : isRef ? (
              <span className="text-emerald-300 font-bold">LATIHAN BIOMEKANIK</span>
            ) : (
              <span className={hud.difficulty === 'brutal' ? 'text-rose-400 font-bold' : 'text-amber-300 font-bold'}>
                {activeDiff.tag}
              </span>
            )}
          </span>
          {mpDisconnectNotice && (
            <span className="text-[11px] font-mono-num text-amber-200 bg-rose-950/90 border border-rose-500/60 px-2.5 py-0.5 rounded">
              {mpDisconnectNotice}
            </span>
          )}
          {myCombo > 1 && (
            <span className="font-display text-lg font-bold text-amber-300 tracking-wide mt-0.5 drop-shadow-[0_2px_4px_rgba(0,0,0,0.85)]">
              {myCombo}x COMBO
            </span>
          )}
        </div>

        {/* Slot 2 / Bot Plate + Square Utility Controls (Top-Right) */}
        <div className="flex flex-col sm:flex-row items-end sm:items-start gap-1.5 sm:gap-2.5 w-[calc(50%-4px)] sm:w-auto min-w-0">
          <div className="w-full sm:w-[270px] lg:w-[344px] bg-[#0a101f]/90 border border-rose-500/35 rounded-md p-2 sm:p-3">
            <div className="flex items-baseline justify-between gap-1.5 sm:gap-2 mb-1.5">
              <div className="flex items-baseline gap-1.5 sm:gap-2 shrink-0">
                <span
                  data-testid="bot-hp-value"
                  className="font-mono-num text-sm sm:text-lg font-bold text-slate-50 leading-none"
                >
                  {Math.round(hud.botHp)}
                </span>
                <span className="hidden sm:inline text-[11px] font-mono-num text-slate-400">{botStance}</span>
              </div>
              <div className="flex items-center gap-1 min-w-0">
                <span className="font-display text-[10px] sm:text-[11px] font-bold tracking-wide text-rose-300 uppercase truncate">
                  {isPvp
                    ? `${mpP2Name}${mpSlot === 2 ? ' (KAMU)' : ''} · ${p2Weapon.name}`
                    : isSengokuLocation(hud.location)
                    ? `${p2Char.name} · ${p2Weapon.name}`
                    : activeLoc.opponentName}
                </span>
                {isPvp || isSengokuLocation(hud.location) ? (
                  <CharacterIcon character={p2Char.id} className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
                ) : (
                  <svg viewBox="0 0 24 24" className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" aria-hidden="true">
                    <path d="M12 2L20 7V15L12 22L4 15V7L12 2Z" fill="#4c0519" stroke="#f43f5e" strokeWidth="2" />
                    <path d="M8 9L16 15M16 9L8 15" stroke="#fda4af" strokeWidth="2" />
                  </svg>
                )}
              </div>
            </div>

            <div className="relative h-3 w-full bg-slate-950 border border-slate-800 rounded-xs overflow-hidden">
              <div
                className="absolute inset-y-0 right-0 bg-amber-400/70 transition-none"
                style={{ width: `${botGhostPct}%` }}
              />
              <div
                className="absolute inset-y-0 right-0 bg-rose-500"
                style={{ width: `${botHpPct}%` }}
              />
            </div>

            <div className="mt-1.5 h-1.5 w-full bg-slate-950 rounded-xs overflow-hidden">
              <div
                className="h-full bg-rose-400/80 ml-auto"
                style={{ width: `${Math.max(0, Math.min(100, hud.botStamina))}%` }}
              />
            </div>
          </div>

          <div className="flex flex-row flex-wrap justify-end gap-1 sm:gap-1.5 pointer-events-auto">
            {onTogglePerspective && (
              <button
                type="button"
                tabIndex={-1}
                data-testid="hud-perspective-btn"
                title="Ganti Kamera FPP / 3PP [V]"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onTogglePerspective();
                }}
                className={`h-7 sm:h-9 px-1.5 sm:px-2 rounded-md border flex items-center gap-1 text-[10px] font-mono-num font-bold cursor-pointer shrink-0 ${
                  perspective === 'fpp'
                    ? 'bg-cyan-500/20 border-cyan-400/75 text-cyan-200 hover:border-cyan-300'
                    : 'bg-[#0a101f]/90 border-slate-700 text-amber-200 hover:border-amber-400'
                }`}
              >
                <span>{perspective === 'fpp' ? 'FPP' : '3PP'}</span>
                <span className="hidden sm:inline text-[9px] opacity-75">[V]</span>
              </button>
            )}
            {onCycleGraphicsQuality && (
              <button
                type="button"
                tabIndex={-1}
                data-testid="hud-graphics-quality-btn"
                title={`Grafis ${qualitySpec.label} · ${renderMetrics?.drawCalls ?? 0} draw calls · Klik untuk ubah`}
                onClick={(e) => {
                  e.currentTarget.blur();
                  onCycleGraphicsQuality();
                }}
                className="h-7 sm:h-9 px-1.5 sm:px-2 rounded-md bg-[#0a101f]/90 border border-slate-700 hover:border-cyan-400 flex items-center gap-1 sm:gap-1.5 text-[10px] font-mono-num text-slate-200 cursor-pointer shrink-0"
              >
                <span
                  data-testid="hud-fps-value"
                  className={
                    (renderMetrics?.fps ?? 60) >= 45
                      ? 'text-emerald-300 font-bold'
                      : (renderMetrics?.fps ?? 60) >= 25
                      ? 'text-amber-300 font-bold'
                      : 'text-rose-400 font-bold'
                  }
                >
                  {renderMetrics && renderMetrics.fps > 0 ? `${renderMetrics.fps} FPS` : '-- FPS'}
                </span>
                <span className="hidden sm:inline text-slate-500">·</span>
                <span className="hidden sm:inline text-amber-200 font-semibold">{qualitySpec.shortLabel}</span>
              </button>
            )}

            <button
              type="button"
              tabIndex={-1}
              aria-label={muted ? 'Unmute audio (M)' : 'Mute audio (M)'}
              title={muted ? 'Unmute [M]' : 'Mute [M]'}
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleMute();
              }}
              className="w-7 h-7 sm:w-9 sm:h-9 rounded-md bg-[#0a101f]/90 border border-slate-700 hover:border-cyan-400 flex items-center justify-center text-slate-200 cursor-pointer"
            >
              <svg viewBox="0 0 24 24" className="w-3.5 h-3.5 sm:w-4 sm:h-4" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M11 5L6 9H2v6h4l5 4V5z" />
                {muted ? (
                  <path d="M23 9l-6 6M17 9l6 6" />
                ) : (
                  <path d="M15.54 8.46a5 5 0 010 7.07M19.07 4.93a10 10 0 010 14.14" />
                )}
              </svg>
            </button>

            <button
              type="button"
              tabIndex={-1}
              aria-label="Pause duel (P)"
              title="Pause [P]"
              onClick={(e) => {
                e.currentTarget.blur();
                onPause();
              }}
              className="w-7 h-7 sm:w-9 sm:h-9 rounded-md bg-[#0a101f]/90 border border-slate-700 hover:border-cyan-400 flex items-center justify-center text-slate-200 cursor-pointer"
            >
              <svg viewBox="0 0 24 24" className="w-3.5 h-3.5 sm:w-4 sm:h-4" fill="currentColor">
                <rect x="6" y="5" width="4" height="14" rx="1" />
                <rect x="14" y="5" width="4" height="14" rx="1" />
              </svg>
            </button>

            {!isPvp && (
              <button
                type="button"
                tabIndex={-1}
                aria-label="Restart duel (R)"
                title="Restart [R]"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onRestart();
                }}
                className="w-7 h-7 sm:w-9 sm:h-9 rounded-md bg-[#0a101f]/90 border border-slate-700 hover:border-cyan-400 flex items-center justify-center text-slate-200 cursor-pointer"
              >
                <svg viewBox="0 0 24 24" className="w-3.5 h-3.5 sm:w-4 sm:h-4" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M3 12a9 9 0 109-9 9.75 9.75 0 00-6.74 2.74L3 8" />
                  <path d="M3 3v5h5" />
                </svg>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Directional Stance & Threat Reticle (FPP) / Threat Indicator (3PP) */}
      {perspective === 'fpp' && duelLive && (
        <div
          data-testid="fpp-reticle"
          className="fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 pointer-events-none flex flex-col items-center"
          aria-hidden="true"
        >
          <div className="relative w-11 h-11 flex items-center justify-center">
            {/* High stance / incoming threat bar */}
            <span
              className={`absolute top-0 w-4 h-[2.5px] rounded-full transition-colors ${
                incomingThreat && remoteDirection === 'high'
                  ? 'bg-rose-400 shadow-[0_0_8px_rgba(244,63,94,0.95)] scale-125'
                  : localDirection === 'high'
                  ? localGuarding
                    ? 'bg-cyan-300 shadow-[0_0_6px_rgba(34,211,238,0.85)]'
                    : 'bg-amber-300 shadow-[0_0_6px_rgba(251,191,36,0.8)]'
                  : 'bg-amber-100/30'
              }`}
            />
            {/* Mid stance / incoming threat bars */}
            <span
              className={`absolute left-0 w-2.5 h-[2px] rounded-full transition-colors ${
                incomingThreat && remoteDirection === 'mid'
                  ? 'bg-rose-400 shadow-[0_0_8px_rgba(244,63,94,0.95)] scale-125'
                  : localDirection === 'mid'
                  ? localGuarding
                    ? 'bg-cyan-300 shadow-[0_0_6px_rgba(34,211,238,0.85)]'
                    : 'bg-amber-300 shadow-[0_0_6px_rgba(251,191,36,0.8)]'
                  : 'bg-amber-100/30'
              }`}
            />
            <span
              className={`absolute right-0 w-2.5 h-[2px] rounded-full transition-colors ${
                incomingThreat && remoteDirection === 'mid'
                  ? 'bg-rose-400 shadow-[0_0_8px_rgba(244,63,94,0.95)] scale-125'
                  : localDirection === 'mid'
                  ? localGuarding
                    ? 'bg-cyan-300 shadow-[0_0_6px_rgba(34,211,238,0.85)]'
                    : 'bg-amber-300 shadow-[0_0_6px_rgba(251,191,36,0.8)]'
                  : 'bg-amber-100/30'
              }`}
            />
            {/* Low stance / incoming threat bar */}
            <span
              className={`absolute bottom-0 w-4 h-[2.5px] rounded-full transition-colors ${
                incomingThreat && remoteDirection === 'low'
                  ? 'bg-rose-400 shadow-[0_0_8px_rgba(244,63,94,0.95)] scale-125'
                  : localDirection === 'low'
                  ? localGuarding
                    ? 'bg-cyan-300 shadow-[0_0_6px_rgba(34,211,238,0.85)]'
                    : 'bg-amber-300 shadow-[0_0_6px_rgba(251,191,36,0.8)]'
                  : 'bg-amber-100/30'
              }`}
            />
            {/* Center dot */}
            <span
              className={`w-1.5 h-1.5 rounded-full shadow-[0_0_4px_rgba(0,0,0,0.95)] ${
                incomingThreat
                  ? 'bg-rose-400'
                  : localGuarding
                  ? 'bg-cyan-300'
                  : 'bg-amber-200/90'
              }`}
            />
          </div>
          <span
            data-testid="stance-direction-label"
            className={`mt-1 px-1.5 py-0.5 rounded-xs text-[9px] font-mono-num font-bold tracking-wider ${
              incomingThreat
                ? 'bg-rose-950/90 text-rose-300 border border-rose-500/60'
                : localGuarding
                ? 'bg-cyan-950/85 text-cyan-200 border border-cyan-500/45'
                : 'bg-[#0a101f]/75 text-amber-200/90'
            }`}
          >
            {incomingThreat
              ? `AWAS ${getDirectionLabel(remoteDirection)}`
              : getDirectionLabel(localDirection)}
          </span>
        </div>
      )}

      {perspective === 'tpp' && duelLive && incomingThreat && (
        <div
          data-testid="tpp-threat-indicator"
          className="fixed top-28 sm:top-20 left-1/2 -translate-x-1/2 pointer-events-none whitespace-nowrap"
          aria-hidden="true"
        >
          <span className="px-2.5 py-0.5 rounded bg-rose-950/90 border border-rose-500/65 text-[10px] font-mono-num font-bold tracking-wider text-rose-300">
            SERANGAN {getDirectionLabel(remoteDirection)}
          </span>
        </div>
      )}

      {/* Pre-Duel Camera Warmup & 3-2-1 Countdown */}
      {(hud.waitingForCamera || hud.countdownTimer > 0) && (
        <div
          data-testid="duel-countdown-overlay"
          className="fixed top-28 left-1/2 -translate-x-1/2 flex flex-col items-center gap-1.5 pointer-events-none"
        >
          {hud.waitingForCamera ? (
            <div className="bg-[#0a101f]/92 border border-cyan-400/60 rounded-md px-5 py-3 text-center">
              <div className="font-display text-lg md:text-xl font-bold tracking-wider text-cyan-300">
                MENYIAPKAN KAMERA...
              </div>
              <div className="text-xs font-mono-num text-amber-200/90 mt-1">
                {visionStatus.statusText}
              </div>
            </div>
          ) : (
            <div className="flex flex-col items-center text-center">
              <div
                data-testid="countdown-number"
                className="font-display text-6xl md:text-7xl font-bold text-amber-300 leading-none drop-shadow-[0_4px_12px_rgba(0,0,0,0.92)]"
              >
                {Math.max(1, Math.ceil(hud.countdownTimer))}
              </div>
              <div className="mt-1.5 bg-[#0a101f]/88 border border-amber-500/45 rounded px-3 py-1 text-[11px] font-mono-num text-amber-100 tracking-wider">
                {visionEnabled && visionStatus.statusTone !== 'error'
                  ? 'KAMERA SIAP · POSISIKAN TUBUH & LENGAN'
                  : visionEnabled
                  ? 'KAMERA TIDAK TERSEDIA · GUNAKAN KEYBOARD'
                  : 'SIAPKAN SENJATA · PERTARUNGAN DIMULAI'}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Transient Combat Callouts */}
      <div className="fixed top-28 left-1/2 -translate-x-1/2 flex flex-col items-center gap-1 pointer-events-none">
        {callouts.map((c) => (
          <div
            key={c.id}
            className={`animate-callout font-display text-2xl md:text-3xl font-bold italic tracking-wider drop-shadow-[0_2px_6px_rgba(0,0,0,0.9)] ${
              c.tone === 'cyan'
                ? 'text-cyan-300'
                : c.tone === 'amber'
                ? 'text-amber-300'
                : 'text-rose-400'
            }`}
          >
            {c.text}
          </div>
        ))}
      </div>

      {/* Bottom Row: Mobile Touch Pad (<640px) + Optional Compact CV PiP Monitor + Desktop Control Reference */}
      <div className="flex flex-col gap-2 w-full">
        {/* Mobile Touch Combat Pad (shown only on <640px while duel is live) */}
        {duelLive && (
          <div
            data-testid="mobile-touch-controls"
            className="flex sm:hidden items-end justify-between gap-2 w-full pointer-events-auto select-none"
          >
            {/* Movement & Stance Direction Pad (Bottom-Left) */}
            <div className="flex flex-col gap-1.5">
              <button
                type="button"
                tabIndex={-1}
                data-testid="touch-stance-btn"
                onClick={() => onTouchCycleDirection?.()}
                className="min-h-[44px] px-3 rounded-md bg-[#0a101f]/90 border border-amber-500/55 text-amber-200 font-mono-num text-xs font-bold touch-none active:scale-95"
              >
                ARAH: {getDirectionLabel(localDirection)}
              </button>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  tabIndex={-1}
                  aria-label="Gerak kiri"
                  data-testid="touch-move-left"
                  onPointerDown={() => onTouchMoveDir?.(-1)}
                  onPointerUp={() => onTouchMoveDir?.(0)}
                  onPointerLeave={() => onTouchMoveDir?.(0)}
                  onPointerCancel={() => onTouchMoveDir?.(0)}
                  className="min-w-[50px] min-h-[48px] rounded-md bg-[#0a101f]/90 border border-slate-600 text-slate-100 font-display text-lg font-bold touch-none active:bg-cyan-900/70"
                >
                  &lt;
                </button>
                <button
                  type="button"
                  tabIndex={-1}
                  aria-label="Gerak kanan"
                  data-testid="touch-move-right"
                  onPointerDown={() => onTouchMoveDir?.(1)}
                  onPointerUp={() => onTouchMoveDir?.(0)}
                  onPointerLeave={() => onTouchMoveDir?.(0)}
                  onPointerCancel={() => onTouchMoveDir?.(0)}
                  className="min-w-[50px] min-h-[48px] rounded-md bg-[#0a101f]/90 border border-slate-600 text-slate-100 font-display text-lg font-bold touch-none active:bg-cyan-900/70"
                >
                  &gt;
                </button>
              </div>
            </div>

            {/* Combat Action Pad (Bottom-Right) */}
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                tabIndex={-1}
                data-testid="touch-attack-btn"
                onPointerDown={() => onTouchAttack?.()}
                className="min-w-[66px] min-h-[48px] px-2.5 rounded-md bg-cyan-600/85 border border-cyan-300/80 text-white font-display text-xs font-bold tracking-wide touch-none active:scale-95"
              >
                SERANG
              </button>
              <button
                type="button"
                tabIndex={-1}
                data-testid="touch-heavy-btn"
                onPointerDown={() => onTouchHeavyAttack?.()}
                className="min-w-[66px] min-h-[48px] px-2.5 rounded-md bg-amber-600/85 border border-amber-300/80 text-stone-950 font-display text-xs font-bold tracking-wide touch-none active:scale-95"
              >
                BERAT
              </button>
              <button
                type="button"
                tabIndex={-1}
                data-testid="touch-guard-btn"
                onPointerDown={() => onTouchGuard?.(true)}
                onPointerUp={() => onTouchGuard?.(false)}
                onPointerLeave={() => onTouchGuard?.(false)}
                onPointerCancel={() => onTouchGuard?.(false)}
                className="min-w-[66px] min-h-[48px] px-2.5 rounded-md bg-sky-900/90 border border-sky-400/75 text-sky-100 font-display text-xs font-bold tracking-wide touch-none active:bg-sky-700"
              >
                TANGKIS
              </button>
              <button
                type="button"
                tabIndex={-1}
                data-testid="touch-dash-btn"
                onPointerDown={() => onTouchDash?.()}
                className="min-w-[66px] min-h-[48px] px-2.5 rounded-md bg-slate-800/90 border border-slate-500/80 text-slate-100 font-display text-xs font-bold tracking-wide touch-none active:scale-95"
              >
                DASH
              </button>
            </div>
          </div>
        )}

        {isRef &&
        refMoveId &&
        refCategoryId &&
        onSelectRefCategory &&
        onSelectRefMove &&
        onToggleRefAutoCycle ? (
          <div className="flex items-end justify-between gap-2 w-full">
            {visionEnabled ? (
              <div data-testid="vision-pip-cluster" className="flex items-end gap-2 pointer-events-auto shrink-0">
                <div className="relative w-32 h-24 sm:w-40 sm:h-28 rounded-md overflow-hidden border border-cyan-500/50 bg-[#0a101f]/95">
                  <video
                    ref={videoRef}
                    playsInline
                    muted
                    className="w-full h-full object-cover -scale-x-100 opacity-50"
                  />
                  <canvas
                    ref={pipCanvasRef}
                    width={176}
                    height={128}
                    className="absolute inset-0 w-full h-full -scale-x-100"
                  />
                </div>
              </div>
            ) : (
              <div className="hidden lg:block w-12 shrink-0" />
            )}

            <MovementReferenceDock
              activeMoveId={refMoveId}
              activeCategoryId={refCategoryId}
              autoCycle={refAutoCycle}
              perspective={perspective}
              liveMovementState={hud.playerMovementState ?? 'IDLE_STANCE'}
              onSelectCategory={onSelectRefCategory}
              onSelectMove={onSelectRefMove}
              onToggleAutoCycle={onToggleRefAutoCycle}
              onTogglePerspective={() => onTogglePerspective?.()}
            />

            <div className="hidden lg:block w-12 shrink-0" />
          </div>
        ) : (
          <div className="flex items-end justify-between w-full">
            {visionEnabled ? (
              <div data-testid="vision-pip-cluster" className="flex items-end gap-2 pointer-events-auto">
                <div className="relative w-32 h-24 sm:w-44 sm:h-32 rounded-md overflow-hidden border border-cyan-500/50 bg-[#0a101f]/95">
                  <video
                    ref={videoRef}
                    playsInline
                    muted
                    className="w-full h-full object-cover -scale-x-100 opacity-50"
                  />
                  <canvas
                    ref={pipCanvasRef}
                    width={176}
                    height={128}
                    className="absolute inset-0 w-full h-full -scale-x-100"
                  />
                  {/* Top Confidence & Calibration Toggle Bar */}
                  <div className="absolute top-1 left-1 right-1 flex items-center justify-between gap-1">
                    <span
                      data-testid="cv-pip-confidence"
                      className="bg-slate-950/90 border border-cyan-500/35 px-1.5 py-0.5 rounded-xs text-[9px] font-mono-num text-cyan-200"
                    >
                      {Math.round(visionStatus.trackingConfidence * 100)}% · {visionStatus.gestureState}
                      {visionStatus.visionFps > 0 ? ` · ${visionStatus.visionFps}f` : ''}
                    </span>
                    <button
                      type="button"
                      tabIndex={-1}
                      data-testid="cv-calibration-toggle"
                      onClick={(e) => {
                        e.currentTarget.blur();
                        setShowCalibration((v) => !v);
                      }}
                      className={`px-1.5 py-0.5 rounded-xs text-[9px] font-mono-num border cursor-pointer transition-colors ${
                        showCalibration
                          ? 'bg-cyan-500 text-slate-950 border-cyan-300 font-bold'
                          : 'bg-slate-950/90 text-amber-200 border-amber-500/45 hover:border-amber-300'
                      }`}
                    >
                      Kalibrasi
                    </button>
                  </div>
                  <div className="absolute bottom-1.5 left-1.5 right-1.5 bg-slate-950/90 px-2 py-1 rounded-xs text-[10px] font-mono-num text-center text-cyan-300 truncate">
                    {visionStatus.statusText} · {visionStatus.moveLabel}
                  </div>
                </div>

                {showCalibration && (
                  <VisionCalibrationPanel
                    visionStatus={visionStatus}
                    onRecalibrate={() => onRecalibrateVision?.()}
                    onChangeSensitivity={(s) => onChangeVisionSensitivity?.(s)}
                    onClose={() => setShowCalibration(false)}
                  />
                )}
              </div>
            ) : (
              <div />
            )}

            <div className="hidden sm:block text-[11px] text-amber-100 bg-[#140d07]/85 px-3 py-1 rounded-md tracking-wide">
              {isPvp
                ? 'V Kamera · A/D Move · Z/X Step · W/S Arah · Space Strike · T Tusuk · F Berat · C Tipuan · G Elak · E Parry'
                : 'V Kamera · L Tempat · 1–4 Senjata · A/D Move · Z/X Step · W/S Arah · Space Strike · T Tusuk · G Elak · E Parry'}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
