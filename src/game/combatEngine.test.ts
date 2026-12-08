import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BOT_WINDUP_DURATION,
  DIFFICULTY_SPECS,
  PLAYER_ACTIVE_DURATION,
  PLAYER_WINDUP_DURATION,
  clampDeltaTime,
  classifyFighterMovementState,
  createInitialDuelState,
  setDuelDifficulty,
  setPlayerCharacter,
  setPlayerLocation,
  setPlayerWeapon,
  stepDuelSimulation,
  type StepInputs,
} from './combatEngine';
import { GLADIATOR_CHARACTERS } from './characters';
import { GLADIATOR_WEAPONS, type AttackPattern } from './weapons';
import {
  REFERENCE_MOVES,
  generateReferenceDemoInputs,
} from './movementReference';

const idleInputs: StepInputs = {
  moveDir: 0,
  attackJustPressed: false,
  guardHeld: false,
  dashJustPressed: false,
};

test('clampDeltaTime caps large frame spikes to 0.05s', () => {
  assert.equal(clampDeltaTime(0.25), 0.05);
  assert.equal(clampDeltaTime(0.016), 0.016);
  assert.equal(clampDeltaTime(-1), 0);
});

test('attack does NOT deal premature damage during WINDUP (fixes t=0ms desync)', () => {
  const state = createInitialDuelState('playing');
  state.player.x = 0;
  state.bot.x = 1.8; // inside STRIKE_RANGE (2.48)

  // Frame 1: press attack -> enters WINDUP, zero damage dealt!
  stepDuelSimulation(state, 0.016, { ...idleInputs, attackJustPressed: true });
  assert.equal(state.player.phase, 'WINDUP');
  assert.equal(state.bot.hp, 100);

  // Advance just before windup ends
  stepDuelSimulation(state, PLAYER_WINDUP_DURATION - 0.025, idleInputs);
  assert.equal(state.player.phase, 'WINDUP');
  assert.equal(state.bot.hp, 100);
});

test('hit registers exactly once when blade crosses peak ACTIVE frame within range', () => {
  const state = createInitialDuelState('playing');
  state.player.x = 0;
  state.bot.x = 1.8;

  stepDuelSimulation(state, 0.016, { ...idleInputs, attackJustPressed: true });
  // Step past windup (0.085s) in clamped increments into ACTIVE
  stepDuelSimulation(state, 0.045, idleInputs);
  stepDuelSimulation(state, 0.045, idleInputs);
  assert.equal(state.player.phase, 'ACTIVE');

  // Step past 25% of ACTIVE duration to blade contact frame
  stepDuelSimulation(state, PLAYER_ACTIVE_DURATION * 0.35, idleInputs);
  const hpAfterContact = state.bot.hp;
  assert.ok(hpAfterContact < 100, 'Bot HP should drop at blade contact frame');

  // Clear hitstop and advance remaining ACTIVE frames: should NOT double-hit
  state.hitstopTimer = 0;
  stepDuelSimulation(state, PLAYER_ACTIVE_DURATION * 0.5, idleInputs);
  assert.equal(state.bot.hp, hpAfterContact);
});

test('moving out of range during windup causes a clean WHIFF with 0 damage', () => {
  const state = createInitialDuelState('playing');
  state.player.x = -2.5;
  state.bot.x = 2.5; // 5.0m apart > STRIKE_RANGE

  stepDuelSimulation(state, 0.016, { ...idleInputs, attackJustPressed: true });
  stepDuelSimulation(state, 0.045, idleInputs);
  stepDuelSimulation(state, 0.045, idleInputs);
  stepDuelSimulation(state, PLAYER_ACTIVE_DURATION * 0.4, idleInputs);

  assert.equal(state.bot.hp, 100);
  assert.ok(state.events.some((e) => e.type === 'WHIFF'));
});

test('timed guard within parry window triggers PERFECT PARRY, stuns bot, and takes 0 damage', () => {
  const state = createInitialDuelState('playing');
  state.player.x = 0;
  state.bot.x = 1.8;

  // Force bot into active attack about to hit
  state.bot.phase = 'WINDUP';
  state.bot.phaseTimer = BOT_WINDUP_DURATION - 0.01;
  state.bot.phaseDuration = BOT_WINDUP_DURATION;
  state.bot.hasRegisteredHit = false;

  // Player raises guard right before contact
  stepDuelSimulation(state, 0.016, { ...idleInputs, guardHeld: true });
  stepDuelSimulation(state, 0.035, { ...idleInputs, guardHeld: true });

  assert.equal(state.player.hp, state.player.maxHp);
  assert.equal(state.bot.phase, 'STUNNED');
  assert.equal(state.stats.perfectParries, 1);
  assert.ok(state.events.some((e) => e.type === 'PERFECT_PARRY'));
});

