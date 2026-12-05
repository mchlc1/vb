import test from 'node:test';
import assert from 'node:assert/strict';
import { MultiplayerRoomManager, type ClientTransport } from './multiplayerRoomManager.ts';
import type { ServerWsMessage } from '../src/game/multiplayerProtocol.ts';

function createMockTransport(): { transport: ClientTransport; sent: ServerWsMessage[] } {
  const sent: ServerWsMessage[] = [];
  return {
    sent,
    transport: {
      send: (msg) => {
        sent.push(msg);
      },
    },
  };
}

test('MultiplayerRoomManager creates room, joins P2, enforces Host-only Majapahit era sync, and starts countdown', () => {
  const mgr = new MultiplayerRoomManager();
  const p1 = createMockTransport();
  const p2 = createMockTransport();

  mgr.registerConnection(p1.transport);
  mgr.registerConnection(p2.transport);

  mgr.handleMessage(p1.transport, {
    type: 'room:create',
    clientId: 'p1-tab',
    name: 'Arjuna',
    location: 'colosseum',
    character: 'murmillo',
    weapon: 'gladius',
  });

  const joined1 = p1.sent.find((m) => m.type === 'room:joined');
  assert.ok(joined1 && joined1.type === 'room:joined');
  assert.equal(joined1.slot, 1);
  const code = joined1.code;

  // P2 joins by code
  mgr.handleMessage(p2.transport, {
    type: 'room:join',
    code,
    clientId: 'p2-tab',
    name: 'Bima',
    character: 'retiarius',
    weapon: 'trident',
  });
  const joined2 = p2.sent.find((m) => m.type === 'room:joined');
  assert.ok(joined2 && joined2.type === 'room:joined');
  assert.equal(joined2.slot, 2);

  // Non-host P2 cannot change location
  mgr.handleMessage(p2.transport, { type: 'room:set_location', location: 'majapahit_kotaraja' });
  assert.ok(p2.sent.some((m) => m.type === 'error'));
  assert.equal(mgr.getRoomSnapshot(code)?.location, 'colosseum');

  // Host switches arena to Majapahit Kotaraja -> both players adapt to Majapahit era loadouts
  mgr.handleMessage(p1.transport, { type: 'room:set_location', location: 'majapahit_kotaraja' });
  const snapAfterEra = mgr.getRoomSnapshot(code);
  assert.equal(snapAfterEra?.location, 'majapahit_kotaraja');
  assert.equal(snapAfterEra?.players[1]?.character, 'jawa_pengembara');
  assert.equal(snapAfterEra?.players[2]?.character, 'jawa_pengembara');

  // Both ready up -> starts 3-second countdown
  mgr.handleMessage(p1.transport, { type: 'room:set_ready', ready: true });
  assert.equal(mgr.getRoomSnapshot(code)?.status, 'waiting');
  mgr.handleMessage(p2.transport, { type: 'room:set_ready', ready: true });
  assert.equal(mgr.getRoomSnapshot(code)?.status, 'countdown');
  assert.ok(p1.sent.some((m) => m.type === 'duel:start'));
  assert.ok(p2.sent.some((m) => m.type === 'duel:start'));
});

