export type WeaponId = 'gladius' | 'sica' | 'trident' | 'hasta';

export type WeaponStyle = 'slash' | 'thrust';

export interface WeaponSpec {
  id: WeaponId;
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
}

export const GLADIATOR_WEAPONS: Record<WeaponId, WeaponSpec> = {
  gladius: {
    id: 'gladius',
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
  },
  sica: {
    id: 'sica',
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
  },
  trident: {
    id: 'trident',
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
  },
  hasta: {
    id: 'hasta',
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
  },
};

export const WEAPON_LIST: WeaponSpec[] = [
  GLADIATOR_WEAPONS.gladius,
  GLADIATOR_WEAPONS.sica,
  GLADIATOR_WEAPONS.trident,
  GLADIATOR_WEAPONS.hasta,
];

export function getWeaponSpec(id: WeaponId): WeaponSpec {
  return GLADIATOR_WEAPONS[id] ?? GLADIATOR_WEAPONS.gladius;
}

export function getWeaponByHotkey(key: string): WeaponId | null {
  switch (key) {
    case '1':
      return 'gladius';
    case '2':
      return 'sica';
    case '3':
      return 'trident';
    case '4':
      return 'hasta';
    default:
      return null;
  }
}