test('player reaches 0 HP on lethal hit and transitions cleanly to gameover after KO beat', () => {
  const state = createInitialDuelState('playing');
  state.player.x = 0;
  state.player.hp = 10;
  state.bot.x = 1.7;

  state.bot.phase = 'ACTIVE';
  state.bot.phaseTimer = 0.04;
  state.bot.phaseDuration = 0.11;
  state.bot.hasRegisteredHit = false;

  stepDuelSimulation(state, 0.016, idleInputs);
  assert.equal(state.player.hp, 0);
  assert.equal(state.player.phase, 'KO');
  assert.equal(state.winner, 'bot');

  // Clear hitstop and advance past KO delay
  state.hitstopTimer = 0;
  for (let i = 0; i < 16; i++) {
    stepDuelSimulation(state, 0.05, idleInputs);
  }
  assert.equal(state.screen, 'gameover');
});

test('Trident strikes from long range (2.9m) where Gladius whiffs, and Hasta deals heavy damage', () => {
  // Gladius whiffs at 2.9m
  const gladiusState = createInitialDuelState('playing', 'gladius');
  gladiusState.player.x = -1.45;
  gladiusState.bot.x = 1.45; // 2.9m apart
  stepDuelSimulation(gladiusState, 0.016, { ...idleInputs, attackJustPressed: true });
  stepDuelSimulation(gladiusState, 0.045, idleInputs);
  stepDuelSimulation(gladiusState, 0.045, idleInputs);
  stepDuelSimulation(gladiusState, 0.04, idleInputs);
  assert.equal(gladiusState.bot.hp, 100);
  assert.ok(gladiusState.events.some((e) => e.type === 'WHIFF'));

  // Trident lands hit at 2.9m
  const tridentState = createInitialDuelState('playing', 'trident');
  tridentState.player.x = -1.45;
  tridentState.bot.x = 1.45;
  stepDuelSimulation(tridentState, 0.016, { ...idleInputs, attackJustPressed: true });
  for (let i = 0; i < 4; i++) {
    stepDuelSimulation(tridentState, 0.04, idleInputs);
  }
  assert.equal(tridentState.bot.hp, 100 - GLADIATOR_WEAPONS.trident.damage);

  // Hasta deals 23 damage in range
  const hastaState = createInitialDuelState('playing', 'hasta');
  hastaState.player.x = 0;
  hastaState.bot.x = 2.1;
  stepDuelSimulation(hastaState, 0.016, { ...idleInputs, attackJustPressed: true });
  for (let i = 0; i < 5; i++) {
    stepDuelSimulation(hastaState, 0.04, idleInputs);
  }
  assert.equal(hastaState.bot.hp, 100 - GLADIATOR_WEAPONS.hasta.damage);
});

test('Sica swings faster with lower stamina cost, and setPlayerWeapon guards active attacks', () => {
  const sicaState = createInitialDuelState('playing', 'sica');
  assert.equal(setPlayerWeapon(sicaState, 'trident'), true);
  assert.equal(sicaState.player.weapon, 'trident');
  assert.equal(setPlayerWeapon(sicaState, 'sica'), true);

  sicaState.player.x = 0;
  sicaState.bot.x = 1.6;
  stepDuelSimulation(sicaState, 0.016, { ...idleInputs, attackJustPressed: true });
  assert.equal(sicaState.player.stamina, 100 - GLADIATOR_WEAPONS.sica.staminaCost);
  assert.equal(setPlayerWeapon(sicaState, 'hasta'), false);
});