test('Authoritative tickRooms advances countdown to playing, processes duel:input combat KO, and supports 2/2 rematch', () => {
  const mgr = new MultiplayerRoomManager();
  const p1 = createMockTransport();
  const p2 = createMockTransport();

  mgr.handleMessage(p1.transport, {
    type: 'room:create',
    clientId: 'c1',
    name: 'P1',
    location: 'colosseum',
    character: 'hoplomachus',
    weapon: 'hasta',
  });
  const code = (p1.sent.find((m) => m.type === 'room:joined') as Extract<ServerWsMessage, { type: 'room:joined' }>).code;

  mgr.handleMessage(p2.transport, {
    type: 'room:join',
    code,
    clientId: 'c2',
    name: 'P2',
    character: 'thraex',
    weapon: 'sica',
  });
  mgr.handleMessage(p1.transport, { type: 'room:set_ready', ready: true });
  mgr.handleMessage(p2.transport, { type: 'room:set_ready', ready: true });

  // Advance 3.1s across 60Hz ticks to clear 3-2-1 countdown
  for (let i = 0; i < 65; i++) {
    mgr.tickRooms(0.05, 1000 + i * 50);
  }
  assert.equal(mgr.getRoomSnapshot(code)?.status, 'playing');

  // Position fighters close and let P1 land a lethal blow on low-HP P2
  const duel = mgr.getRoomDuelState(code)!;
  duel.player.x = -0.8;
  duel.bot.x = 0.8;
  duel.bot.hp = 12;

  mgr.handleMessage(p1.transport, {
    type: 'duel:input',
    seq: 1,
    moveDir: 0,
    guardHeld: false,
    attackEdge: true,
    dashEdge: false,
  });

  for (let i = 0; i < 30; i++) {
    mgr.tickRooms(0.04, 5000 + i * 40);
  }
  assert.equal(duel.bot.hp, 0);
  assert.equal(duel.winner, 'player');
  assert.equal(mgr.getRoomSnapshot(code)?.status, 'gameover');

  // 1/2 rematch vote waits for 2/2, then restarts duel
  mgr.handleMessage(p1.transport, { type: 'room:rematch' });
  assert.equal(mgr.getRoomSnapshot(code)?.players[1]?.rematchRequested, true);
  assert.equal(mgr.getRoomSnapshot(code)?.status, 'gameover');

  mgr.handleMessage(p2.transport, { type: 'room:rematch' });
  assert.equal(mgr.getRoomSnapshot(code)?.status, 'countdown');
});

test('Disconnect grace period forfeits match after 10s without reconnect', () => {
  const mgr = new MultiplayerRoomManager();
  const p1 = createMockTransport();
  const p2 = createMockTransport();

  mgr.handleMessage(p1.transport, {
    type: 'room:create',
    clientId: 'd1',
    name: 'Host',
    location: 'colosseum',
    character: 'murmillo',
    weapon: 'gladius',
  });
  const code = (p1.sent.find((m) => m.type === 'room:joined') as Extract<ServerWsMessage, { type: 'room:joined' }>).code;
  mgr.handleMessage(p2.transport, {
    type: 'room:join',
    code,
    clientId: 'd2',
    name: 'Guest',
    character: 'retiarius',
    weapon: 'trident',
  });
  mgr.handleMessage(p1.transport, { type: 'room:set_ready', ready: true });
  mgr.handleMessage(p2.transport, { type: 'room:set_ready', ready: true });

  mgr.unregisterConnection(p2.transport, 1000);
  assert.equal(mgr.getRoomSnapshot(code)?.players[2]?.connected, false);
  mgr.tickRooms(0.016, 5000); // 4s elapsed -> still waiting grace period
  assert.equal(mgr.getRoomSnapshot(code)?.status, 'countdown');

  mgr.tickRooms(0.016, 12000); // 11s elapsed -> P1 wins by walkover
  assert.equal(mgr.getRoomSnapshot(code)?.status, 'gameover');
  assert.equal(mgr.getRoomDuelState(code)?.winner, 'player');
});

test('room:create honors unused preferredCode for deterministic P2P host codes', () => {
  const mgr = new MultiplayerRoomManager();
  const p1 = createMockTransport();
  mgr.handleMessage(p1.transport, {
    type: 'room:create',
    clientId: 'p2p-host',
    name: 'HostP2P',
    location: 'majapahit_desa',
    character: 'jawa_pengembara',
    weapon: 'keris',
    preferredCode: 'NUSA9',
  });
  const joined = p1.sent.find((m) => m.type === 'room:joined');
  assert.ok(joined && joined.type === 'room:joined');
  assert.equal(joined.code, 'NUSA9');
  assert.equal(mgr.getRoomSnapshot('NUSA9')?.location, 'majapahit_desa');
});
