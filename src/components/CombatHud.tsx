import React from 'react';
import { type CombatPhase } from '../game/combatEngine';
import { getCharacterSpec, type CharacterId } from '../game/characters';
import { type VisionStateSnapshot } from '../game/visionInput';
import { WEAPON_LIST, getWeaponSpec, type WeaponId } from '../game/weapons';
import { CharacterIcon } from './CharacterIcon';
import { WeaponIcon } from './WeaponIcon';

export interface HudSnapshot {
  playerCharacter: CharacterId;
  playerWeapon: WeaponId;
  playerHp: number;
  playerMaxHp: number;
  playerGhostHp: number;
  playerStamina: number;
  playerPhase: CombatPhase;
  playerGuarding: boolean;
  botHp: number;
  botGhostHp: number;
  botStamina: number;
  botPhase: CombatPhase;
  botGuarding: boolean;
  combo: number;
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
  muted: boolean;
  visionEnabled: boolean;
  visionStatus: VisionStateSnapshot;
  videoRef: React.RefObject<HTMLVideoElement | null>;
  pipCanvasRef: React.RefObject<HTMLCanvasElement | null>;
  onSelectWeapon: (weapon: WeaponId) => void;
  onToggleMute: () => void;
  onPause: () => void;
  onRestart: () => void;
}

function getStanceLabel(phase: CombatPhase, guarding: boolean): string {
  if (phase === 'WINDUP') return 'WINDUP';
  if (phase === 'ACTIVE') return 'STRIKE';
  if (phase === 'RECOVERY') return 'RECOVER';
  if (phase === 'STUNNED') return 'STUNNED';
  if (phase === 'KO') return 'KO';
  return guarding ? 'GUARD' : 'READY';
}