test('Character specialties apply Murmillo 120 HP & wider parry, Hoplomachus +22% damage, Retiarius +0.25m reach, and Thraex stamina regen', () => {
  // 1. Murmillo 120 HP & wide parry window (0.31s > base 0.26s)
  const murmilloState = createInitialDuelState('playing', 'gladius', 'gladius', 'murmillo');
  assert.equal(murmilloState.player.maxHp, 120);
  assert.equal(murmilloState.player.hp, 120);
  murmilloState.player.x = 0;
  murmilloState.bot.x = 1.8;
  murmilloState.player.isGuarding = true;
  murmilloState.player.guardTimer = 0.29; // past base 0.26s, within Murmillo 0.34s
  murmilloState.bot.phase = 'ACTIVE';
  murmilloState.bot.phaseTimer = 0.04;
  murmilloState.bot.phaseDuration = 0.11;
  murmilloState.bot.hasRegisteredHit = false;
  stepDuelSimulation(murmilloState, 0.016, { ...idleInputs, guardHeld: true });
  assert.ok(murmilloState.events.some((e) => e.type === 'PERFECT_PARRY'));

  // 2. Hoplomachus +22% Hasta damage (23 * 1.22 = 28)
  const hoploState = createInitialDuelState('playing', 'hasta', 'gladius', 'hoplomachus');
  assert.equal(hoploState.player.maxHp, GLADIATOR_CHARACTERS.hoplomachus.maxHp);
  hoploState.player.x = 0;
  hoploState.bot.x = 2.0;
  stepDuelSimulation(hoploState, 0.016, { ...idleInputs, attackJustPressed: true });
  for (let i = 0; i < 5; i++) {
    stepDuelSimulation(hoploState, 0.04, idleInputs);
  }
  assert.equal(hoploState.bot.hp, 100 - Math.round(GLADIATOR_WEAPONS.hasta.damage * GLADIATOR_CHARACTERS.hoplomachus.damageMult));

  // 3. Retiarius +0.25m reach bonus hits at 3.32m with Trident
  const retiState = createInitialDuelState('playing', 'trident', 'gladius', 'retiarius');
  retiState.player.x = -1.66;
  retiState.bot.x = 1.66; // 3.32m apart (> 3.15m base Trident, <= 3.40m Retiarius Trident)
  stepDuelSimulation(retiState, 0.016, { ...idleInputs, attackJustPressed: true });
  for (let i = 0; i < 4; i++) {
    stepDuelSimulation(retiState, 0.04, idleInputs);
  }
  assert.equal(retiState.bot.hp, 100 - GLADIATOR_WEAPONS.trident.damage);

  // 4. Thraex faster stamina regen & setPlayerCharacter equips default weapon on title
  const titleState = createInitialDuelState('title');
  assert.equal(setPlayerCharacter(titleState, 'thraex'), true);
  assert.equal(titleState.player.weapon, 'sica');
  assert.equal(titleState.player.hp, GLADIATOR_CHARACTERS.thraex.maxHp);

  titleState.screen = 'playing';
  titleState.player.stamina = 40;
  stepDuelSimulation(titleState, 0.05, idleInputs);
  assert.ok(titleState.player.stamina > 40 + 26 * 0.05, 'Thraex should regenerate stamina faster than baseline');
});

test('setPlayerLocation switches era rosters cleanly and supports Javanese Keris, Golok, and Tombak combat', () => {
  const state = createInitialDuelState('title');
  assert.equal(state.location, 'colosseum');
  assert.equal(state.player.character, 'murmillo');

  // Switch from Rome to Kotaraja Majapahit
  const kotarajaResult = setPlayerLocation(state, 'majapahit_kotaraja');
  assert.equal(kotarajaResult.changedEra, true);
  assert.equal(state.location, 'majapahit_kotaraja');
  assert.equal(state.player.character, 'jawa_pengembara');
  assert.equal(state.player.weapon, 'keris');
  assert.equal(state.player.maxHp, GLADIATOR_CHARACTERS.jawa_pengembara.maxHp);

  // Switch within Majapahit (Kotaraja -> Desa & Sawah) preserves chosen Javanese character & weapon
  assert.equal(setPlayerCharacter(state, 'jawa_pandai', true), true);
  assert.equal(state.player.weapon, 'golok');
  const desaResult = setPlayerLocation(state, 'majapahit_desa');
  assert.equal(desaResult.changedEra, false);
  assert.equal(state.location, 'majapahit_desa');
  assert.equal(state.player.character, 'jawa_pandai');
  assert.equal(state.player.weapon, 'golok');

  // Tombak thrust hits from 3.1m where Keris whiffs
  const kerisState = createInitialDuelState('playing', 'keris', 'golok', 'jawa_pengembara', 'majapahit_desa');
  kerisState.player.x = -1.55;
  kerisState.bot.x = 1.55; // 3.1m apart
  stepDuelSimulation(kerisState, 0.016, { ...idleInputs, attackJustPressed: true });
  let sawKerisWhiff = false;
  for (let i = 0; i < 4; i++) {
    stepDuelSimulation(kerisState, 0.04, idleInputs);
    if (kerisState.events.some((e) => e.type === 'WHIFF')) sawKerisWhiff = true;
  }
  assert.equal(kerisState.bot.hp, 100);
  assert.ok(sawKerisWhiff);

  const tombakState = createInitialDuelState('playing', 'tombak', 'pedang', 'jawa_prajurit', 'majapahit_kotaraja');
  tombakState.player.x = -1.55;
  tombakState.bot.x = 1.55; // 3.1m apart (within 3.22 + 0.12 = 3.34m reach)
  stepDuelSimulation(tombakState, 0.016, { ...idleInputs, attackJustPressed: true });
  for (let i = 0; i < 5; i++) stepDuelSimulation(tombakState, 0.045, idleInputs);
  assert.equal(
    tombakState.bot.hp,
    100 - Math.round(GLADIATOR_WEAPONS.tombak.damage * GLADIATOR_CHARACTERS.jawa_prajurit.damageMult)
  );
});

