import {
  isMajapahitLocation,
  isSengokuLocation,
  type LocationEra,
  type LocationId,
} from './locations.ts';

export type WeaponId =
  | 'gladius'
  | 'sica'
  | 'trident'
  | 'hasta'
  | 'keris'
  | 'golok'
  | 'pedang'
  | 'tombak'
  | 'katana'
  | 'yari';

export type WeaponStyle = 'slash' | 'thrust';
export type AttackDirection = 'high' | 'mid' | 'low';
export type AttackKind = 'light' | 'heavy';
export type AttackPattern = 'horizontal' | 'vertical' | 'diagonal' | 'thrust';

export interface WeaponMovesetSpec {
  heavyDamageMult: number;
  heavyWindupMult: number;
  heavyRecoveryMult: number;
  heavyStaminaCost: number;
  highReachBonus: number;
  lowReachBonus: number;
  comboFinisherMult: number;
  guardBreakDrain: number;
}

export interface WeaponSpec {
  id: WeaponId;
  era: LocationEra;
  hotkey: '1' | '2' | '3' | '4';
  name: string;
  gladiatorClass: string;
  roleLabel: string;
  style: WeaponStyle;
  damage: number;
  strikeRange: number;
  windupDuration: number;
  activeDuration: number;
  recoveryDuration: number;
  staminaCost: number;
  slashColorHex: number;
  accentHex: string;
  moveset: WeaponMovesetSpec;
}

