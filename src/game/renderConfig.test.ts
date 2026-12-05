import test from 'node:test';
import assert from 'node:assert/strict';
import {
  FixedRingPool,
  FpsMonitor,
  getGraphicsQualitySpec,
  getNextGraphicsQualityId,
  GRAPHICS_QUALITY_LIST,
} from './renderConfig.ts';

test('graphics quality specs scale monotonically from low to high', () => {
  assert.equal(GRAPHICS_QUALITY_LIST.length, 3);
  const low = getGraphicsQualitySpec('low');
  const med = getGraphicsQualitySpec('medium');
  const high = getGraphicsQualitySpec('high');

  assert.equal(low.shadowsEnabled, false);
  assert.equal(med.shadowsEnabled, true);
  assert.equal(high.shadowsEnabled, true);

  assert.ok(low.maxPixelRatio < med.maxPixelRatio);
  assert.ok(med.maxPixelRatio < high.maxPixelRatio);
  assert.ok(low.shadowMapSize < med.shadowMapSize);
  assert.ok(med.shadowMapSize < high.shadowMapSize);
  assert.ok(low.dustCount < med.dustCount);
  assert.ok(med.dustCount < high.dustCount);
  assert.ok(low.anisotropyCap < med.anisotropyCap);
  assert.ok(med.anisotropyCap < high.anisotropyCap);
  assert.ok(low.ambientAnimIntervalSec >= med.ambientAnimIntervalSec);
  assert.ok(med.ambientAnimIntervalSec >= high.ambientAnimIntervalSec);
});

test('getNextGraphicsQualityId cycles cleanly low -> medium -> high -> low', () => {
  assert.equal(getNextGraphicsQualityId('low'), 'medium');
  assert.equal(getNextGraphicsQualityId('medium'), 'high');
  assert.equal(getNextGraphicsQualityId('high'), 'low');
});

test('FpsMonitor computes accurate rolling FPS, low1Fps, and ignores invalid/tab-pause deltas', () => {
  const monitor = new FpsMonitor(20);
  assert.equal(monitor.getStats().sampleCount, 0);
  assert.equal(monitor.getStats().fps, 0);

  // Reject invalid samples
  monitor.recordFrame(0);
  monitor.recordFrame(-16);
  monitor.recordFrame(Number.NaN);
  assert.equal(monitor.getStats().sampleCount, 0);

  // Feed 19 steady 60Hz frames (~16.666ms) and 1 slow frame (40ms)
  for (let i = 0; i < 19; i++) {
    monitor.recordFrame(16.666);
  }
  monitor.recordFrame(40);

  const stats = monitor.getStats();
  assert.equal(stats.sampleCount, 20);
  assert.ok(stats.fps >= 54 && stats.fps <= 60, `Expected ~56 FPS, got ${stats.fps}`);
  assert.ok(stats.low1Fps <= 26, `Expected low1Fps around 25, got ${stats.low1Fps}`);

  // Extreme background pause delta (>10s) should clamp to 250ms, not tank FPS to 0
  monitor.recordFrame(25000);
  const afterPause = monitor.getStats();
  assert.ok(afterPause.frameTimeMs < 40);

  monitor.reset();
  assert.equal(monitor.getStats().sampleCount, 0);
  assert.equal(monitor.getStats().fps, 0);
});

test('FixedRingPool reuses inactive slots before wrapping around oldest active slot', () => {
  const pool = new FixedRingPool<{ active: boolean; tag: number }>(3, () => ({
    active: false,
    tag: 0,
  }));

  const a = pool.acquire();
  a.item.active = true;
  a.item.tag = 1;

  const b = pool.acquire();
  b.item.active = true;
  b.item.tag = 2;

  assert.equal(pool.getActiveCount(), 2);

  // Free slot 0, then acquire twice -> first gets slot 2 (inactive), second reuses slot 0 (inactive)
  a.item.active = false;
  const c = pool.acquire();
  c.item.active = true;
  c.item.tag = 3;
  assert.equal(c.index, 2);

  const d = pool.acquire();
  d.item.active = true;
  d.item.tag = 4;
  assert.equal(d.index, 0);
  assert.equal(pool.getActiveCount(), 3);

  // Pool now full: acquiring overwrites next slot in ring without throwing
  const e = pool.acquire();
  e.item.tag = 5;
  assert.equal(pool.getActiveCount(), 3);

  pool.reset();
  assert.equal(pool.getActiveCount(), 0);
});