test('Hard (Keras) and Brutal (Ganas) difficulties scale bot HP, damage, windup speed, and tighten player parry window', () => {
  const titleState = createInitialDuelState('title', 'gladius', 'gladius', 'murmillo', 'colosseum', 'hard');
  assert.equal(titleState.difficulty, 'hard');
  assert.equal(titleState.bot.maxHp, DIFFICULTY_SPECS.hard.botMaxHp);
  assert.equal(titleState.bot.hp, DIFFICULTY_SPECS.hard.botMaxHp);

  setDuelDifficulty(titleState, 'brutal');
  assert.equal(titleState.difficulty, 'brutal');
  assert.equal(titleState.bot.maxHp, DIFFICULTY_SPECS.brutal.botMaxHp);
  assert.equal(titleState.bot.hp, DIFFICULTY_SPECS.brutal.botMaxHp);

  // Brutal bot deals 25 damage (vs 15 on Normal)
  const brutalHit = createInitialDuelState('playing', 'gladius', 'gladius', 'murmillo', 'colosseum', 'brutal');
  brutalHit.player.x = 0;
  brutalHit.bot.x = 1.7;
  brutalHit.bot.phase = 'ACTIVE';
  brutalHit.bot.phaseTimer = 0.04;
  brutalHit.bot.phaseDuration = 0.11;
  brutalHit.bot.hasRegisteredHit = false;
  stepDuelSimulation(brutalHit, 0.016, idleInputs);
  assert.equal(brutalHit.player.hp, brutalHit.player.maxHp - DIFFICULTY_SPECS.brutal.botDamage);

  // Tighter player parry window on Brutal: guardTimer 0.28s blocks instead of parrying (Normal Murmillo parries up to 0.34s)
  const parryTest = createInitialDuelState('playing', 'gladius', 'gladius', 'murmillo', 'colosseum', 'brutal');
  parryTest.player.x = 0;
  parryTest.bot.x = 1.7;
  parryTest.player.isGuarding = true;
  parryTest.player.guardTimer = 0.28; // > (0.26 + 0.08) * 0.68 = 0.2312s
  parryTest.bot.phase = 'ACTIVE';
  parryTest.bot.phaseTimer = 0.04;
  parryTest.bot.phaseDuration = 0.11;
  parryTest.bot.hasRegisteredHit = false;
  stepDuelSimulation(parryTest, 0.016, { ...idleInputs, guardHeld: true });
  assert.ok(parryTest.events.some((e) => e.type === 'CLASH_BLOCK'));
  assert.equal(parryTest.stats.perfectParries, 0);
});

test('Pre-duel countdown waits for cameraReady when waitForCamera is true and freezes combat until 3-2-1 finishes', () => {
  const cvDuel = createInitialDuelState('playing', 'gladius', 'gladius', 'murmillo', 'colosseum', 'hard', 3, true);
  assert.equal(cvDuel.waitingForCamera, true);
  assert.equal(cvDuel.countdownTimer, 0);

  // While camera is still loading, bot & player stay at start positions and elapsedTime stays 0
  stepDuelSimulation(cvDuel, 0.05, { ...idleInputs, attackJustPressed: true, cameraReady: false });
  assert.equal(cvDuel.waitingForCamera, true);
  assert.equal(cvDuel.stats.elapsedTime, 0);
  assert.equal(cvDuel.player.phase, 'IDLE');
  assert.equal(cvDuel.bot.phase, 'IDLE');

  // Once camera is ready, waitingForCamera ends and 3-second countdown begins
  stepDuelSimulation(cvDuel, 0.05, { ...idleInputs, cameraReady: true });
  assert.equal(cvDuel.waitingForCamera, false);
  assert.equal(cvDuel.countdownTimer, 3.0);
  assert.ok(cvDuel.events.some((e) => e.type === 'COUNTDOWN_TICK' && e.label === '3'));

  // Step through 3 -> 2 -> 1 -> MULAI!
  const ticks: string[] = [];
  for (let i = 0; i < 65; i++) {
    stepDuelSimulation(cvDuel, 0.05, { ...idleInputs, cameraReady: true });
    for (const ev of cvDuel.events) {
      if ((ev.type === 'COUNTDOWN_TICK' || ev.type === 'COUNTDOWN_GO') && ev.label) {
        ticks.push(ev.label);
      }
    }
  }
  assert.deepEqual(ticks, ['2', '1', 'MULAI!']);
  assert.equal(cvDuel.countdownTimer, 0);
  assert.ok(cvDuel.stats.elapsedTime > 0);
});

