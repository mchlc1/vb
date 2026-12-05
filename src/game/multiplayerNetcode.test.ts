import test from 'node:test';
import assert from 'node:assert/strict';
import { createInitialDuelState } from './combatEngine';
import { ClientNetcodeController } from './multiplayerNetcode';
import { serializeDuelSnapshot } from './multiplayerProtocol';

test('ClientNetcodeController rejects duplicate and stale duel:state snapshots', () => {
  const net = new ClientNetcodeController();
  const state = createInitialDuelState('playing', 'gladius', 'gladius', 'murmillo', 'colosseum', 'normal', 0, false, 'multiplayer', 'murmillo');

  const authState = createInitialDuelState('playing', 'gladius', 'gladius', 'murmillo', 'colosseum', 'normal', 0, false, 'multiplayer', 'murmillo');
  const startSnap = serializeDuelSnapshot(authState, 5, [], { 1: 0, 2: 0 }, 1000);
  assert.equal(net.ingestSnapshot(state, startSnap, true, 1, 1000), true);

  // Newer snapshot seq = 8 accepted
  authState.bot.hp = 85;
  const snap8 = serializeDuelSnapshot(authState, 8, [], { 1: 2, 2: 0 }, 1050);
  assert.equal(net.ingestSnapshot(state, snap8, false, 1, 1050), true);
  assert.equal(state.bot.hp, 85);

  // Stale seq = 7 and duplicate seq = 8 rejected without overwriting HP
  authState.bot.hp = 99;
  const stale7 = serializeDuelSnapshot(authState, 7, [], { 1: 1, 2: 0 }, 1060);
  const dup8 = serializeDuelSnapshot(authState, 8, [], { 1: 2, 2: 0 }, 1065);
  assert.equal(net.ingestSnapshot(state, stale7, false, 1, 1060), false);
  assert.equal(net.ingestSnapshot(state, dup8, false, 1, 1065), false);
  assert.equal(state.bot.hp, 85);
  assert.equal(net.getMetrics().droppedStaleSnapshots, 2);
});

test('ClientNetcodeController predicts local player movement and reconciles with server ackSeq while preserving server HP', () => {
  const net = new ClientNetcodeController();
  const clientState = createInitialDuelState('playing', 'gladius', 'gladius', 'murmillo', 'colosseum', 'normal', 0, false, 'multiplayer', 'murmillo');
  const serverState = createInitialDuelState('playing', 'gladius', 'gladius', 'murmillo', 'colosseum', 'normal', 0, false, 'multiplayer', 'murmillo');

  net.ingestSnapshot(clientState, serializeDuelSnapshot(serverState, 1, [], { 1: 0, 2: 0 }, 1000), true, 1, 1000);
  const startX = clientState.player.x;

  // Client predicts 5 frames moving right (+1) across seq 1..5 before server acknowledges up to seq 2
  for (let i = 1; i <= 5; i++) {
    net.stepRenderFrame(clientState, 0.016, 1, i, 1, false, false, false, 1000 + i * 16);
  }
  assert.ok(clientState.player.x > startX + 0.05, 'Local fighter should predict forward movement immediately');

  // Server snapshot arrives acknowledging only seq 2, AND server says player took authoritative damage (hp = 72)
  serverState.player.x = startX + 0.04;
  serverState.player.vx = 2.6;
  serverState.player.hp = 72;
  const snapAck2 = serializeDuelSnapshot(serverState, 2, [], { 1: 2, 2: 0 }, 1080);

  assert.equal(net.ingestSnapshot(clientState, snapAck2, false, 1, 1085), true);
  // Authoritative HP must always win
  assert.equal(clientState.player.hp, 72);
  // Pending unacknowledged frames (seq 3, 4, 5) remain queued & replayed past server x
  assert.equal(net.getMetrics().pendingInputCount, 3);
  assert.ok(clientState.player.x > serverState.player.x);
});

test('ClientNetcodeController interpolates remote fighter between snapshots and bounds extrapolation on packet loss', () => {
  const net = new ClientNetcodeController();
  net.setPingMs(60); // sets interpDelayMs > 30ms
  const clientState = createInitialDuelState('playing', 'gladius', 'gladius', 'murmillo', 'colosseum', 'normal', 0, false, 'multiplayer', 'murmillo');
  const serverState = createInitialDuelState('playing', 'gladius', 'gladius', 'murmillo', 'colosseum', 'normal', 0, false, 'multiplayer', 'murmillo');

  serverState.bot.x = 3.0;
  net.ingestSnapshot(clientState, serializeDuelSnapshot(serverState, 1, [], { 1: 0, 2: 0 }, 1000), true, 1, 1000);

  // Two remote snapshots received at t=1000 (x=3.0) and t=1100 (x=2.0)
  serverState.bot.x = 2.0;
  serverState.bot.vx = -5.0;
  net.ingestSnapshot(clientState, serializeDuelSnapshot(serverState, 2, [], { 1: 0, 2: 1 }, 1100), false, 1, 1100);

  // Render at t=1100 -> renderTimeMs ~ 1052ms (roughly midpoint between 1000 and 1100 -> interpolated ~2.48)
  net.stepRenderFrame(clientState, 0.016, 1, 1, 0, false, false, false, 1100);
  assert.ok(clientState.bot.x > 2.1 && clientState.bot.x < 2.9, `Expected interpolated x in (2.1, 2.9), got ${clientState.bot.x}`);

  // Simulate prolonged packet loss (render at t=2000 -> no new packets for 900ms)
  // Bounded extrapolation <= 0.14s * vx(-5.0) = -0.7m from x=2.0 -> remote.x must stay >= 1.3m (never fly away!)
  for (let step = 0; step < 12; step++) {
    net.stepRenderFrame(clientState, 0.05, 1, 1, 0, false, false, false, 1600 + step * 50);
  }
  assert.ok(clientState.bot.x >= 1.25 && clientState.bot.x <= 2.05, `Expected bounded extrapolation, got ${clientState.bot.x}`);
});
