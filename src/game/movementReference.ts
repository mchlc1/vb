import {
  type DuelState,
  type MovementStateId,
  type PlayerActionInputs,
} from './combatEngine.ts';

export type ReferenceCategoryId =
  | 'stance'
  | 'locomotion'
  | 'defense'
  | 'offense'
  | 'reaction';

export type ReferenceMoveId =
  | 'stance_idle'
  | 'loco_walk_fwd'
  | 'loco_advance'
  | 'loco_retreat'
  | 'loco_strafe_left'
  | 'loco_strafe_right'
  | 'loco_diagonal'
  | 'loco_reposition'
  | 'loco_stop_recover'
  | 'def_guard_high'
  | 'def_guard_cycle'
  | 'def_deflect'
  | 'def_evade'
  | 'atk_horizontal'
  | 'atk_vertical'
  | 'atk_diagonal'
  | 'atk_thrust'
  | 'atk_feint'
  | 'react_recovery';

export interface ReferenceCategorySpec {
  id: ReferenceCategoryId;
  label: string;
}

export interface ReferenceMoveSpec {
  id: ReferenceMoveId;
  category: ReferenceCategoryId;
  label: string;
  shortLabel: string;
  expectedState: MovementStateId;
  cue: string;
  durationSec: number;
}

export const REFERENCE_CATEGORIES: ReferenceCategorySpec[] = [
  { id: 'stance', label: '1. Stance' },
  { id: 'locomotion', label: '2. Footwork' },
  { id: 'defense', label: '3. Defense' },
  { id: 'offense', label: '4. Offense' },
  { id: 'reaction', label: '5. Recovery' },
];

export const REFERENCE_MOVES: ReferenceMoveSpec[] = [
  {
    id: 'stance_idle',
    category: 'stance',
    label: 'Idle / Combat Stance',
    shortLabel: 'Combat Stance',
    expectedState: 'IDLE_STANCE',
    cue: 'Kaki terpisah alami, lutut sedikit menekuk, pinggul & bahu miring menghadap lawan dengan napas halus.',
    durationSec: 2.2,
  },
  {
    id: 'loco_walk_fwd',
    category: 'locomotion',
    label: 'Forward Walk',
    shortLabel: 'Walk Fwd',
    expectedState: 'WALK_FORWARD',
    cue: 'Langkah kaki depan-belakang terkendali dengan kontak tumit-jari halus dan ayunan bilah stabil.',
    durationSec: 1.6,
  },
  {
    id: 'loco_advance',
    category: 'locomotion',
    label: 'Forward Advance',
    shortLabel: 'Advance',
    expectedState: 'ADVANCE',
    cue: 'Dorongan tungkai belakang menutup jarak cepat dengan condong torso ke depan.',
    durationSec: 1.4,
  },
  {
    id: 'loco_retreat',
    category: 'locomotion',
    label: 'Backward Retreat',
    shortLabel: 'Retreat',
    expectedState: 'RETREAT',
    cue: 'Mundur menjaga keseimbangan, bahu depan tetap melindungi garis tengah.',
    durationSec: 1.5,
  },
  {
    id: 'loco_strafe_left',
    category: 'locomotion',
    label: 'Sideways Step Left',
    shortLabel: 'Step Left',
    expectedState: 'STRAFE_LEFT',
    cue: 'Langkah samping ke kiri tanpa menyilangkan kaki, pinggul memutar mengunci tatapan ke lawan.',
    durationSec: 1.5,
  },
  {
    id: 'loco_strafe_right',
    category: 'locomotion',
    label: 'Sideways Step Right',
    shortLabel: 'Step Right',
    expectedState: 'STRAFE_RIGHT',
    cue: 'Langkah samping ke kanan dengan transfer berat badan ke tungkai luar.',
    durationSec: 1.5,
  },
  {
    id: 'loco_diagonal',
    category: 'locomotion',
    label: 'Diagonal Movement',
    shortLabel: 'Diagonal',
    expectedState: 'DIAGONAL_MOVE',
    cue: 'Gerak diagonal 45° menggabungkan pendekatan maju dan sudut serang samping.',
    durationSec: 1.6,
  },
  {
    id: 'loco_reposition',
    category: 'locomotion',
    label: 'Quick Reposition',
    shortLabel: 'Reposition',
    expectedState: 'REPOSITION_DASH',
    cue: 'Langkah ledak rendah merendahkan pusat gravitasi untuk reposisi cepat.',
    durationSec: 1.5,
  },
  {
    id: 'loco_stop_recover',
    category: 'locomotion',
    label: 'Sudden Stop & Settle',
    shortLabel: 'Stop Recover',
    expectedState: 'STOP_RECOVER',
    cue: 'Pengereman mendadak diikuti redaman lutut, ayun balik inersia bilah, dan pemulihan pusat gravitasi.',
    durationSec: 1.8,
  },
  {
    id: 'def_guard_high',
    category: 'defense',
    label: 'High Defensive Guard',
    shortLabel: 'Guard High',
    expectedState: 'GUARD_HIGH',
    cue: 'Bilah / perisai diangkat melindungi kepala dengan sudut defleksi 45°.',
    durationSec: 1.8,
  },
  {
    id: 'def_guard_cycle',
    category: 'defense',
    label: 'Guard Transitions (High/Mid/Low)',
    shortLabel: 'Guard Shift',
    expectedState: 'GUARD_MID',
    cue: 'Transisi berurutan guard atas, tengah, dan bawah mengikuti rotasi pergelangan tangan.',
    durationSec: 2.4,
  },
  {
    id: 'def_deflect',
    category: 'defense',
    label: 'Active Deflection (Parry)',
    shortLabel: 'Deflect',
    expectedState: 'DEFLECT_PARRY',
    cue: 'Menyambut serangan lawan di jendela parry untuk menangkis bilah dan memulihkan keseimbangan.',
    durationSec: 2.0,
  },
  {
    id: 'def_evade',
    category: 'defense',
    label: 'Torso Evasion / Slip',
    shortLabel: 'Torso Evade',
    expectedState: 'EVADE_SLIP',
    cue: 'Menggeser torso & pinggul keluar dari jalur tusukan tanpa mengorbankan kuda-kuda.',
    durationSec: 1.9,
  },
  {
    id: 'atk_horizontal',
    category: 'offense',
    label: 'Horizontal Swing',
    shortLabel: 'Horizontal',
    expectedState: 'ATK_HORIZONTAL',
    cue: 'Tebasan mendatar digerakkan rotasi pinggul-torso dengan follow-through terkendali.',
    durationSec: 1.8,
  },
  {
    id: 'atk_vertical',
    category: 'offense',
    label: 'Vertical Swing',
    shortLabel: 'Vertical',
    expectedState: 'ATK_VERTICAL',
    cue: 'Angkat bilah ke atas kepala lalu tebas lurus vertikal disertai turunnya pusat massa.',
    durationSec: 1.8,
  },
  {
    id: 'atk_diagonal',
    category: 'offense',
    label: 'Diagonal Swing (Kesagiri)',
    shortLabel: 'Diagonal Cut',
    expectedState: 'ATK_DIAGONAL',
    cue: 'Potongan menyudut 45° dari bahu kanan menuju pinggul kiri dengan sinkronisasi dua bahu.',
    durationSec: 1.8,
  },
  {
    id: 'atk_thrust',
    category: 'offense',
    label: 'Forward Thrust',
    shortLabel: 'Thrust',
    expectedState: 'ATK_THRUST',
    cue: 'Tusukan lurus ke depan digerakkan dorongan tumit belakang, ekstensi siku, dan torso.',
    durationSec: 1.8,
  },
  {
    id: 'atk_feint',
    category: 'offense',
    label: 'Feint & Wrist Check',
    shortLabel: 'Feint',
    expectedState: 'FEINT_CANCEL',
    cue: 'Memulai ayunan lalu menarik kembali pergelangan & bahu ke guard netral untuk mengecoh lawan.',
    durationSec: 1.9,
  },
  {
    id: 'react_recovery',
    category: 'reaction',
    label: 'Reaction & Guard Recovery',
    shortLabel: 'Recovery',
    expectedState: 'RECOVER_STANCE',
    cue: 'Adaptasi jarak alami, redaman momentum pasca-serangan, dan kembali ke neutral combat stance.',
    durationSec: 2.0,
  },
];