test('Multiplayer mode drives Slot 2 with p2Inputs symmetrically, tracks P2 combo/parries, and resolves KO', () => {
  const mpState = createInitialDuelState(
    'playing',
    'gladius',
    'trident',
    'murmillo',
    'colosseum',
    'normal',
    0,
    false,
    'multiplayer',
    'retiarius'
  );
  assert.equal(mpState.mode, 'multiplayer');
  assert.equal(mpState.player.isHuman, true);
  assert.equal(mpState.bot.isHuman, true);
  assert.equal(mpState.bot.character, 'retiarius');
  assert.equal(mpState.bot.weapon, 'trident');
  assert.equal(mpState.bot.maxHp, GLADIATOR_CHARACTERS.retiarius.maxHp);

  // Move P2 toward P1 and strike with Trident from 3.1m (Retiarius bonus reach)
  mpState.player.x = -1.55;
  mpState.bot.x = 1.55;
  stepDuelSimulation(mpState, 0.016, {
    ...idleInputs,
    p2Inputs: {
      moveDir: 0,
      attackJustPressed: true,
      guardHeld: false,
      dashJustPressed: false,
    },
  });
  assert.equal(mpState.bot.phase, 'WINDUP');

  for (let i = 0; i < 6; i++) {
    stepDuelSimulation(mpState, 0.04, {
      ...idleInputs,
      p2Inputs: { moveDir: 0, attackJustPressed: false, guardHeld: false, dashJustPressed: false },
    });
  }
  assert.equal(mpState.player.hp, mpState.player.maxHp - GLADIATOR_WEAPONS.trident.damage);
  assert.equal(mpState.stats.p2CurrentCombo, 1);
  assert.equal(mpState.stats.p2MaxCombo, 1);

  // Now P2 executes a timed guard to perfect-parry P1's Gladius strike
  mpState.hitstopTimer = 0;
  mpState.player.x = -0.7;
  mpState.bot.x = 0.7;
  mpState.bot.phase = 'IDLE';
  mpState.bot.isGuarding = false;
  mpState.bot.guardTimer = 0;
  mpState.player.phase = 'ACTIVE';
  mpState.player.phaseTimer = 0.03;
  mpState.player.phaseDuration = 0.11;
  mpState.player.hasRegisteredHit = false;

  stepDuelSimulation(mpState, 0.016, {
    ...idleInputs,
    p2Inputs: { moveDir: 0, attackJustPressed: false, guardHeld: true, dashJustPressed: false },
  });
  assert.equal(mpState.player.phase, 'STUNNED');
  assert.equal(mpState.stats.p2PerfectParries, 1);
});

test('Heavy attack deals weapon moveset multiplier damage, drains heavy guard stamina, and triggers GUARD_BREAK', () => {
  // 1. Clean heavy strike with Gladius (16 * 1.56 = 25 dmg)
  const heavyState = createInitialDuelState('playing', 'gladius');
  heavyState.player.x = 0;
  heavyState.bot.x = 1.9;
  stepDuelSimulation(heavyState, 0.016, {
    ...idleInputs,
    heavyAttackJustPressed: true,
    attackDirection: 'high',
  });
  assert.equal(heavyState.player.attackKind, 'heavy');
  assert.equal(heavyState.player.attackDirection, 'high');
  assert.equal(heavyState.player.stamina, 100 - GLADIATOR_WEAPONS.gladius.moveset.heavyStaminaCost);

  for (let i = 0; i < 6; i++) {
    stepDuelSimulation(heavyState, 0.04, idleInputs);
  }
  assert.equal(
    heavyState.bot.hp,
    100 - Math.round(GLADIATOR_WEAPONS.gladius.damage * GLADIATOR_WEAPONS.gladius.moveset.heavyDamageMult)
  );

  // 2. Heavy HIGH strike against late LOW guard with low stamina triggers GUARD_BREAK
  const breakState = createInitialDuelState('playing', 'golok', 'pedang', 'jawa_pandai', 'majapahit_desa');
  breakState.player.x = 0;
  breakState.bot.x = 1.7;
  breakState.bot.isGuarding = true;
  breakState.bot.guardDirection = 'low';
  breakState.bot.guardTimer = 0.35; // past parry window
  breakState.bot.stamina = 18;
  breakState.player.phase = 'ACTIVE';
  breakState.player.attackKind = 'heavy';
  breakState.player.attackDirection = 'high';
  breakState.player.phaseTimer = 0.04;
  breakState.player.phaseDuration = 0.11;
  breakState.player.hasRegisteredHit = false;

  stepDuelSimulation(breakState, 0.016, idleInputs);
  assert.equal(breakState.bot.phase, 'STUNNED');
  assert.equal(breakState.bot.isGuarding, false);
  assert.ok(breakState.events.some((e) => e.type === 'GUARD_BREAK'));
});