export const CombatHud: React.FC<CombatHudProps> = ({
  hud,
  callouts,
  muted,
  visionEnabled,
  visionStatus,
  videoRef,
  pipCanvasRef,
  onSelectWeapon,
  onToggleMute,
  onPause,
  onRestart,
}) => {
  const playerStance = getStanceLabel(hud.playerPhase, hud.playerGuarding);
  const botStance = getStanceLabel(hud.botPhase, hud.botGuarding);
  const activeChar = getCharacterSpec(hud.playerCharacter);
  const activeWeapon = getWeaponSpec(hud.playerWeapon);
  const hpPct = Math.max(0, Math.min(100, (hud.playerHp / Math.max(1, hud.playerMaxHp)) * 100));
  const ghostPct = Math.max(0, Math.min(100, (hud.playerGhostHp / Math.max(1, hud.playerMaxHp)) * 100));

  return (
    <div className="fixed inset-0 z-10 pointer-events-none flex flex-col justify-between p-4 md:p-6">
      {/* Top Perimeter Duel Bars + Utility Buttons */}
      <div className="flex items-start justify-between gap-4 w-full">
        {/* Player Plate + Compact Live Weapon Bar (Top-Left) */}
        <div className="flex flex-col gap-1.5">
          <div className="w-64 sm:w-80 bg-[#0a101f]/90 border border-cyan-500/35 rounded-md p-3">
            <div className="flex items-baseline justify-between mb-1.5">
              <div className="flex items-center gap-2 min-w-0">
                <CharacterIcon character={hud.playerCharacter} className="w-4 h-4 shrink-0" />
                <span
                  data-testid="hud-player-weapon"
                  className="font-display text-xs font-bold tracking-wider text-sky-300 truncate"
                >
                  {activeChar.name.toUpperCase()} · {activeWeapon.name.toUpperCase()}
                </span>
              </div>
              <div className="flex items-baseline gap-2 shrink-0">
                <span className="text-[11px] font-mono-num text-slate-400">{playerStance}</span>
                <span
                  data-testid="player-hp-value"
                  className="font-mono-num text-lg font-bold text-slate-50 leading-none"
                >
                  {Math.round(hud.playerHp)}
                </span>
              </div>
            </div>

            {/* HP Bar with delayed trailing ghost damage fill */}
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

            {/* Stamina Bar */}
            <div className="mt-1.5 h-1.5 w-full bg-slate-950 rounded-xs overflow-hidden">
              <div
                className="h-full bg-amber-400"
                style={{ width: `${Math.max(0, Math.min(100, hud.playerStamina))}%` }}
              />
            </div>
          </div>

          {/* Quick In-Duel Weapon Switcher */}
          <div
            className="flex items-center gap-1 pointer-events-auto"
            role="group"
            aria-label="Ganti senjata cepat"
          >
            {WEAPON_LIST.map((w) => {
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
        </div>

        {/* Center Match Clock & Combo Counter */}
        <div className="hidden sm:flex flex-col items-center pt-1">
          <span className="font-mono-num text-xs text-amber-100 bg-[#140d07]/75 px-2.5 py-0.5 rounded tracking-wider">
            {Math.floor(hud.elapsedTime)}s
          </span>
          {hud.combo > 1 && (
            <span className="font-display text-lg font-bold text-amber-300 tracking-wide mt-0.5 drop-shadow-[0_2px_4px_rgba(0,0,0,0.85)]">
              {hud.combo}x COMBO
            </span>
          )}
        </div>

        {/* Bot Plate + Square Utility Controls (Top-Right) */}
        <div className="flex items-start gap-2.5">
          <div className="w-64 sm:w-80 bg-[#0a101f]/90 border border-rose-500/35 rounded-md p-3">
            <div className="flex items-baseline justify-between mb-1.5">
              <div className="flex items-baseline gap-2">
                <span
                  data-testid="bot-hp-value"
                  className="font-mono-num text-lg font-bold text-slate-50 leading-none"
                >
                  {Math.round(hud.botHp)}
                </span>
                <span className="text-[11px] font-mono-num text-slate-400">{botStance}</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="font-display text-xs font-bold tracking-wider text-rose-300">
                  SECUTOR
                </span>
                <svg viewBox="0 0 24 24" className="w-4 h-4 shrink-0" aria-hidden="true">
                  <path d="M12 2L20 7V15L12 22L4 15V7L12 2Z" fill="#4c0519" stroke="#f43f5e" strokeWidth="2" />
                  <path d="M8 9L16 15M16 9L8 15" stroke="#fda4af" strokeWidth="2" />
                </svg>
              </div>
            </div>

            <div className="relative h-3 w-full bg-slate-950 border border-slate-800 rounded-xs overflow-hidden">
              <div
                className="absolute inset-y-0 right-0 bg-amber-400/70 transition-none"
                style={{ width: `${Math.max(0, Math.min(100, hud.botGhostHp))}%` }}
              />
              <div
                className="absolute inset-y-0 right-0 bg-rose-500"
                style={{ width: `${Math.max(0, Math.min(100, hud.botHp))}%` }}
              />
            </div>

            <div className="mt-1.5 h-1.5 w-full bg-slate-950 rounded-xs overflow-hidden">
              <div
                className="h-full bg-rose-400/80 ml-auto"
                style={{ width: `${Math.max(0, Math.min(100, hud.botStamina))}%` }}
              />
            </div>
          </div>

          {/* Utility Icon Buttons */}
          <div className="flex flex-col sm:flex-row gap-1.5 pointer-events-auto">
            <button
              type="button"
              tabIndex={-1}
              aria-label={muted ? 'Unmute audio (M)' : 'Mute audio (M)'}
              title={muted ? 'Unmute [M]' : 'Mute [M]'}
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleMute();
              }}
              className="w-9 h-9 rounded-md bg-[#0a101f]/90 border border-slate-700 hover:border-cyan-400 flex items-center justify-center text-slate-200 cursor-pointer"
            >
              <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2">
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
              className="w-9 h-9 rounded-md bg-[#0a101f]/90 border border-slate-700 hover:border-cyan-400 flex items-center justify-center text-slate-200 cursor-pointer"
            >
              <svg viewBox="0 0 24 24" className="w-4 h-4" fill="currentColor">
                <rect x="6" y="5" width="4" height="14" rx="1" />
                <rect x="14" y="5" width="4" height="14" rx="1" />
              </svg>
            </button>

            <button
              type="button"
              tabIndex={-1}
              aria-label="Restart duel (R)"
              title="Restart [R]"
              onClick={(e) => {
                e.currentTarget.blur();
                onRestart();
              }}
              className="w-9 h-9 rounded-md bg-[#0a101f]/90 border border-slate-700 hover:border-cyan-400 flex items-center justify-center text-slate-200 cursor-pointer"
            >
              <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M3 12a9 9 0 109-9 9.75 9.75 0 00-6.74 2.74L3 8" />
                <path d="M3 3v5h5" />
              </svg>
            </button>
          </div>
        </div>
      </div>

      {/* Transient Combat Callouts (Non-blocking, Upper-Center) */}
      <div className="fixed top-24 left-1/2 -translate-x-1/2 flex flex-col items-center gap-1 pointer-events-none">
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

      {/* Bottom Row: Optional Compact CV PiP Monitor + Flat Control Reference */}
      <div className="flex items-end justify-between w-full">
        {visionEnabled ? (
          <div className="relative w-44 h-32 rounded-md overflow-hidden border border-cyan-500/50 bg-[#0a101f]/95 pointer-events-auto">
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
            <div className="absolute bottom-1.5 left-1.5 right-1.5 bg-slate-950/90 px-2 py-1 rounded-xs text-[11px] font-mono-num text-center text-cyan-300 truncate">
              {visionStatus.statusText} · {visionStatus.moveLabel}
            </div>
          </div>
        ) : (
          <div />
        )}

        <div className="text-[11px] text-amber-100 bg-[#140d07]/80 px-3 py-1 rounded-md tracking-wide">
          1–4 Senjata · A / D Move · Shift Dash · Space / Click Strike · E / Right-Click Parry · P Pause
        </div>
      </div>
    </div>
  );
};
