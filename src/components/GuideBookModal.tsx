import React, { useState } from 'react';
import codexCoverImg from '../assets/images/guidebook_cover_codex_1796749196665.jpg';
import biomechanicsPlateImg from '../assets/images/guidebook_biomechanics_plate_1796749197381.jpg';
import visionGesturesImg from '../assets/images/guidebook_vision_gestures_1796749195434.jpg';
import {
  MAJAPAHIT_CHARACTER_LIST,
  ROME_CHARACTER_LIST,
  SENGOKU_CHARACTER_LIST,
} from '../game/characters';
import { LOCATION_LIST } from '../game/locations';
import {
  MAJAPAHIT_WEAPON_LIST,
  ROME_WEAPON_LIST,
  SENGOKU_WEAPON_LIST,
} from '../game/weapons';

export type GuideChapterId = 'era' | 'biomekanik' | 'vision' | 'multiplayer';

interface GuideBookModalProps {
  onClose: () => void;
  onOpenPoster?: () => void;
  initialChapter?: GuideChapterId;
}

const CHAPTERS: Array<{
  id: GuideChapterId;
  num: string;
  title: string;
  subtitle: string;
}> = [
  {
    id: 'era',
    num: '01',
    title: 'Era & Persenjataan',
    subtitle: 'Roma 80 M · Majapahit · Sengoku',
  },
  {
    id: 'biomekanik',
    num: '02',
    title: 'Biomekanik Duel',
    subtitle: 'Stance, Footwork, Parry & 4 Pola Serangan',
  },
  {
    id: 'vision',
    num: '03',
    title: 'Webcam CV V3',
    subtitle: 'Pelacakan Tubuh, Arah Tebasan & Kalibrasi',
  },
  {
    id: 'multiplayer',
    num: '04',
    title: 'PvP & Progresi',
    subtitle: 'Room Online, ELO, Level & Weapon Mastery',
  },
];