test('Feint cancels WINDUP cleanly into IDLE, costs feint stamina, deals 0 damage, and Trident low reach hits extended target', () => {
  const state = createInitialDuelState('playing', 'trident');
  state.player.x = -1.65;
  state.bot.x = 1.65; // 3.30m apart: > 3.15m base Trident, <= 3.35m Trident low thrust reach!

  // Start windup, advance 25%, then feint cancel -> returns to IDLE and emits FEINT
  stepDuelSimulation(state, 0.016, { ...idleInputs, attackJustPressed: true, attackDirection: 'low' });
  assert.equal(state.player.phase, 'WINDUP');
  const staminaAfterWindup = state.player.stamina;

  stepDuelSimulation(state, 0.03, idleInputs);
  stepDuelSimulation(state, 0.016, { ...idleInputs, feintJustPressed: true });
  assert.equal(state.player.phase, 'IDLE');
  assert.equal(state.player.stamina, staminaAfterWindup - 9);
  assert.equal(state.bot.hp, 100);
  assert.ok(state.events.some((e) => e.type === 'FEINT'));

  // Clear feint cooldown & execute Trident low strike at 3.30m
  state.player.feintCooldown = 0;
  stepDuelSimulation(state, 0.016, { ...idleInputs, attackJustPressed: true, attackDirection: 'low' });
  for (let i = 0; i < 6; i++) {
    stepDuelSimulation(state, 0.04, idleInputs);
  }
  assert.ok(state.bot.hp < 100, 'Trident low attack should connect at 3.30m using lowReachBonus');
});

test('Parry anti-flicker cooldown prevents instant guard drop and re-raise spamming', () => {
  const state = createInitialDuelState('playing');
  state.player.x = 0;
  state.bot.x = 1.7;

  // Raise guard, then drop guard (sets parryCooldown = 0.14)
  stepDuelSimulation(state, 0.016, { ...idleInputs, guardHeld: true });
  assert.equal(state.player.isGuarding, true);
  stepDuelSimulation(state, 0.016, { ...idleInputs, guardHeld: false });
  assert.equal(state.player.isGuarding, false);
  assert.ok(state.player.parryCooldown > 0);

  // Immediately flickering guard back up starts guardTimer elevated (not 0)
  stepDuelSimulation(state, 0.016, { ...idleInputs, guardHeld: true });
  assert.ok(state.player.guardTimer >= 0.15, `Expected anti-flicker elevated guardTimer, got ${state.player.guardTimer}`);
});

test('Sengoku Bamboo Forest pairs Ronin vs Clan Guardian asymmetrically and supports Katana & Yari combat perks', () => {
  const state = createInitialDuelState('title');
  const sengokuSwitch = setPlayerLocation(state, 'sengoku_bamboo');
  assert.equal(sengokuSwitch.changedEra, true);
  assert.equal(state.location, 'sengoku_bamboo');
  assert.equal(state.player.character, 'samurai_ronin');
  assert.equal(state.player.weapon, 'katana');
  assert.equal(state.bot.character, 'samurai_guardian');
  assert.equal(state.bot.weapon, 'yari');

  // Switching to Clan Guardian automatically swaps solo bot rival to The Ronin
  assert.equal(setPlayerCharacter(state, 'samurai_guardian', true), true);
  assert.equal(state.player.weapon, 'yari');
  assert.equal(state.player.maxHp, GLADIATOR_CHARACTERS.samurai_guardian.maxHp);
  assert.equal(state.bot.character, 'samurai_ronin');
  assert.equal(state.bot.weapon, 'katana');

  // 1. Ronin counterDamageMult (1.75x) amplifies Katana hit against STUNNED rival
  const roninCounterState = createInitialDuelState(
    'playing',
    'katana',
    'yari',
    'samurai_ronin',
    'sengoku_bamboo',
    'normal'
  );
  roninCounterState.player.x = 0;
  roninCounterState.bot.x = 1.8;
  roninCounterState.bot.phase = 'STUNNED';
  roninCounterState.bot.phaseTimer = 0;
  roninCounterState.bot.phaseDuration = 0.8;
  const startBotHp = roninCounterState.bot.hp;

  stepDuelSimulation(roninCounterState, 0.016, { ...idleInputs, attackJustPressed: true });
  for (let i = 0; i < 5; i++) {
    stepDuelSimulation(roninCounterState, 0.04, idleInputs);
  }
  const expectedCounterDamage = Math.round(
    GLADIATOR_WEAPONS.katana.damage *
      GLADIATOR_CHARACTERS.samurai_ronin.damageMult *
      (GLADIATOR_CHARACTERS.samurai_ronin.counterDamageMult ?? 1)
  );
  assert.equal(roninCounterState.bot.hp, startBotHp - expectedCounterDamage);

  // 2. Yari + Clan Guardian hits from 3.45m (3.38 + 0.14 = 3.52m) where Katana whiffs
  const katanaWhiffState = createInitialDuelState(
    'playing',
    'katana',
    'yari',
    'samurai_ronin',
    'sengoku_bamboo',
    'normal'
  );
  katanaWhiffState.player.x = -1.725;
  katanaWhiffState.bot.x = 1.725; // 3.45m apart
  const whiffHpBefore = katanaWhiffState.bot.hp;
  stepDuelSimulation(katanaWhiffState, 0.016, { ...idleInputs, attackJustPressed: true });
  for (let i = 0; i < 5; i++) stepDuelSimulation(katanaWhiffState, 0.04, idleInputs);
  assert.equal(katanaWhiffState.bot.hp, whiffHpBefore);

  const yariReachState = createInitialDuelState(
    'playing',
    'yari',
    'katana',
    'samurai_guardian',
    'sengoku_bamboo',
    'normal'
  );
  yariReachState.player.x = -1.725;
  yariReachState.bot.x = 1.725; // 3.45m apart
  const yariHpBefore = yariReachState.bot.hp;
  stepDuelSimulation(yariReachState, 0.016, { ...idleInputs, attackJustPressed: true });
  for (let i = 0; i < 6; i++) stepDuelSimulation(yariReachState, 0.045, idleInputs);
  assert.ok(yariReachState.bot.hp < yariHpBefore, 'Clan Guardian with Yari should land strike at 3.45m');
});

