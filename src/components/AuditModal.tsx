import React, { useState } from 'react';

interface AuditModalProps {
  onClose: () => void;
}

const POSTER_SRC = '/src/assets/images/colosseum_game_poster_1795782262839.jpg';

export const AuditModal: React.FC<AuditModalProps> = ({ onClose }) => {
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
              AETHER BLADE: ROME 80 AD
            </h2>
            <p className="text-xs text-amber-300/80 mt-1">
              Poster Resmi, Deskripsi Permainan &amp; Audit Sinkronisasi 3D
            </p>
          </div>

          <div className="flex items-center gap-2">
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
                  src={POSTER_SRC}
                  alt="Poster resmi game Aether Blade: Rome 80 AD di Colosseum"
                  referrerPolicy="no-referrer"
                  className="w-full h-auto block object-cover"
                />
              </div>
              <a
                href={POSTER_SRC}
                download="aether-blade-rome-80ad-poster.jpg"
                className="w-full py-2 px-3 rounded-md bg-amber-500 hover:bg-amber-400 text-stone-950 text-xs font-bold text-center transition-colors"
              >
                Download Poster (JPG)
              </a>
            </div>

            <div className="space-y-4 text-sm leading-relaxed text-amber-100/90">
              <div>
                <p className="text-xs font-mono-num tracking-widest text-amber-400 uppercase mb-1">
                  Darah, Pasir &amp; Kejayaan Abad Pertama
                </p>
                <p>
                  <strong>Aether Blade: Rome 80 AD</strong> adalah game duel pedang gladiator 3D
                  berlatar rekonstruksi bersejarah <strong>Colosseum Romawi tahun 80 Masehi</strong>.
                  Bertarunglah sebagai <strong>Murmillo</strong> berjambul biru menghadapi{' '}
                  <strong>Secutor</strong> di atas pasir <em>harena</em> yang disinari cahaya sore
                  keemasan, disaksikan puluhan ribu warga Romawi yang bersorak serta dikawal formasi
                  legiun Romawi berbaju zirah <em>lorica segmentata</em> dan pembawa panji elang
                  emas <em>Aquila</em>.
                </p>
              </div>

              <div className="border-t border-amber-900/50 pt-3">
                <h3 className="font-display text-sm font-bold text-amber-300 mb-2">
                  Fitur Utama
                </h3>
                <ul className="space-y-1.5 list-disc pl-5 text-xs sm:text-sm text-amber-100/85">
                  <li>
                    <strong>Pertarungan Zero-Delay:</strong> Setiap tebasan <em>gladius</em>{' '}
                    mengikuti fase <code className="text-amber-300">WINDUP → ACTIVE → RECOVERY</code>{' '}
                    sehingga tumbukan bilah, percikan api, dan suara benturan terjadi tepat saat
                    pedang mengenai lawan.
                  </li>
                  <li>
                    <strong>Kontrol Kamera &amp; Lengan Real-Time (Webcam CV):</strong> Maju mendekati
                    kamera atau condongkan badan ke depan agar karakter ikut maju (dan mundur saat
                    menjauh/ke kiri), angkat tangan untuk mengangkat perisai <em>scutum</em>, dan
                    ayunkan lengan untuk menebas dengan pedang.
                  </li>
                  <li>
                    <strong>Tangkisan &amp; Perfect Parry:</strong> Mengangkat perisai tepat waktu
                    mematahkan serangan lawan, memicu <em>stun</em>, dan membuka celah serangan balik.
                  </li>
                </ul>
              </div>

              <div className="border-t border-amber-900/50 pt-3 text-xs text-amber-200/80">
                <strong>Kontrol Keyboard &amp; Mouse:</strong>{' '}
                <span className="font-mono-num">A / D</span> Maju-Mundur ·{' '}
                <span className="font-mono-num">Shift</span> Dash ·{' '}
                <span className="font-mono-num">Space / Klik Kiri</span> Tebas ·{' '}
                <span className="font-mono-num">E / Klik Kanan</span> Perisai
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
                2. How This Build Fixes Hit Synchronization
              </h3>
              <ul className="space-y-2 text-amber-100/85 list-disc pl-5">
                <li>
                  <strong>Phase-Locked Hitboxes:</strong> Every strike runs through deterministic{' '}
                  <code className="text-amber-300">WINDUP (85ms) → ACTIVE (100ms) → RECOVERY (175ms)</code>{' '}
                  phases so damage, sparks, and audio fire at the exact frame the blade connects.
                </li>
                <li>
                  <strong>Parallel Lite Vision Pipeline:</strong> Uses{' '}
                  <code className="text-amber-300">modelComplexity: 0</code>, parallel{' '}
                  <code className="text-amber-300">Promise.all</code> inference for Hands + Pose,
                  raised-hand shield detection, and velocity-based arm swing strikes.
                </li>
              </ul>
            </section>

            <section>
              <h3 className="font-display text-base font-bold text-emerald-400 mb-2">
                3. 80 AD Colosseum 3D Upgrades
              </h3>
              <ul className="space-y-2 text-amber-100/85 list-disc pl-5">
                <li>
                  <strong>Historical Gladiators &amp; Legionaries:</strong> Articulated Murmillo
                  and Secutor rigs with bronze helmets, <em>gladius</em> swords, curved{' '}
                  <em>scutum</em> shields, flanked by organized Roman legionaries and Aquila eagle
                  bearers.
                </li>
                <li>
                  <strong>Flavian Amphitheatre Reconstruction:</strong> 3-tier travertine arches,
                  vaulted portals, ~720 instanced cheering spectators, golden afternoon light, and
                  floating dust motes.
                </li>
              </ul>
            </section>
          </div>
        )}
      </div>
    </div>
  );
};
