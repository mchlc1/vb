import React, { useState } from 'react';
import posterImg from '../assets/images/colosseum_game_poster_1795782262839.jpg';

interface AuditModalProps {
  onClose: () => void;
  onOpenGuideBook?: () => void;
}

export const AuditModal: React.FC<AuditModalProps> = ({ onClose, onOpenGuideBook }) => {
  const [activeTab, setActiveTab] = useState<'poster' | 'audit'>('poster');

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="audit-modal-title"
      className="fixed inset-0 z-30 flex items-center justify-center bg-black/80 p-4"
    >
      <div className="w-full max-w-3xl max-h-[90vh] overflow-y-auto bg-[#120c07] border border-amber-900/60 rounded-lg p-6 md:p-8 text-amber-50">
        <div className="flex flex-wrap items-start justify-between gap-4 mb-5">
          <div>
            <h2 id="audit-modal-title" className="font-display text-2xl font-bold text-amber-50">
              AETHER BLADE · TIGA ERA
            </h2>
            <p className="text-xs text-amber-300/80 mt-1">
              Poster Resmi, Deskripsi Permainan &amp; Audit Sinkronisasi 3D + CV V3
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div role="tablist" aria-label="Info sections" className="flex rounded-md border border-amber-900/70 bg-[#1c120a] p-0.5">
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'poster'}
                onClick={() => setActiveTab('poster')}
                className={`px-3 py-1.5 rounded text-xs font-semibold transition-colors cursor-pointer ${
                  activeTab === 'poster'
                    ? 'bg-amber-500 text-stone-950'
                    : 'text-amber-200 hover:text-amber-50'
                }`}
              >
                Poster &amp; Deskripsi
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'audit'}
                onClick={() => setActiveTab('audit')}
                className={`px-3 py-1.5 rounded text-xs font-semibold transition-colors cursor-pointer ${
                  activeTab === 'audit'
                    ? 'bg-amber-500 text-stone-950'
                    : 'text-amber-200 hover:text-amber-50'
                }`}
              >
                Delay &amp; 3D Audit
              </button>
            </div>

            {onOpenGuideBook && (
              <button
                type="button"
                data-testid="audit-to-guidebook-btn"
                onClick={onOpenGuideBook}
                className="px-3 py-1.5 rounded-md border border-amber-500/70 bg-[#27180c] hover:border-amber-300 text-xs font-semibold text-amber-200 cursor-pointer transition-colors"
              >
                Guide Book →
              </button>
            )}

            <button
              type="button"
              onClick={onClose}
              aria-label="Close modal"
              className="px-3 py-1.5 rounded-md border border-amber-900/70 hover:border-amber-400 text-xs font-semibold text-amber-100 cursor-pointer"
            >
              Close
            </button>
          </div>
        </div>

        {activeTab === 'poster' ? (
          <div className="grid grid-cols-1 md:grid-cols-[260px_1fr] gap-6 items-start">
            <div className="flex flex-col gap-2.5">
              <div className="overflow-hidden rounded-md border border-amber-800/70 bg-[#1a1109]">
                <img
                  src={posterImg}
                  alt="Poster resmi game Aether Blade di Colosseum Roma 80 M"
                  referrerPolicy="no-referrer"
                  className="w-full h-auto block object-cover"
                />
              </div>
              <a
                href={posterImg}
                download="aether-blade-poster.jpg"
                className="w-full py-2 px-3 rounded-md bg-amber-500 hover:bg-amber-400 text-stone-950 text-xs font-bold text-center transition-colors"
              >
                Download Poster (JPG)
              </a>
              {onOpenGuideBook && (
                <button
                  type="button"
                  onClick={onOpenGuideBook}
                  className="w-full py-2 px-3 rounded-md border border-amber-500/65 bg-[#1e130a] hover:border-amber-300 text-amber-200 text-xs font-bold text-center cursor-pointer transition-colors"
                >
                  Baca Guide Book Lengkap →
                </button>
              )}
            </div>

            <div className="space-y-4 text-sm leading-relaxed text-amber-100/90">
              <div>
                <p className="text-xs font-mono-num tracking-widest text-amber-400 uppercase mb-1">
                  Roma 80 M · Jawa Majapahit · Jepang Sengoku
                </p>
                <p>
                  <strong>Aether Blade</strong> adalah simulasi duel pedang 1v1 biomekanik 3D dengan
                  sudut pandang <strong>FPP &amp; 3PP</strong>. Bertarunglah melintasi rekonstruksi{' '}
                  <strong>Colosseum Roma 80 M</strong>, <strong>Kotaraja &amp; Desa Majapahit</strong>,
                  hingga <strong>Hutan Bambu Sengoku</strong> menjelang senja dengan 10 karakter dan
                  10 senjata historis.
                </p>
              </div>

              <div className="border-t border-amber-900/50 pt-3">
                <h3 className="font-display text-sm font-bold text-amber-300 mb-2">
                  Fitur Utama
                </h3>
                <ul className="space-y-1.5 list-disc pl-5 text-xs sm:text-sm text-amber-100/85">
                  <li>
                    <strong>Pertarungan Biomekanik Zero-Delay:</strong> Tebasan horizontal, vertikal,
                    diagonal, dan tusukan <code className="text-amber-300">WINDUP → ACTIVE → RECOVERY</code>{' '}
                    dengan percikan adu pedang 3D, feint cancel, sidestep 2D, dan torso evade slip.
                  </li>
                  <li>
                    <strong>Computer Vision V3 (Dual-Hand + Pose):</strong> Deteksi tebasan berarah
                    Atas/Tengah/Bawah, tusukan Z-depth ke kamera, guard telapak dua tangan, elak
                    miring bahu, kalibrasi pose netral, serta filter pelacakan adaptif.
                  </li>
                  <li>
                    <strong>Online PvP, Latihan Gerakan &amp; Progresi:</strong> Room multiplayer
                    real-time, 19 gerakan referensi FPP/3PP, Leveling, Weapon Mastery, dan Ranking ELO.
                  </li>
                </ul>
              </div>

              <div className="border-t border-amber-900/50 pt-3 text-xs text-amber-200/80">
                <strong>Kontrol Cepat:</strong>{' '}
                <span className="font-mono-num">A/D</span> Maju-Mundur ·{' '}
                <span className="font-mono-num">Z/X</span> Step ·{' '}
                <span className="font-mono-num">G</span> Elak ·{' '}
                <span className="font-mono-num">W/S</span> Arah ·{' '}
                <span className="font-mono-num">Space/T</span> Tebas/Tusuk ·{' '}
                <span className="font-mono-num">E</span> Parry
              </div>
            </div>
          </div>
        ) : (
          <div className="space-y-5 text-sm leading-relaxed">
            <section className="border-b border-amber-900/50 pb-4">
              <h3 className="font-display text-base font-bold text-amber-400 mb-2">
                1. Why Movement &amp; Hits Felt Delayed / Desynchronized
              </h3>
              <ul className="space-y-2 text-amber-100/85 list-disc pl-5">
                <li>
                  <strong>Premature Hit at t = 0ms vs. Lagging Arm Lerp:</strong> The original{' '}
                  <code className="text-amber-300">triggerPlayerAttack()</code> subtracted HP and
                  played <code className="text-amber-300">sfx.hit()</code> immediately on frame 0,
                  while the sword arm used a frame-rate-dependent{' '}
                  <code className="text-amber-300">* 0.15</code> lerp that took ~250ms to swing down.
                </li>
                <li>
                  <strong>Sequential MediaPipe Blocking:</strong> Running{' '}
                  <code className="text-amber-300">await hands.send()</code> followed sequentially by{' '}
                  <code className="text-amber-300">await pose.send()</code> at complexity 1 added
                  100–180ms of vision lag per frame.
                </li>
                <li>
                  <strong>OS Key-Repeat Delay on Movement:</strong> Reading{' '}
                  <code className="text-amber-300">keydown</code> events directly caused a ~400ms
                  stutter before continuous stepping began.
                </li>
              </ul>
            </section>

            <section className="border-b border-amber-900/50 pb-4">
              <h3 className="font-display text-base font-bold text-amber-300 mb-2">
                2. How This Build Fixes Synchronization &amp; CV V3
              </h3>
              <ul className="space-y-2 text-amber-100/85 list-disc pl-5">
                <li>
                  <strong>Phase-Locked Biomechanical Hitboxes:</strong> Every strike runs through
                  deterministic <code className="text-amber-300">WINDUP → ACTIVE → RECOVERY</code>{' '}
                  phases with ankle/wrist articulation, FPP blade inertia, and synchronized spark
                  bursts on sword clash and parry.
                </li>
                <li>
                  <strong>Parallel Lite Vision Pipeline V3:</strong> Uses{' '}
                  <code className="text-amber-300">modelComplexity: 0</code>, dual-hand detection,
                  One-Euro velocity-adaptive landmark smoothing, directional strike &amp; Z-thrust
                  classification, and shoulder-tilt torso slip evade.
                </li>
              </ul>
            </section>

            <section>
              <h3 className="font-display text-base font-bold text-emerald-400 mb-2">
                3. Multi-Era 3D Optimization
              </h3>
              <ul className="space-y-2 text-amber-100/85 list-disc pl-5">
                <li>
                  <strong>Instanced &amp; Pooled Rendering:</strong> Instanced spectators, bamboo
                  groves, pooled sparks &amp; shockwave rings, plus live quality scaling and FPS
                  telemetry.
                </li>
              </ul>
            </section>
          </div>
        )}
      </div>
    </div>
  );
};