test('simultaneous ACTIVE strikes inside range trigger SWORD_CLASH with mutual recoil and 0 HP damage', () => {
  const clashState = createInitialDuelState(
    'playing',
    'katana',
    'katana',
    'samurai_ronin',
    'sengoku_bamboo',
    'normal'
  );
  clashState.player.x = -0.9;
  clashState.bot.x = 0.9; // 1.8m apart, overlapping active strike range
  const pHpBefore = clashState.player.hp;
  const bHpBefore = clashState.bot.hp;

  clashState.player.phase = 'ACTIVE';
  clashState.player.phaseTimer = 0.03;
  clashState.player.phaseDuration = 0.1;
  clashState.player.hasRegisteredHit = false;

  clashState.bot.phase = 'ACTIVE';
  clashState.bot.phaseTimer = 0.03;
  clashState.bot.phaseDuration = 0.1;
  clashState.bot.hasRegisteredHit = false;

  stepDuelSimulation(clashState, 0.016, idleInputs);

  assert.ok(clashState.events.some((e) => e.type === 'SWORD_CLASH'), 'Expected SWORD_CLASH event');
  assert.equal(clashState.player.hp, pHpBefore);
  assert.equal(clashState.bot.hp, bHpBefore);
  assert.equal(clashState.player.phase, 'RECOVERY');
  assert.equal(clashState.bot.phase, 'RECOVERY');
  assert.ok(clashState.player.vx < 0 && clashState.bot.vx > 0, 'Both duelists should recoil apart');
  assert.ok(clashState.hitstopTimer > 0, 'Sword clash should trigger brief impact hitstop');
});

test('2D locomotion supports lateral strafe, diagonal movement, and sudden-stop balance recovery', () => {
  const state = createInitialDuelState('playing', 'katana', 'katana', 'samurai_ronin', 'sengoku_bamboo');
  state.player.x = -1.5;
  state.player.z = 0;

  // 1. Lateral strafe right (+Z for facing +1)
  for (let i = 0; i < 10; i++) {
    stepDuelSimulation(state, 0.03, { ...idleInputs, strafeDir: 1 });
  }
  assert.ok(state.player.z > 0.35, `Expected positive z strafe displacement, got ${state.player.z}`);
  assert.equal(classifyFighterMovementState(state.player, 1), 'STRAFE_RIGHT');

  // 2. Diagonal forward + left movement
  for (let i = 0; i < 8; i++) {
    stepDuelSimulation(state, 0.03, { ...idleInputs, moveDir: 1, strafeDir: -1 });
  }
  assert.equal(classifyFighterMovementState(state.player, 1), 'DIAGONAL_MOVE');

  // 3. Sudden stop triggers stopRecoveryTimer & STOP_RECOVER classification
  let sawStopRecover = false;
  for (let i = 0; i < 12; i++) {
    stepDuelSimulation(state, 0.025, idleInputs);
    if (classifyFighterMovementState(state.player, 1) === 'STOP_RECOVER') {
      sawStopRecover = true;
      break;
    }
  }
  assert.ok(sawStopRecover, 'Sudden stop from high speed should enter STOP_RECOVER state');
});

