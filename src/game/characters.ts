import { type WeaponId } from './weapons';

export type CharacterId = 'murmillo' | 'thraex' | 'retiarius' | 'hoplomachus';

export interface CharacterSpec {
  id: CharacterId;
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
  tunicColor: number;
  crestColor: number;
  armorColor: number;
  accentHex: string;
  hasCrest: boolean;
  hasFaceGuard: boolean;
  crestHeightScale: number;
  shieldScale: number;
}

export const GLADIATOR_CHARACTERS: Record<CharacterId, CharacterSpec> = {
  murmillo: {
    id: 'murmillo',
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
    tunicColor: 0x1e3a8a,
    crestColor: 0x2563eb,
    armorColor: 0xb68a46,
    accentHex: '#38bdf8',
    hasCrest: true,
    hasFaceGuard: true,
    crestHeightScale: 1.0,
    shieldScale: 1.0,
  },
  thraex: {
    id: 'thraex',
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
    tunicColor: 0x92400e,
    crestColor: 0xf59e0b,
    armorColor: 0xd49b35,
    accentHex: '#fbbf24',
    hasCrest: true,
    hasFaceGuard: true,
    crestHeightScale: 1.1,
    shieldScale: 0.85,
  },
  retiarius: {
    id: 'retiarius',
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
    tunicColor: 0x0f766e,
    crestColor: 0x14b8a6,
    armorColor: 0x94a3b8,
    accentHex: '#2dd4bf',
    hasCrest: false,
    hasFaceGuard: false,
    crestHeightScale: 0,
    shieldScale: 0.64,
  },
  hoplomachus: {
    id: 'hoplomachus',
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
    tunicColor: 0x581c87,
    crestColor: 0xa855f7,
    armorColor: 0xadb5c2,
    accentHex: '#c084fc',
    hasCrest: true,
    hasFaceGuard: true,
    crestHeightScale: 1.28,
    shieldScale: 1.06,
  },
};

export const CHARACTER_LIST: CharacterSpec[] = [
  GLADIATOR_CHARACTERS.murmillo,
  GLADIATOR_CHARACTERS.thraex,
  GLADIATOR_CHARACTERS.retiarius,
  GLADIATOR_CHARACTERS.hoplomachus,
];

export function getCharacterSpec(id: CharacterId): CharacterSpec {
  return GLADIATOR_CHARACTERS[id] ?? GLADIATOR_CHARACTERS.murmillo;
}
