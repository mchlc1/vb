import {
  isMajapahitLocation,
  isSengokuLocation,
  type LocationEra,
  type LocationId,
} from './locations.ts';
import { type WeaponId } from './weapons.ts';

export type CharacterId =
  | 'murmillo'
  | 'thraex'
  | 'retiarius'
  | 'hoplomachus'
  | 'jawa_pengembara'
  | 'jawa_prajurit'
  | 'jawa_pandai'
  | 'jawa_pengawal'
  | 'samurai_ronin'
  | 'samurai_guardian';

export interface CharacterSpec {
  id: CharacterId;
  era: LocationEra;
  name: string;
  titleLabel: string;
  perkSummary: string;
  defaultWeapon: WeaponId;
  maxHp: number;
  moveSpeedMult: number;
  staminaRegenMult: number;
  damageMult: number;
  rangeBonus: number;
  parryWindowBonus: number;
  blockDamageScale: number;
  dashCooldownMult: number;
  counterDamageMult?: number;
  heavyGuardDrainBonus?: number;
  bodyScale?: [number, number, number];
  skinColor: number;
  tunicColor: number;
  crestColor: number;
  armorColor: number;
  accentHex: string;
  hasCrest: boolean;
  hasFaceGuard: boolean;
  hasHeadband: boolean;
  hasShirt: boolean;
  crestHeightScale: number;
  shieldScale: number;
}

