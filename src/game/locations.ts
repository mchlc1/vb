export type LocationId =
  | 'colosseum'
  | 'majapahit_kotaraja'
  | 'majapahit_desa'
  | 'sengoku_bamboo';

export type LocationEra = 'rome' | 'majapahit' | 'sengoku';

export interface LocationSpec {
  id: LocationId;
  era: LocationEra;
  hotkey: 'F1' | 'F2' | 'F3' | 'F4';
  name: string;
  shortName: string;
  eraLabel: string;
  subtitle: string;
  description: string;
  opponentName: string;
  skyHex: number;
  fogDensity: number;
  sunHex: number;
  sunIntensity: number;
  hemiSkyHex: number;
  hemiGroundHex: number;
  hemiIntensity: number;
  accentHex: string;
  ambientKind: 'arena' | 'kotaraja' | 'desa' | 'bamboo';
}

export const WORLD_LOCATIONS: Record<LocationId, LocationSpec> = {
  colosseum: {
    id: 'colosseum',
    era: 'rome',
    hotkey: 'F1',
    name: 'Colosseum, Roma',
    shortName: 'Colosseum',
    eraLabel: 'ROMA 80 M · HARENA',
    subtitle: 'Arena Batu Travertine & Formasi Legiun',
    description: 'Arena Flavia tahun 80 Masehi dengan 50.000 penonton dan pengawalan legiun.',
    opponentName: 'Secutor',
    skyHex: 0xd6b07c,
    fogDensity: 0.0115,
    sunHex: 0xffcb78,
    sunIntensity: 3.25,
    hemiSkyHex: 0x88b4e6,
    hemiGroundHex: 0x1c1209,
    hemiIntensity: 0.32,
    accentHex: '#f59e0b',
    ambientKind: 'arena',
  },
  majapahit_kotaraja: {
    id: 'majapahit_kotaraja',
    era: 'majapahit',
    hotkey: 'F2',
    name: 'Kotaraja Majapahit',
    shortName: 'Kotaraja',
    eraLabel: 'JAWA ABAD 14–15 · KOTARAJA',
    subtitle: 'Tembok Bata Merah, Pendopo & Candi',
    description:
      'Pusat pemerintahan akhir Majapahit bertembok bata merah, pendopo kayu jati, dan gapura candi di tengah ketegangan politik.',
    opponentName: 'Prajurit Rival',
    skyHex: 0xc9ab7e,
    fogDensity: 0.0125,
    sunHex: 0xffc66e,
    sunIntensity: 3.05,
    hemiSkyHex: 0x8db2c7,
    hemiGroundHex: 0x26170c,
    hemiIntensity: 0.36,
    accentHex: '#ea580c',
    ambientKind: 'kotaraja',
  },
  majapahit_desa: {
    id: 'majapahit_desa',
    era: 'majapahit',
    hotkey: 'F3',
    name: 'Desa, Pasar & Sawah',
    shortName: 'Desa & Sawah',
    eraLabel: 'JAWA ABAD 14–15 · PEDESAAN',
    subtitle: 'Jalan Berlumpur, Joglo, Pasar & Hutan Lebat',
    description:
      'Jalur dagang berlumpur di antara sawah, rumah joglo, pasar rakyat, candi tua, dan rimba Jawa yang penuh kewaspadaan.',
    opponentName: 'Penyamun Jalur',
    skyHex: 0xb4bc95,
    fogDensity: 0.014,
    sunHex: 0xf7cf86,
    sunIntensity: 2.95,
    hemiSkyHex: 0x9ec4b0,
    hemiGroundHex: 0x1f190d,
    hemiIntensity: 0.38,
    accentHex: '#65a30d',
    ambientKind: 'desa',
  },
  sengoku_bamboo: {
    id: 'sengoku_bamboo',
    era: 'sengoku',
    hotkey: 'F4',
    name: 'Hutan Bambu Sengoku',
    shortName: 'Hutan Bambu',
    eraLabel: 'JEPANG ABAD 15–16 · SENGOKU',
    subtitle: 'Senja Setelah Hujan · Kuil Shinto & Jalan Batu Berlumut',
    description:
      'Hutan bambu rapat di pinggiran desa Jepang menjelang senja setelah hujan, berhadapan di tanah berlumpur dan jalan batu berlumut dekat kuil Shinto tua.',
    opponentName: 'The Clan Guardian',
    skyHex: 0x624634,
    fogDensity: 0.0195,
    sunHex: 0xff9445,
    sunIntensity: 3.15,
    hemiSkyHex: 0x768fa8,
    hemiGroundHex: 0x18130e,
    hemiIntensity: 0.36,
    accentHex: '#fb923c',
    ambientKind: 'bamboo',
  },
};

export const LOCATION_LIST: LocationSpec[] = [
  WORLD_LOCATIONS.colosseum,
  WORLD_LOCATIONS.majapahit_kotaraja,
  WORLD_LOCATIONS.majapahit_desa,
  WORLD_LOCATIONS.sengoku_bamboo,
];

export function getLocationSpec(id: LocationId): LocationSpec {
  return WORLD_LOCATIONS[id] ?? WORLD_LOCATIONS.colosseum;
}

export function isMajapahitLocation(id: LocationId): boolean {
  return getLocationSpec(id).era === 'majapahit';
}

export function isSengokuLocation(id: LocationId): boolean {
  return getLocationSpec(id).era === 'sengoku';
}

export function getNextLocationId(current: LocationId): LocationId {
  const idx = LOCATION_LIST.findIndex((loc) => loc.id === current);
  if (idx < 0) return LOCATION_LIST[0].id;
  return LOCATION_LIST[(idx + 1) % LOCATION_LIST.length].id;
}
