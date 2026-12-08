import React, { useState } from 'react';
import { type VisionStateSnapshot } from '../game/visionInput';

interface VisionCalibrationPanelProps {
  visionStatus: VisionStateSnapshot;
  onRecalibrate: () => void;
  onChangeSensitivity: (sensitivity: number) => void;
  onClose?: () => void;
}

const SENSITIVITY_PRESETS: Array<{ label: string; value: number; id: string }> = [
  { id: 'strict', label: 'Ketat', value: 0.75 },
  { id: 'normal', label: 'Normal', value: 1.0 },
  { id: 'sensitive', label: 'Sensitif', value: 1.3 },
];

function formatDir(dir: 'high' | 'mid' | 'low'): string {
  if (dir === 'high') return 'ATAS';
  if (dir === 'low') return 'BAWAH';
  return 'TENGAH';
}

function formatPattern(pattern: 'horizontal' | 'vertical' | 'diagonal' | 'thrust'): string {
  if (pattern === 'thrust') return 'TUSUK';
  if (pattern === 'vertical') return 'VERTIKAL';
  if (pattern === 'diagonal') return 'DIAGONAL';
  return 'TEBAS';
}

export const VisionCalibrationPanel: React.FC<VisionCalibrationPanelProps> = ({
  visionStatus,
  onRecalibrate,
  onChangeSensitivity,
  onClose,
}) => {
  const [showTips, setShowTips] = useState(false);
  const {
    calibration,
    trackingConfidence,
    handConfidence,
    poseConfidence,
    visionFps,
    detectedDirection,
    detectedPattern,
    guardDirection,
    strafeDir,
    gestureState,
    shoulderCenterX,
  } = visionStatus;

  const totalPct = Math.round(trackingConfidence * 100);
  const handPct = Math.round(handConfidence * 100);
  const posePct = Math.round(poseConfidence * 100);
  const calPct = Math.round(calibration.progress * 100);

  // Mirror X coordinates so left on panel corresponds to user's visual left in self-view
  const targetMarkerPct = Math.max(8, Math.min(92, (1 - calibration.neutralCenterX) * 100));
  const liveMarkerPct = Math.max(8, Math.min(92, (1 - shoulderCenterX) * 100));

  const stateBadgeClass =
    gestureState === 'STRIKE'
      ? 'bg-rose-500/25 border-rose-400 text-rose-200'
      : gestureState === 'GUARD'
      ? 'bg-cyan-500/25 border-cyan-400 text-cyan-200'
      : gestureState === 'COOLDOWN'
      ? 'bg-amber-500/25 border-amber-400 text-amber-200'
      : 'bg-slate-800/80 border-slate-600 text-slate-300';

  return (
    <div
      data-testid="vision-calibration-panel"
      className="w-80 rounded-md border border-cyan-500/45 bg-[#0a101f]/95 p-3 text-slate-100 shadow-lg pointer-events-auto"
    >
      <div className="flex items-center justify-between gap-2 mb-2">
        <div className="flex items-center gap-1.5">
          <span className="font-display text-[11px] font-bold tracking-wider text-cyan-300 uppercase">
            Kalibrasi CV V3
          </span>
          <span
            data-testid="cv-gesture-state"
            className={`px-1.5 py-0.5 rounded border text-[9px] font-mono-num font-bold ${stateBadgeClass}`}
          >
            {gestureState}
          </span>
          {visionFps > 0 && (
            <span className="text-[9px] font-mono-num text-emerald-300">{visionFps} FPS</span>
          )}
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              setShowTips((v) => !v);
            }}
            className="text-[9px] font-mono-num px-1.5 py-0.5 rounded border border-slate-700 text-amber-200 hover:border-amber-400 cursor-pointer"
          >
            {showTips ? 'Tutup' : 'Gestur?'}
          </button>
          {onClose && (
            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                onClose();
              }}
              className="text-[11px] font-mono-num text-slate-400 hover:text-slate-100 px-1 cursor-pointer"
              aria-label="Tutup panel kalibrasi"
            >
              ✕
            </button>
          )}
        </div>
      </div>

      {/* Tracking Confidence Breakdown */}
      <div className="space-y-1.5 mb-2.5">
        <div className="flex items-center justify-between text-[10px] font-mono-num">
          <span className="text-slate-300">Akurasi Pelacakan</span>
          <span
            data-testid="cv-confidence-value"
            className={
              totalPct >= 70 ? 'text-emerald-300 font-bold' : totalPct >= 45 ? 'text-amber-300' : 'text-rose-300'
            }
          >
            {totalPct}%
          </span>
        </div>
        <div className="h-1.5 w-full rounded-xs bg-slate-900 overflow-hidden">
          <div
            className={`h-full transition-all duration-150 ${
              totalPct >= 70 ? 'bg-emerald-400' : totalPct >= 45 ? 'bg-amber-400' : 'bg-rose-400'
            }`}
            style={{ width: `${totalPct}%` }}
          />
        </div>
        <div className="grid grid-cols-2 gap-2 text-[9px] font-mono-num text-slate-400">
          <div className="flex items-center justify-between bg-slate-900/75 px-1.5 py-0.5 rounded-xs">
            <span>Tangan (2-Arm)</span>
            <span className="text-cyan-300">{handPct}%</span>
          </div>
          <div className="flex items-center justify-between bg-slate-900/75 px-1.5 py-0.5 rounded-xs">
            <span>Tubuh &amp; Bahu</span>
            <span className="text-amber-300">{posePct}%</span>
          </div>
        </div>
      </div>

      {/* Biomechanical Gesture Vector Readout */}
      <div className="grid grid-cols-3 gap-1.5 mb-2.5 text-[9px] font-mono-num">
        <div className="bg-slate-900/85 border border-slate-800 rounded-xs px-1.5 py-1">
          <div className="text-slate-400">Arah/Pola</div>
          <div className="text-amber-300 font-bold truncate">
            {formatPattern(detectedPattern)} · {formatDir(detectedDirection)}
          </div>
        </div>
        <div className="bg-slate-900/85 border border-slate-800 rounded-xs px-1.5 py-1">
          <div className="text-slate-400">Zona Guard</div>
          <div className="text-cyan-300 font-bold truncate">
            {visionStatus.isShieldRaised ? `AKTIF ${formatDir(guardDirection)}` : formatDir(guardDirection)}
          </div>
        </div>
        <div className="bg-slate-900/85 border border-slate-800 rounded-xs px-1.5 py-1">
          <div className="text-slate-400">Elak/Step</div>
          <div className="text-emerald-300 font-bold truncate">
            {Math.abs(strafeDir) > 0.25 ? (strafeDir < 0 ? 'KIRI' : 'KANAN') : 'NETRAL'}
          </div>
        </div>
      </div>

      {/* Lateral Center Alignment & Calibration Progress */}
      <div className="mb-2.5">
        <div className="flex items-center justify-between text-[10px] font-mono-num mb-1">
          <span className="text-slate-300">
            {calibration.calibrated ? 'Pose Netral Terkalibrasi' : `Kalibrasi Pose Netral ${calPct}%`}
          </span>
          <span className="text-cyan-300">{visionStatus.moveLabel}</span>
        </div>
        <div className="relative h-3 w-full rounded-xs bg-slate-950 border border-slate-800 overflow-hidden">
          <div
            className="absolute inset-y-0 bg-cyan-500/20 border-x border-cyan-400/50"
            style={{ left: `${Math.max(0, targetMarkerPct - 8)}%`, width: '16%' }}
          />
          <div
            className="absolute inset-y-0 w-0.5 bg-cyan-300/80"
            style={{ left: `${targetMarkerPct}%` }}
          />
          <div
            className={`absolute top-0.5 w-2 h-2 -ml-1 rounded-full ${
              visionStatus.tiltMoveDir === 0 ? 'bg-emerald-300' : 'bg-amber-300'
            }`}
            style={{ left: `${liveMarkerPct}%` }}
          />
        </div>
      </div>

      {showTips && (
        <div className="mb-2.5 p-2 rounded border border-amber-500/35 bg-[#120d08] text-[10px] text-amber-100/90 space-y-1 leading-snug">
          <div><strong className="text-amber-300">Ayun Lengan:</strong> Samping = Tebas, Turun = Vertikal, Miring = Diagonal</div>
          <div><strong className="text-amber-300">Dorong ke Kamera:</strong> Tusuk (Thrust) cepat ke depan</div>
          <div><strong className="text-cyan-300">Buka Telapak / Angkat Lengan:</strong> Guard Atas/Tengah/Bawah</div>
          <div><strong className="text-emerald-300">Miringkan Bahu / Geser:</strong> Sidestep &amp; Torso Evade Slip</div>
        </div>
      )}

      {/* Swing Sensitivity Selector & Recalibrate Trigger */}
      <div className="flex items-center justify-between gap-1.5">
        <div className="flex items-center gap-1" role="group" aria-label="Sensitivitas ayunan">
          {SENSITIVITY_PRESETS.map((preset) => {
            const active = Math.abs(calibration.swingSensitivity - preset.value) < 0.08;
            return (
              <button
                key={preset.id}
                type="button"
                tabIndex={-1}
                data-testid={`cv-sens-${preset.id}`}
                onClick={(e) => {
                  e.currentTarget.blur();
                  onChangeSensitivity(preset.value);
                }}
                className={`px-2 py-1 rounded text-[10px] font-mono-num border cursor-pointer transition-colors ${
                  active
                    ? 'bg-cyan-500/25 border-cyan-400 text-cyan-200 font-semibold'
                    : 'bg-slate-900 border-slate-700 text-slate-300 hover:border-cyan-400/60'
                }`}
              >
                {preset.label}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          tabIndex={-1}
          data-testid="cv-recalibrate-btn"
          onClick={(e) => {
            e.currentTarget.blur();
            onRecalibrate();
          }}
          className="px-2.5 py-1 rounded text-[10px] font-mono-num font-semibold bg-amber-500/20 border border-amber-400/70 text-amber-200 hover:bg-amber-500/35 cursor-pointer transition-colors"
        >
          Kalibrasi Ulang
        </button>
      </div>
    </div>
  );
};