export const GLADIATOR_CHARACTERS: Record<CharacterId, CharacterSpec> = {
  murmillo: {
    id: 'murmillo',
    era: 'rome',
    name: 'Murmillo',
    titleLabel: 'Benteng Perisai',
    perkSummary: 'HP 120 · Parry Lebar',
    defaultWeapon: 'gladius',
    maxHp: 120,
    moveSpeedMult: 0.96,
    staminaRegenMult: 1.0,
    damageMult: 1.0,
    rangeBonus: 0,
    parryWindowBonus: 0.08,
    blockDamageScale: 0.35,
    dashCooldownMult: 1.0,
    skinColor: 0xc58f68,
    tunicColor: 0x1e3a8a,
    crestColor: 0x2563eb,
    armorColor: 0xb68a46,
    accentHex: '#38bdf8',
    hasCrest: true,
    hasFaceGuard: true,
    hasHeadband: false,
    hasShirt: false,
    crestHeightScale: 1.0,
    shieldScale: 1.0,
  },
  thraex: {
    id: 'thraex',
    era: 'rome',
    name: 'Thraex',
    titleLabel: 'Penyerang Kilat',
    perkSummary: 'Gerak +18% · Stamina +35%',
    defaultWeapon: 'sica',
    maxHp: 95,
    moveSpeedMult: 1.18,
    staminaRegenMult: 1.35,
    damageMult: 1.06,
    rangeBonus: 0,
    parryWindowBonus: 0,
    blockDamageScale: 1.0,
    dashCooldownMult: 0.72,
    skinColor: 0xc58f68,
    tunicColor: 0x92400e,
    crestColor: 0xf59e0b,
    armorColor: 0xd49b35,
    accentHex: '#fbbf24',
    hasCrest: true,
    hasFaceGuard: true,
    hasHeadband: false,
    hasShirt: false,
    crestHeightScale: 1.1,
    shieldScale: 0.85,
  },
  retiarius: {
    id: 'retiarius',
    era: 'rome',
    name: 'Retiarius',
    titleLabel: 'Pemburu Jarak',
    perkSummary: 'Lincah +22% · Jarak +0.25m',
    defaultWeapon: 'trident',
    maxHp: 90,
    moveSpeedMult: 1.22,
    staminaRegenMult: 1.15,
    damageMult: 1.0,
    rangeBonus: 0.25,
    parryWindowBonus: 0,
    blockDamageScale: 1.25,
    dashCooldownMult: 0.68,
    skinColor: 0xc58f68,
    tunicColor: 0x0f766e,
    crestColor: 0x14b8a6,
    armorColor: 0x94a3b8,
    accentHex: '#2dd4bf',
    hasCrest: false,
    hasFaceGuard: false,
    hasHeadband: false,
    hasShirt: false,
    crestHeightScale: 0,
    shieldScale: 0.64,
  },
  hoplomachus: {
    id: 'hoplomachus',
    era: 'rome',
    name: 'Hoplomachus',
    titleLabel: 'Ksatria Berat',
    perkSummary: 'HP 115 · Serangan +22%',
    defaultWeapon: 'hasta',
    maxHp: 115,
    moveSpeedMult: 0.88,
    staminaRegenMult: 0.95,
    damageMult: 1.22,
    rangeBonus: 0.1,
    parryWindowBonus: 0.03,
    blockDamageScale: 0.5,
    dashCooldownMult: 1.1,
    skinColor: 0xc58f68,
    tunicColor: 0x581c87,
    crestColor: 0xa855f7,
    armorColor: 0xadb5c2,
    accentHex: '#c084fc',
    hasCrest: true,
    hasFaceGuard: true,
    hasHeadband: false,
    hasShirt: false,
    crestHeightScale: 1.28,
    shieldScale: 1.06,
  },
  // Grounded 14th-15th Century Majapahit Javanese Archetypes
  jawa_pengembara: {
    id: 'jawa_pengembara',
    era: 'majapahit',
    name: 'Pengembara Jawa',
    titleLabel: 'Tenang & Waspada',
    perkSummary: 'HP 110 · Parry Tajam',
    defaultWeapon: 'keris',
    maxHp: 110,
    moveSpeedMult: 1.02,
    staminaRegenMult: 1.05,
    damageMult: 1.04,
    rangeBonus: 0.05,
    parryWindowBonus: 0.06,
    blockDamageScale: 0.65,
    dashCooldownMult: 0.92,
    skinColor: 0xa7734d,
    tunicColor: 0x5b3b23, // Kain jarik sogan tanah
    crestColor: 0x7c2d12, // Ikat pinggang kain merah bata tua
    armorColor: 0x443222, // Sabuk & kulit sederhana
    accentHex: '#d97706',
    hasCrest: false,
    hasFaceGuard: false,
    hasHeadband: false,
    hasShirt: true,
    crestHeightScale: 0,
    shieldScale: 0.82,
  },
  jawa_prajurit: {
    id: 'jawa_prajurit',
    era: 'majapahit',
    name: 'Prajurit Kadipaten',
    titleLabel: 'Penjaga Benteng Bata',
    perkSummary: 'HP 120 · Tameng Kuat',
    defaultWeapon: 'tombak',
    maxHp: 120,
    moveSpeedMult: 0.94,
    staminaRegenMult: 0.95,
    damageMult: 1.05,
    rangeBonus: 0.12,
    parryWindowBonus: 0.04,
    blockDamageScale: 0.4,
    dashCooldownMult: 1.05,
    skinColor: 0xa36e48,
    tunicColor: 0x6b2418, // Jarik merah bata Majapahit
    crestColor: 0x991b1b, // Ikat kepala & sabuk prajurit
    armorColor: 0x6b4f32,
    accentHex: '#ea580c',
    hasCrest: false,
    hasFaceGuard: false,
    hasHeadband: true,
    hasShirt: true,
    crestHeightScale: 0,
    shieldScale: 0.98,
  },
  jawa_pandai: {
    id: 'jawa_pandai',
    era: 'majapahit',
    name: 'Pandai Besi',
    titleLabel: 'Tenaga Tempa Keras',
    perkSummary: 'HP 115 · Serangan +20%',
    defaultWeapon: 'golok',
    maxHp: 115,
    moveSpeedMult: 0.9,
    staminaRegenMult: 0.92,
    damageMult: 1.2,
    rangeBonus: 0,
    parryWindowBonus: 0.02,
    blockDamageScale: 0.55,
    dashCooldownMult: 1.12,
    skinColor: 0x9b6843,
    tunicColor: 0x3f3328, // Jarik kerja gelap abu-cokelat
    crestColor: 0x854d0e, // Sabuk kain oker
    armorColor: 0x52463a,
    accentHex: '#f59e0b',
    hasCrest: false,
    hasFaceGuard: false,
    hasHeadband: false,
    hasShirt: false,
    crestHeightScale: 0,
    shieldScale: 0.88,
  },
  jawa_pengawal: {
    id: 'jawa_pengawal',
    era: 'majapahit',
    name: 'Pengawal Dagang',
    titleLabel: 'Lincah di Jalan Lumpur',
    perkSummary: 'Gerak +16% · Stamina +30%',
    defaultWeapon: 'pedang',
    maxHp: 100,
    moveSpeedMult: 1.16,
    staminaRegenMult: 1.3,
    damageMult: 1.02,
    rangeBonus: 0.06,
    parryWindowBonus: 0.02,
    blockDamageScale: 0.85,
    dashCooldownMult: 0.75,
    skinColor: 0xa8754f,
    tunicColor: 0x2f432b, // Jarik hijau lumut hutan
    crestColor: 0xa16207, // Sabuk kain kuning kunyit
    armorColor: 0x4f4331,
    accentHex: '#84cc16',
    hasCrest: false,
    hasFaceGuard: false,
    hasHeadband: true,
    hasShirt: true,
    crestHeightScale: 0,
    shieldScale: 0.78,
  },
  // Sengoku Period Samurai (15th-16th Century Japan)
  samurai_ronin: {
    id: 'samurai_ronin',
    era: 'sengoku',
    name: 'The Ronin',
    titleLabel: 'Sabar & Presisi (35 thn · 178cm)',
    perkSummary: 'Parry Tajam +0.11s · Counter 1.75x',
    defaultWeapon: 'katana',
    maxHp: 105,
    moveSpeedMult: 1.08,
    staminaRegenMult: 1.18,
    damageMult: 1.08,
    rangeBonus: 0.06,
    parryWindowBonus: 0.11,
    blockDamageScale: 0.52,
    dashCooldownMult: 0.78,
    counterDamageMult: 1.75,
    bodyScale: [1.0, 1.0, 1.0],
    skinColor: 0xd4a984,
    tunicColor: 0x1b2b48, // Kimono biru tua
    crestColor: 0x14171d, // Haori hitam & ikat pinggang
    armorColor: 0x2c3340, // Pelindung bahu sederhana (sode besi tua)
    accentHex: '#38bdf8',
    hasCrest: false,
    hasFaceGuard: false,
    hasHeadband: false,
    hasShirt: true,
    crestHeightScale: 0,
    shieldScale: 0,
  },
  samurai_guardian: {
    id: 'samurai_guardian',
    era: 'sengoku',
    name: 'The Clan Guardian',
    titleLabel: 'Berat & Agresif (29 thn · 183cm)',
    perkSummary: 'HP 130 · DMG +24% · Tembus Blok',
    defaultWeapon: 'yari',
    maxHp: 130,
    moveSpeedMult: 0.9,
    staminaRegenMult: 0.94,
    damageMult: 1.24,
    rangeBonus: 0.14,
    parryWindowBonus: 0.01,
    blockDamageScale: 0.34,
    dashCooldownMult: 1.12,
    heavyGuardDrainBonus: 12,
    bodyScale: [1.12, 1.05, 1.1],
    skinColor: 0xcca07a,
    tunicColor: 0x5c1a16, // Yoroi merah gelap
    crestColor: 0x452818, // Cokelat kulit & tali yoroi
    armorColor: 0x6b201b, // Kabuto & pelindung dada merah tua-cokelat
    accentHex: '#ef4444',
    hasCrest: true,
    hasFaceGuard: true,
    hasHeadband: false,
    hasShirt: true,
    crestHeightScale: 0.95,
    shieldScale: 0,
  },
};