export const GuideBookModal: React.FC<GuideBookModalProps> = ({
  onClose,
  onOpenPoster,
  initialChapter = 'era',
}) => {
  const [chapter, setChapter] = useState<GuideChapterId>(initialChapter);
  const currentIdx = CHAPTERS.findIndex((c) => c.id === chapter);
  const currentMeta = CHAPTERS[currentIdx] ?? CHAPTERS[0];

  const handleStepChapter = (delta: -1 | 1) => {
    const nextIdx = (currentIdx + delta + CHAPTERS.length) % CHAPTERS.length;
    setChapter(CHAPTERS[nextIdx].id);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="guidebook-modal-title"
      data-testid="guidebook-modal"
      className="fixed inset-0 z-30 flex items-center justify-center bg-black/82 p-3 sm:p-5"
    >
      <div className="w-full max-w-5xl max-h-[92vh] flex flex-col overflow-hidden bg-[#120c07] border border-amber-800/75 rounded-lg text-amber-50">
        {/* Editorial Top Header */}
        <header className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 border-b border-amber-900/60 bg-[#191008]">
          <div>
            <div className="text-[10px] font-mono-num uppercase tracking-[0.22em] text-amber-400">
              KODEKS RESMI · AETHER BLADE MANUAL
            </div>
            <h2
              id="guidebook-modal-title"
              className="font-display text-xl sm:text-2xl font-bold tracking-tight text-amber-50 mt-0.5"
            >
              GUIDE BOOK PERTARUNGAN &amp; COMPUTER VISION
            </h2>
          </div>

          <div className="flex items-center gap-2">
            {onOpenPoster && (
              <button
                type="button"
                data-testid="guidebook-to-poster-btn"
                onClick={onOpenPoster}
                className="px-3 py-1.5 rounded-md border border-amber-600/70 bg-[#24160b] hover:border-amber-400 text-xs font-semibold text-amber-200 cursor-pointer transition-colors"
              >
                Lihat Poster
              </button>
            )}
            <button
              type="button"
              data-testid="guidebook-close-btn"
              onClick={onClose}
              aria-label="Tutup Guide Book"
              className="px-3 py-1.5 rounded-md border border-amber-900/70 hover:border-amber-400 text-xs font-semibold text-amber-100 cursor-pointer transition-colors"
            >
              Tutup
            </button>
          </div>
        </header>

        {/* Body Layout: Chapter Rail + Editorial Content */}
        <div className="flex-1 min-h-0 flex flex-col md:flex-row">
          {/* Chapter Navigation Sidebar */}
          <nav
            aria-label="Daftar bab Guide Book"
            className="md:w-64 shrink-0 border-b md:border-b-0 md:border-r border-amber-900/60 bg-[#150e08] p-3 flex md:flex-col gap-1.5 overflow-x-auto md:overflow-y-auto"
          >
            {CHAPTERS.map((ch) => {
              const active = ch.id === chapter;
              return (
                <button
                  key={ch.id}
                  type="button"
                  data-guide-chapter={ch.id}
                  aria-current={active ? 'page' : undefined}
                  onClick={() => setChapter(ch.id)}
                  className={`text-left px-3 py-2.5 rounded-md border transition-colors cursor-pointer shrink-0 md:shrink ${
                    active
                      ? 'bg-[#2a190a] border-amber-400 text-amber-50'
                      : 'bg-[#1a1109]/80 border-amber-900/50 text-amber-200/80 hover:border-amber-500/70 hover:text-amber-50'
                  }`}
                >
                  <div className="text-[10px] font-mono-num uppercase tracking-widest text-amber-400">
                    BAB {ch.num}
                  </div>
                  <div className="font-display text-sm font-bold leading-snug mt-0.5">
                    {ch.title}
                  </div>
                  <div className="hidden md:block text-[11px] text-amber-200/70 mt-0.5 leading-snug">
                    {ch.subtitle}
                  </div>
                </button>
              );
            })}

            <div className="hidden md:block mt-auto pt-3 border-t border-amber-900/50 text-[11px] text-amber-200/75 leading-relaxed">
              <div className="font-mono-num uppercase tracking-wider text-amber-400 text-[10px] mb-1">
                Tip Cepat
              </div>
              Gunakan mode <strong className="text-emerald-300">Latihan Gerakan</strong> di menu
              utama untuk melihat 19 animasi biomekanik dari sudut pandang FPP maupun 3PP.
            </div>
          </nav>

          {/* Main Reading Canvas */}
          <article className="flex-1 min-h-0 overflow-y-auto p-5 sm:p-7 space-y-6">
            <div className="border-b border-amber-900/50 pb-3 flex flex-wrap items-baseline justify-between gap-2">
              <div>
                <div className="text-[11px] font-mono-num uppercase tracking-widest text-amber-400">
                  BAB {currentMeta.num} / {CHAPTERS.length.toString().padStart(2, '0')}
                </div>
                <h3 className="font-display text-2xl font-bold text-amber-50 mt-0.5">
                  {currentMeta.title}
                </h3>
              </div>
              <span className="text-xs font-mono-num text-amber-300/80">
                {currentMeta.subtitle}
              </span>
            </div>

            {chapter === 'era' && (
              <div className="space-y-6">
                <div className="grid grid-cols-1 lg:grid-cols-[230px_1fr] gap-5 items-start">
                  <figure className="space-y-2">
                    <div className="overflow-hidden rounded-md border border-amber-700/60 bg-[#1a1109]">
                      <img
                        src={codexCoverImg}
                        alt="Ilustrasi sampul Kodeks Pedang Bersejarah Aether Blade: Gladius, Keris, dan Katana"
                        referrerPolicy="no-referrer"
                        className="w-full h-auto block object-cover"
                      />
                    </div>
                    <figcaption className="text-[11px] italic text-amber-200/70 leading-snug">
                      Fig. 1 — Kodeks Tiga Era: Gladius Romawi, Keris Majapahit, dan Katana Sengoku.
                    </figcaption>
                  </figure>

                  <div className="space-y-4 text-sm leading-relaxed text-amber-100/90 max-w-prose">
                    <p className="first-letter:text-4xl first-letter:font-display first-letter:font-bold first-letter:float-left first-letter:mr-2.5 first-letter:leading-none first-letter:text-amber-300">
                      Aether Blade mempertemukan tiga tradisi duel senjata jarak dekat paling ikonik
                      dalam sejarah dunia. Setiap arena [L] menghadirkan atmosfer 3D, karakter,
                      baju zirah, serta bilah autentik dengan jarak serang dan bobot stamina yang
                      berbeda.
                    </p>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                      {LOCATION_LIST.map((loc) => (
                        <div
                          key={loc.id}
                          className="p-3 rounded-md border border-amber-900/60 bg-[#1a1109]/85"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-display text-xs font-bold text-amber-300">
                              {loc.name}
                            </span>
                            <span className="text-[10px] font-mono-num text-amber-400">
                              [{loc.hotkey}]
                            </span>
                          </div>
                          <p className="text-xs text-amber-100/80 mt-1 leading-snug">
                            {loc.description}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Armory & Fighter Breakdown */}
                <div className="border-t border-amber-900/50 pt-4 space-y-4">
                  <h4 className="font-display text-base font-bold text-amber-300">
                    Daftar Pejuang &amp; Persenjataan (10 Karakter · 10 Senjata)
                  </h4>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
                    <div className="p-3 rounded-md border border-amber-900/55 bg-[#170f08]">
                      <div className="font-display font-bold text-amber-300 mb-2">
                        Roma 80 Masehi
                      </div>
                      <ul className="space-y-1.5 text-amber-100/85">
                        {ROME_CHARACTER_LIST.map((c, idx) => {
                          const w = ROME_WEAPON_LIST[idx];
                          return (
                            <li key={c.id} className="border-b border-amber-900/35 pb-1 last:border-0">
                              <div className="font-semibold text-amber-100">
                                {c.name} · <span className="text-amber-300">{w?.name}</span>
                              </div>
                              <div className="text-[11px] text-amber-200/70">
                                {c.perkSummary} · DMG {w?.damage} · {w?.strikeRange}m
                              </div>
                            </li>
                          );
                        })}
                      </ul>
                    </div>

                    <div className="p-3 rounded-md border border-amber-900/55 bg-[#170f08]">
                      <div className="font-display font-bold text-orange-300 mb-2">
                        Nusantara Majapahit
                      </div>
                      <ul className="space-y-1.5 text-amber-100/85">
                        {MAJAPAHIT_CHARACTER_LIST.map((c, idx) => {
                          const w = MAJAPAHIT_WEAPON_LIST[idx];
                          return (
                            <li key={c.id} className="border-b border-amber-900/35 pb-1 last:border-0">
                              <div className="font-semibold text-amber-100">
                                {c.name} · <span className="text-orange-300">{w?.name}</span>
                              </div>
                              <div className="text-[11px] text-amber-200/70">
                                {c.perkSummary} · DMG {w?.damage} · {w?.strikeRange}m
                              </div>
                            </li>
                          );
                        })}
                      </ul>
                    </div>

                    <div className="p-3 rounded-md border border-amber-900/55 bg-[#170f08]">
                      <div className="font-display font-bold text-cyan-300 mb-2">
                        Jepang Era Sengoku
                      </div>
                      <ul className="space-y-1.5 text-amber-100/85">
                        {SENGOKU_CHARACTER_LIST.map((c, idx) => {
                          const w = SENGOKU_WEAPON_LIST[idx];
                          return (
                            <li key={c.id} className="border-b border-amber-900/35 pb-1 last:border-0">
                              <div className="font-semibold text-amber-100">
                                {c.name} · <span className="text-cyan-300">{w?.name}</span>
                              </div>
                              <div className="text-[11px] text-amber-200/70">
                                {c.perkSummary} · DMG {w?.damage} · {w?.strikeRange}m
                              </div>
                            </li>
                          );
                        })}
                      </ul>
                      <p className="text-[11px] text-amber-200/70 mt-2 leading-snug">
                        Samurai bertarung tanpa perisai dengan tangkisan bilah dua tangan penuh
                        dan serangan balik mematikan.
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {chapter === 'biomekanik' && (
              <div className="space-y-5">
                <figure className="space-y-2">
                  <div className="overflow-hidden rounded-md border border-amber-700/60 bg-[#dfd3b8]">
                    <img
                      src={biomechanicsPlateImg}
                      alt="Diagram teknik biomekanik duel pedang: posisi guard, tebasan diagonal, tusukan depan, dan footwork"
                      referrerPolicy="no-referrer"
                      className="w-full max-h-[340px] object-contain mx-auto block"
                    />
                  </div>
                  <figcaption className="text-[11px] italic text-amber-200/70">
                    Fig. 2 — Pelat Biomekanik 1v1: sudut penjagaan (Atas/Tengah/Bawah), poros bahu-pinggul,
                    dan keseimbangan pusat gravitasi saat menyerang serta bertahan.
                  </figcaption>
                </figure>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
                  <div className="p-4 rounded-md border border-amber-900/60 bg-[#181009] space-y-2">
                    <h4 className="font-display text-sm font-bold text-amber-300 uppercase tracking-wide">
                      1. Gerak Kaki 2D &amp; Elak Tubuh
                    </h4>
                    <ul className="space-y-1.5 text-xs text-amber-100/85">
                      <li>
                        <strong className="font-mono-num text-amber-200">A / D (← / →):</strong>{' '}
                        Maju mendesak atau mundur menjaga jarak dengan rotasi pinggul &amp; transfer berat badan.
                      </li>
                      <li>
                        <strong className="font-mono-num text-amber-200">Z / X:</strong>{' '}
                        Langkah menyamping (sidestep) keluar dari garis tusukan lurus lawan.
                      </li>
                      <li>
                        <strong className="font-mono-num text-cyan-300">G:</strong>{' '}
                        <em>Torso Evade Slip</em> — memiringkan tubuh sekejap untuk menghindari serangan dengan biaya stamina kecil.
                      </li>
                      <li>
                        <strong className="font-mono-num text-amber-200">Shift / K:</strong>{' '}
                        <em>Dash Step</em> cepat untuk menutup jarak atau keluar dari jangkauan.
                      </li>
                    </ul>
                  </div>

                  <div className="p-4 rounded-md border border-amber-900/60 bg-[#181009] space-y-2">
                    <h4 className="font-display text-sm font-bold text-rose-300 uppercase tracking-wide">
                      2. Serangan Berarah, Tipuan &amp; Parry
                    </h4>
                    <ul className="space-y-1.5 text-xs text-amber-100/85">
                      <li>
                        <strong className="font-mono-num text-amber-200">W / S + Serang:</strong>{' '}
                        Pilih arah tinggi (<strong>ATAS</strong>), sejajar (<strong>TENGAH</strong>), atau rendah (<strong>BAWAH</strong>).
                      </li>
                      <li>
                        <strong className="font-mono-num text-amber-200">Space / Klik Kiri · T:</strong>{' '}
                        Serangan cepat (<code className="text-amber-300">WINDUP → ACTIVE → RECOVERY</code>) atau tusukan lurus (<strong className="font-mono-num">T</strong>).
                      </li>
                      <li>
                        <strong className="font-mono-num text-amber-200">F / Q · C:</strong>{' '}
                        Serangan Berat penembus blok, atau <strong className="font-mono-num">C</strong> untuk <em>Feint</em> membatalkan ayunan.
                      </li>
                      <li>
                        <strong className="font-mono-num text-cyan-300">E / Klik Kanan:</strong>{' '}
                        Tahan untuk Guard; angkat tepat sebelum benturan untuk <strong>Perfect Parry</strong> + percikan api!
                      </li>
                    </ul>
                  </div>
                </div>
              </div>
            )}

            {chapter === 'vision' && (
              <div className="space-y-5">
                <figure className="space-y-2">
                  <div className="overflow-hidden rounded-md border border-cyan-700/50 bg-[#17212b]">
                    <img
                      src={visionGesturesImg}
                      alt="Diagram gestur webcam Computer Vision V3: telapak tangan guard, arah ayunan pedang, tusukan maju, dan elak bahu"
                      referrerPolicy="no-referrer"
                      className="w-full max-h-[340px] object-contain mx-auto block"
                    />
                  </div>
                  <figcaption className="text-[11px] italic text-cyan-200/75">
                    Fig. 3 — Panduan Computer Vision V3: deteksi dua tangan, vektor arah tebasan,
                    tusukan kedalaman Z, dan zona guard Atas / Tengah / Bawah.
                  </figcaption>
                </figure>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs leading-relaxed">
                  <div className="p-4 rounded-md border border-cyan-900/60 bg-[#0d1624] space-y-2">
                    <h4 className="font-display text-sm font-bold text-cyan-300">
                      Kamera &amp; Kalibrasi Pose Netral
                    </h4>
                    <ul className="space-y-1.5 text-slate-200/90">
                      <li>
                        <strong>1. Posisi Ideal:</strong> Duduk atau berdiri 70–120 cm dari webcam
                        dengan cahaya menghadap wajah/dada (hindari cahaya latar belakang terik).
                      </li>
                      <li>
                        <strong>2. Kalibrasi Otomatis:</strong> Setelah hitung mundur duel dimulai,
                        berdiri tegak 1 detik hingga indikator PiP menulis <em>Siap Bertarung</em>.
                      </li>
                      <li>
                        <strong>3. Sensitivitas &amp; FPS:</strong> Klik tombol <strong>Kalibrasi</strong>{' '}
                        di jendela kamera PiP untuk memilih mode <em>Ketat</em>, <em>Normal</em>, atau{' '}
                        <em>Sensitif</em> serta memantau vektor arah serang langsung.
                      </li>
                    </ul>
                  </div>

                  <div className="p-4 rounded-md border border-cyan-900/60 bg-[#0d1624] space-y-2">
                    <h4 className="font-display text-sm font-bold text-amber-300">
                      Kamus Gestur Tubuh &amp; Lengan V3
                    </h4>
                    <ul className="space-y-1.5 text-slate-200/90">
                      <li>
                        <strong className="text-amber-300">Tebas Berarah:</strong> Ayunkan lengan
                        di atas bahu (<em>Atas</em>), sejajar dada (<em>Tengah</em>), atau bawah
                        pinggang (<em>Bawah</em>). Pola otomatis terdeteksi: Tebas / Vertikal / Diagonal.
                      </li>
                      <li>
                        <strong className="text-amber-300">Tusuk (Z-Depth):</strong> Dorong kepalan
                        lurus cepat ke arah lensa webcam untuk memicu tusukan presisi.
                      </li>
                      <li>
                        <strong className="text-cyan-300">Guard Dua Tangan:</strong> Buka 5 jari
                        atau angkat lengan kiri/kanan tenang setinggi kepala/dada/pinggang.
                      </li>
                      <li>
                        <strong className="text-emerald-300">Maju, Mundur &amp; Elak:</strong>{' '}
                        Condongkan badan ke depan/belakang untuk langkah, dan miringkan bahu tajam
                        kiri/kanan untuk <em>Sidestep</em> atau <em>Torso Evade</em>.
                      </li>
                    </ul>
                  </div>
                </div>
              </div>
            )}

            {chapter === 'multiplayer' && (
              <div className="space-y-5 text-sm leading-relaxed text-amber-100/90">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="p-4 rounded-md border border-cyan-900/60 bg-[#0c1420] space-y-2.5">
                    <h4 className="font-display text-base font-bold text-cyan-300">
                      Duel Online 1v1 (WebSocket &amp; P2P)
                    </h4>
                    <p className="text-xs text-slate-200/85 leading-relaxed">
                      Pilih tab <strong>Online PvP</strong> di menu utama untuk membuat room pribadi
                      dengan kode 4 karakter, bergabung ke lobi publik, atau menekan{' '}
                      <strong>Quick Match</strong>. Simulasi pertarungan berjalan deterministik di
                      host/server untuk mencegah kecurangan damage, lengkap dengan prediksi lokal dan
                      interpolasi lawan yang mulus.
                    </p>
                    <div className="text-xs text-cyan-200/90 border-t border-cyan-900/50 pt-2">
                      <strong>Tips Jaringan:</strong> Kedua pemain bisa memilih lokasi/karakter berbeda
                      di lobi; tekan <strong>Siap</strong> untuk langsung masuk ke arena bersama.
                    </div>
                  </div>

                  <div className="p-4 rounded-md border border-amber-900/60 bg-[#181009] space-y-2.5">
                    <h4 className="font-display text-base font-bold text-amber-300">
                      Progresi, ELO Ranking &amp; Pengaturan Grafis
                    </h4>
                    <p className="text-xs text-amber-100/85 leading-relaxed">
                      Setiap duel Solo maupun Online menambah <strong>XP Pemain</strong>, tingkat{' '}
                      <strong>Weapon Mastery</strong> pada senjata yang digunakan, catatan riwayat
                      pertandingan, serta peringkat <strong>ELO Leaderboard</strong> (dari Perunggu
                      hingga Grandmaster). Klik lencana level di pojok kiri atas untuk membuka profil.
                    </p>
                    <div className="text-xs text-amber-200/85 border-t border-amber-900/50 pt-2">
                      <strong>Optimasi Performa:</strong> Gunakan pemilih grafis{' '}
                      <span className="font-mono-num">Rendah / Sedang / Tinggi</span> serta pantau
                      FPS &amp; sudut pandang <span className="font-mono-num">FPP / 3PP [V]</span>{' '}
                      kapan saja di HUD kanan atas.
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Footer Chapter Stepper */}
            <footer className="pt-4 border-t border-amber-900/50 flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => handleStepChapter(-1)}
                className="px-3 py-1.5 rounded-md border border-amber-800/70 bg-[#1a1109] hover:border-amber-400 text-xs font-semibold text-amber-100 cursor-pointer transition-colors"
              >
                ← Bab Sebelumnya
              </button>
              <span className="text-[11px] font-mono-num text-amber-300/75">
                {currentIdx + 1} / {CHAPTERS.length}
              </span>
              <button
                type="button"
                onClick={() => handleStepChapter(1)}
                className="px-3 py-1.5 rounded-md bg-amber-500 hover:bg-amber-400 text-stone-950 text-xs font-bold cursor-pointer transition-colors"
              >
                Bab Berikutnya →
              </button>
            </footer>
          </article>
        </div>
      </div>
    </div>
  );
};