test('torso evade slips laterally out of linear thrust corridor and emits EVADE', () => {
  const state = createInitialDuelState('playing', 'katana', 'yari', 'samurai_ronin', 'sengoku_bamboo');
  state.player.x = -0.9;
  state.player.z = 0;
  state.bot.x = 1.0;
  state.bot.z = 0;

  // Player evades laterally left while bot executes linear thrust
  stepDuelSimulation(state, 0.016, {
    ...idleInputs,
    evadeJustPressed: true,
    strafeDir: -1,
    p2Inputs: {
      ...idleInputs,
      attackJustPressed: true,
      attackPattern: 'thrust',
    },
  });
  assert.equal(classifyFighterMovementState(state.player, 1), 'EVADE_SLIP');
  assert.ok(state.events.some((e) => e.type === 'EVADE'));
  assert.equal(state.player.hp, state.player.maxHp);

  for (let i = 0; i < 6; i++) {
    stepDuelSimulation(state, 0.03, idleInputs);
  }
  assert.ok(Math.abs(state.player.z) > 0.25, 'Evade slip should displace fighter laterally on z');
});

test('all 4 distinct attack patterns, feint cancel visual timer, and active deflect timer work deterministically', () => {
  const patterns: AttackPattern[] = ['horizontal', 'vertical', 'diagonal', 'thrust'];
  for (const pat of patterns) {
    const state = createInitialDuelState('playing', 'katana', 'katana', 'samurai_ronin', 'sengoku_bamboo');
    state.player.x = -0.9;
    state.bot.x = 0.9;
    stepDuelSimulation(state, 0.016, {
      ...idleInputs,
      attackJustPressed: true,
      attackPattern: pat,
    });
    assert.equal(state.player.attackPattern, pat);
    assert.equal(
      classifyFighterMovementState(state.player, 1),
      pat === 'horizontal'
        ? 'ATK_HORIZONTAL'
        : pat === 'vertical'
        ? 'ATK_VERTICAL'
        : pat === 'diagonal'
        ? 'ATK_DIAGONAL'
        : 'ATK_THRUST'
    );
  }

  // Feint cancel triggers FEINT_CANCEL timer
  const feintState = createInitialDuelState('playing', 'katana', 'katana', 'samurai_ronin', 'sengoku_bamboo');
  stepDuelSimulation(feintState, 0.016, { ...idleInputs, heavyAttackJustPressed: true, attackPattern: 'vertical' });
  stepDuelSimulation(feintState, 0.03, idleInputs);
  stepDuelSimulation(feintState, 0.016, { ...idleInputs, feintJustPressed: true });
  assert.equal(classifyFighterMovementState(feintState.player, 1), 'FEINT_CANCEL');
  assert.ok(feintState.player.feintVisualTimer > 0.15);

  // Guard deflect triggers DEFLECT_PARRY timer
  const parryState = createInitialDuelState('playing', 'katana', 'katana', 'samurai_ronin', 'sengoku_bamboo');
  parryState.player.x = -0.8;
  parryState.bot.x = 0.8;
  parryState.bot.phase = 'ACTIVE';
  parryState.bot.phaseTimer = 0.05;
  parryState.bot.phaseDuration = 0.1;
  parryState.bot.attackDirection = 'mid';
  parryState.player.isGuarding = true;
  parryState.player.guardTimer = 0.04; // inside PERFECT_PARRY_WINDOW
  parryState.player.guardDirection = 'mid';
  stepDuelSimulation(parryState, 0.016, { ...idleInputs, guardHeld: true });
  assert.ok(parryState.player.deflectTimer > 0.2);
  assert.equal(classifyFighterMovementState(parryState.player, 1), 'DEFLECT_PARRY');
});

test('Movement Reference mode keeps fighters alive and exercises every reference movement state', () => {
  assert.equal(REFERENCE_MOVES.length, 19);
  for (const move of REFERENCE_MOVES) {
    const state = createInitialDuelState(
      'playing',
      'katana',
      'katana',
      'samurai_ronin',
      'sengoku_bamboo',
      'normal',
      0,
      false,
      'reference'
    );
    state.player.x = -1.1;
    state.bot.x = 1.05;
    let sawExpected = move.expectedState === 'IDLE_STANCE';
    let prevT = 0;
    const steps = Math.ceil(move.durationSec / 0.025);
    for (let i = 1; i <= steps; i++) {
      const nextT = i * 0.025;
      const sched = generateReferenceDemoInputs(move.id, nextT, prevT, state);
      prevT = nextT;
      stepDuelSimulation(state, 0.025, { ...sched.p1Inputs, p2Inputs: sched.p2Inputs });
      const cls = classifyFighterMovementState(state.player, 1);
      if (cls === move.expectedState) {
        sawExpected = true;
      }
    }
    assert.ok(sawExpected, `Reference move "${move.id}" never entered expected state "${move.expectedState}"`);
    assert.equal(state.winner, null, 'Reference mode must never end in KO winner');
    assert.ok(state.bot.hp > 0 && state.player.hp > 0);
  }
});