export const GLADIATOR_WEAPONS: Record<WeaponId, WeaponSpec> = {
  gladius: {
    id: 'gladius',
    era: 'rome',
    hotkey: '1',
    name: 'Gladius',
    gladiatorClass: 'Murmillo',
    roleLabel: 'Seimbang · Tebasan Cepat',
    style: 'slash',
    damage: 16,
    strikeRange: 2.48,
    windupDuration: 0.085,
    activeDuration: 0.1,
    recoveryDuration: 0.175,
    staminaCost: 14,
    slashColorHex: 0xfef3c7,
    accentHex: '#f59e0b',
    moveset: {
      heavyDamageMult: 1.56,
      heavyWindupMult: 1.55,
      heavyRecoveryMult: 1.3,
      heavyStaminaCost: 26,
      highReachBonus: 0.08,
      lowReachBonus: 0.05,
      comboFinisherMult: 1.22,
      guardBreakDrain: 28,
    },
  },
  sica: {
    id: 'sica',
    era: 'rome',
    hotkey: '2',
    name: 'Sica',
    gladiatorClass: 'Thraex',
    roleLabel: 'Kilat · Stamina Irit',
    style: 'slash',
    damage: 14,
    strikeRange: 2.3,
    windupDuration: 0.062,
    activeDuration: 0.085,
    recoveryDuration: 0.135,
    staminaCost: 10,
    slashColorHex: 0xfde68a,
    accentHex: '#fb7185',
    moveset: {
      heavyDamageMult: 1.5,
      heavyWindupMult: 1.45,
      heavyRecoveryMult: 1.24,
      heavyStaminaCost: 21,
      highReachBonus: 0.05,
      lowReachBonus: 0.16,
      comboFinisherMult: 1.25,
      guardBreakDrain: 24,
    },
  },
  trident: {
    id: 'trident',
    era: 'rome',
    hotkey: '3',
    name: 'Trident',
    gladiatorClass: 'Retiarius',
    roleLabel: 'Jangkauan Jauh · Tusukan',
    style: 'thrust',
    damage: 19,
    strikeRange: 3.15,
    windupDuration: 0.115,
    activeDuration: 0.115,
    recoveryDuration: 0.21,
    staminaCost: 18,
    slashColorHex: 0xbae6fd,
    accentHex: '#38bdf8',
    moveset: {
      heavyDamageMult: 1.6,
      heavyWindupMult: 1.58,
      heavyRecoveryMult: 1.34,
      heavyStaminaCost: 30,
      highReachBonus: 0.12,
      lowReachBonus: 0.2,
      comboFinisherMult: 1.2,
      guardBreakDrain: 30,
    },
  },
  hasta: {
    id: 'hasta',
    era: 'rome',
    hotkey: '4',
    name: 'Hasta',
    gladiatorClass: 'Hoplomachus',
    roleLabel: 'Berat · Daya Rusak Tinggi',
    style: 'thrust',
    damage: 23,
    strikeRange: 2.95,
    windupDuration: 0.145,
    activeDuration: 0.12,
    recoveryDuration: 0.245,
    staminaCost: 20,
    slashColorHex: 0xfdba74,
    accentHex: '#f97316',
    moveset: {
      heavyDamageMult: 1.65,
      heavyWindupMult: 1.62,
      heavyRecoveryMult: 1.38,
      heavyStaminaCost: 34,
      highReachBonus: 0.14,
      lowReachBonus: 0.1,
      comboFinisherMult: 1.24,
      guardBreakDrain: 36,
    },
  },
  // Traditional 14th-15th Century Javanese Weapons (Majapahit Era)
  keris: {
    id: 'keris',
    era: 'majapahit',
    hotkey: '1',
    name: 'Keris',
    gladiatorClass: 'Pengembara Jawa',
    roleLabel: 'Bilah Luk · Cepat & Presisi',
    style: 'thrust',
    damage: 15,
    strikeRange: 2.28,
    windupDuration: 0.075,
    activeDuration: 0.095,
    recoveryDuration: 0.155,
    staminaCost: 12,
    slashColorHex: 0xe7e5e4,
    accentHex: '#d97706',
    moveset: {
      heavyDamageMult: 1.58,
      heavyWindupMult: 1.48,
      heavyRecoveryMult: 1.26,
      heavyStaminaCost: 22,
      highReachBonus: 0.06,
      lowReachBonus: 0.12,
      comboFinisherMult: 1.26,
      guardBreakDrain: 25,
    },
  },
  golok: {
    id: 'golok',
    era: 'majapahit',
    hotkey: '2',
    name: 'Golok',
    gladiatorClass: 'Pandai Besi',
    roleLabel: 'Bilah Lebar · Tebasan Berat',
    style: 'slash',
    damage: 21,
    strikeRange: 2.38,
    windupDuration: 0.125,
    activeDuration: 0.105,
    recoveryDuration: 0.22,
    staminaCost: 18,
    slashColorHex: 0xfed7aa,
    accentHex: '#ea580c',
    moveset: {
      heavyDamageMult: 1.68,
      heavyWindupMult: 1.6,
      heavyRecoveryMult: 1.36,
      heavyStaminaCost: 32,
      highReachBonus: 0.12,
      lowReachBonus: 0.06,
      comboFinisherMult: 1.25,
      guardBreakDrain: 38,
    },
  },
  pedang: {
    id: 'pedang',
    era: 'majapahit',
    hotkey: '3',
    name: 'Pedang',
    gladiatorClass: 'Pengawal Dagang',
    roleLabel: 'Bilah Panjang · Seimbang',
    style: 'slash',
    damage: 18,
    strikeRange: 2.65,
    windupDuration: 0.095,
    activeDuration: 0.105,
    recoveryDuration: 0.19,
    staminaCost: 16,
    slashColorHex: 0xfef3c7,
    accentHex: '#ca8a04',
    moveset: {
      heavyDamageMult: 1.56,
      heavyWindupMult: 1.52,
      heavyRecoveryMult: 1.3,
      heavyStaminaCost: 28,
      highReachBonus: 0.1,
      lowReachBonus: 0.08,
      comboFinisherMult: 1.22,
      guardBreakDrain: 30,
    },
  },
  tombak: {
    id: 'tombak',
    era: 'majapahit',
    hotkey: '4',
    name: 'Tombak',
    gladiatorClass: 'Prajurit Kadipaten',
    roleLabel: 'Gagang Panjang · Jangkauan Jauh',
    style: 'thrust',
    damage: 22,
    strikeRange: 3.22,
    windupDuration: 0.155,
    activeDuration: 0.12,
    recoveryDuration: 0.255,
    staminaCost: 22,
    slashColorHex: 0xd6d3d1,
    accentHex: '#65a30d',
    moveset: {
      heavyDamageMult: 1.64,
      heavyWindupMult: 1.64,
      heavyRecoveryMult: 1.4,
      heavyStaminaCost: 35,
      highReachBonus: 0.15,
      lowReachBonus: 0.18,
      comboFinisherMult: 1.24,
      guardBreakDrain: 36,
    },
  },
  // Sengoku Period (15th-16th Century Japan) Weapons
  katana: {
    id: 'katana',
    era: 'sengoku',
    hotkey: '1',
    name: 'Katana',
    gladiatorClass: 'The Ronin',
    roleLabel: 'Presisi · Tebasan Melengkung 100cm',
    style: 'slash',
    damage: 17,
    strikeRange: 2.52,
    windupDuration: 0.078,
    activeDuration: 0.095,
    recoveryDuration: 0.155,
    staminaCost: 13,
    slashColorHex: 0xe2e8f0,
    accentHex: '#38bdf8',
    moveset: {
      heavyDamageMult: 1.62,
      heavyWindupMult: 1.5,
      heavyRecoveryMult: 1.24,
      heavyStaminaCost: 24,
      highReachBonus: 0.1,
      lowReachBonus: 0.08,
      comboFinisherMult: 1.32,
      guardBreakDrain: 27,
    },
  },
  yari: {
    id: 'yari',
    era: 'sengoku',
    hotkey: '2',
    name: 'Yari',
    gladiatorClass: 'The Clan Guardian',
    roleLabel: 'Gagang Panjang · Tusukan Berat',
    style: 'thrust',
    damage: 22,
    strikeRange: 3.38,
    windupDuration: 0.142,
    activeDuration: 0.118,
    recoveryDuration: 0.242,
    staminaCost: 19,
    slashColorHex: 0xfca5a5,
    accentHex: '#ef4444',
    moveset: {
      heavyDamageMult: 1.68,
      heavyWindupMult: 1.64,
      heavyRecoveryMult: 1.4,
      heavyStaminaCost: 34,
      highReachBonus: 0.16,
      lowReachBonus: 0.22,
      comboFinisherMult: 1.24,
      guardBreakDrain: 40,
    },
  },
};