export function getReferenceMoveSpec(id: ReferenceMoveId): ReferenceMoveSpec {
  return REFERENCE_MOVES.find((m) => m.id === id) ?? REFERENCE_MOVES[0];
}

export function getReferenceMovesForCategory(category: ReferenceCategoryId): ReferenceMoveSpec[] {
  return REFERENCE_MOVES.filter((m) => m.category === category);
}

const EMPTY_INPUTS: PlayerActionInputs = {
  moveDir: 0,
  strafeDir: 0,
  attackJustPressed: false,
  guardHeld: false,
  dashJustPressed: false,
  evadeJustPressed: false,
};

export interface ReferenceStepSchedule {
  p1Inputs: PlayerActionInputs;
  p2Inputs: PlayerActionInputs;
}

/**
 * Generates deterministic choreography frames for any ReferenceMoveId so each swordsmanship
 * movement can be inspected cleanly in either FPP or 3PP without automated timer drift.
 */
export function generateReferenceDemoInputs(
  moveId: ReferenceMoveId,
  cycleTimer: number,
  prevTimer: number,
  state: DuelState
): ReferenceStepSchedule {
  const p1: PlayerActionInputs = { ...EMPTY_INPUTS };
  const p2: PlayerActionInputs = { ...EMPTY_INPUTS };
  const distX = state.bot.x - state.player.x;
  const keepClose = distX > 2.15 ? 0.5 : distX < 1.55 ? -0.4 : 0;

  const crossed = (t: number) => prevTimer < t && cycleTimer >= t;

  switch (moveId) {
    case 'stance_idle': {
      p1.moveDir = Math.abs(state.player.x - -1.2) > 0.25 ? Math.sign(-1.2 - state.player.x) * 0.45 : 0;
      p1.strafeDir = Math.abs(state.player.z) > 0.15 ? -Math.sign(state.player.z) * 0.5 : 0;
      break;
    }

    case 'loco_walk_fwd': {
      p1.moveDir = cycleTimer < 1.1 ? 0.55 : -0.4;
      break;
    }

    case 'loco_advance': {
      p1.moveDir = cycleTimer < 0.95 ? 1.0 : -0.6;
      break;
    }

    case 'loco_retreat': {
      p1.moveDir = cycleTimer < 1.05 ? -0.95 : 0.6;
      break;
    }

    case 'loco_strafe_left': {
      p1.strafeDir = cycleTimer < 1.0 ? -0.95 : 0.7;
      p1.moveDir = keepClose * 0.4;
      break;
    }

    case 'loco_strafe_right': {
      p1.strafeDir = cycleTimer < 1.0 ? 0.95 : -0.7;
      p1.moveDir = keepClose * 0.4;
      break;
    }

    case 'loco_diagonal': {
      const sign = cycleTimer < 1.15 ? 1 : -1;
      p1.moveDir = 0.78 * sign;
      p1.strafeDir = 0.78 * sign;
      break;
    }

    case 'loco_reposition': {
      if (crossed(0.28)) {
        p1.dashJustPressed = true;
        p1.moveDir = state.player.x > -0.5 ? -1 : 1;
        p1.strafeDir = 0.6;
      } else if (cycleTimer > 0.9) {
        p1.moveDir = Math.sign(-1.3 - state.player.x) * 0.6;
      }
      break;
    }

    case 'loco_stop_recover': {
      if (cycleTimer < 0.62) {
        p1.moveDir = 1.0;
        p1.strafeDir = 0.45;
      } else {
        p1.moveDir = 0;
        p1.strafeDir = 0;
      }
      break;
    }

    case 'def_guard_high': {
      p1.guardHeld = cycleTimer >= 0.15 && cycleTimer <= 1.6;
      p1.attackDirection = 'high';
      break;
    }

    case 'def_guard_cycle': {
      p1.guardHeld = cycleTimer >= 0.12 && cycleTimer <= 2.25;
      p1.attackDirection =
        cycleTimer < 0.85 ? 'high' : cycleTimer < 1.55 ? 'mid' : 'low';
      break;
    }

    case 'def_deflect': {
      p1.moveDir = keepClose;
      p2.moveDir = distX > 2.0 ? -0.6 : 0;
      if (crossed(0.28)) {
        p2.attackJustPressed = true;
        p2.attackDirection = 'mid';
        p2.attackPattern = 'horizontal';
      }
      // Raise guard just before bot strike arrives so parry window triggers clean deflection
      p1.guardHeld = cycleTimer >= 0.36 && cycleTimer <= 1.25;
      p1.attackDirection = 'mid';
      break;
    }

    case 'def_evade': {
      p1.moveDir = keepClose;
      if (crossed(0.24)) {
        p2.attackJustPressed = true;
        p2.attackDirection = 'mid';
        p2.attackPattern = 'thrust';
      }
      if (crossed(0.32)) {
        p1.evadeJustPressed = true;
        p1.strafeDir = -1;
      } else if (cycleTimer > 1.25 && Math.abs(state.player.z) > 0.12) {
        p1.strafeDir = -Math.sign(state.player.z) * 0.65;
      }
      break;
    }

    case 'atk_horizontal': {
      p1.moveDir = keepClose;
      if (crossed(0.25)) {
        p1.attackJustPressed = true;
        p1.attackDirection = 'mid';
        p1.attackPattern = 'horizontal';
      }
      break;
    }

    case 'atk_vertical': {
      p1.moveDir = keepClose;
      if (crossed(0.25)) {
        p1.heavyAttackJustPressed = true;
        p1.attackDirection = 'high';
        p1.attackPattern = 'vertical';
      }
      break;
    }

    case 'atk_diagonal': {
      p1.moveDir = keepClose;
      if (crossed(0.25)) {
        p1.attackJustPressed = true;
        p1.attackDirection = 'low';
        p1.attackPattern = 'diagonal';
      }
      break;
    }

    case 'atk_thrust': {
      p1.moveDir = keepClose;
      if (crossed(0.25)) {
        p1.attackJustPressed = true;
        p1.attackDirection = 'mid';
        p1.attackPattern = 'thrust';
      }
      break;
    }

    case 'atk_feint': {
      p1.moveDir = keepClose;
      if (crossed(0.22)) {
        p1.heavyAttackJustPressed = true;
        p1.attackDirection = 'high';
        p1.attackPattern = 'vertical';
      }
      if (crossed(0.32)) {
        p1.feintJustPressed = true;
      }
      break;
    }

    case 'react_recovery': {
      p1.moveDir = keepClose;
      if (crossed(0.18)) {
        p1.heavyAttackJustPressed = true;
        p1.attackDirection = 'mid';
        p1.attackPattern = 'horizontal';
      }
      if (cycleTimer > 0.72 && cycleTimer < 1.5) {
        p1.moveDir = -0.35;
      }
      break;
    }
  }

  return { p1Inputs: p1, p2Inputs: p2 };
}