export const ROME_CHARACTER_LIST: CharacterSpec[] = [
  GLADIATOR_CHARACTERS.murmillo,
  GLADIATOR_CHARACTERS.thraex,
  GLADIATOR_CHARACTERS.retiarius,
  GLADIATOR_CHARACTERS.hoplomachus,
];

export const MAJAPAHIT_CHARACTER_LIST: CharacterSpec[] = [
  GLADIATOR_CHARACTERS.jawa_pengembara,
  GLADIATOR_CHARACTERS.jawa_prajurit,
  GLADIATOR_CHARACTERS.jawa_pandai,
  GLADIATOR_CHARACTERS.jawa_pengawal,
];

export const SENGOKU_CHARACTER_LIST: CharacterSpec[] = [
  GLADIATOR_CHARACTERS.samurai_ronin,
  GLADIATOR_CHARACTERS.samurai_guardian,
];

export const CHARACTER_LIST: CharacterSpec[] = ROME_CHARACTER_LIST;

export function getCharactersForLocation(location: LocationId): CharacterSpec[] {
  if (isSengokuLocation(location)) return SENGOKU_CHARACTER_LIST;
  return isMajapahitLocation(location) ? MAJAPAHIT_CHARACTER_LIST : ROME_CHARACTER_LIST;
}

export function getCharacterSpec(id: CharacterId): CharacterSpec {
  return GLADIATOR_CHARACTERS[id] ?? GLADIATOR_CHARACTERS.murmillo;
}