export const ROME_WEAPON_LIST: WeaponSpec[] = [
  GLADIATOR_WEAPONS.gladius,
  GLADIATOR_WEAPONS.sica,
  GLADIATOR_WEAPONS.trident,
  GLADIATOR_WEAPONS.hasta,
];

export const MAJAPAHIT_WEAPON_LIST: WeaponSpec[] = [
  GLADIATOR_WEAPONS.keris,
  GLADIATOR_WEAPONS.golok,
  GLADIATOR_WEAPONS.pedang,
  GLADIATOR_WEAPONS.tombak,
];

export const SENGOKU_WEAPON_LIST: WeaponSpec[] = [
  GLADIATOR_WEAPONS.katana,
  GLADIATOR_WEAPONS.yari,
];

export const WEAPON_LIST: WeaponSpec[] = ROME_WEAPON_LIST;

export function getWeaponsForLocation(location: LocationId): WeaponSpec[] {
  if (isSengokuLocation(location)) return SENGOKU_WEAPON_LIST;
  return isMajapahitLocation(location) ? MAJAPAHIT_WEAPON_LIST : ROME_WEAPON_LIST;
}

export function getWeaponSpec(id: WeaponId): WeaponSpec {
  return GLADIATOR_WEAPONS[id] ?? GLADIATOR_WEAPONS.gladius;
}

export function getWeaponByHotkey(key: string, location: LocationId = 'colosseum'): WeaponId | null {
  const list = getWeaponsForLocation(location);
  const found = list.find((w) => w.hotkey === key);
  return found ? found.id : null;
}
