export type GraphicsQualityId = 'low' | 'medium' | 'high';

export interface GraphicsQualitySpec {
  id: GraphicsQualityId;
  label: string;
  shortLabel: string;
  maxPixelRatio: number;
  shadowsEnabled: boolean;
  shadowMapSize: number;
  dustCount: number;
  ambientAnimIntervalSec: number;
  anisotropyCap: number;
  envMapIntensity: number;
}

export const GRAPHICS_QUALITY_LIST: readonly GraphicsQualitySpec[] = [
  {
    id: 'low',
    label: 'Rendah',
    shortLabel: 'LOW',
    maxPixelRatio: 1.0,
    shadowsEnabled: false,
    shadowMapSize: 512,
    dustCount: 24,
    ambientAnimIntervalSec: 0.08,
    anisotropyCap: 2,
    envMapIntensity: 0.18,
  },
  {
    id: 'medium',
    label: 'Sedang',
    shortLabel: 'MED',
    maxPixelRatio: 1.5,
    shadowsEnabled: true,
    shadowMapSize: 1024,
    dustCount: 52,
    ambientAnimIntervalSec: 0.033,
    anisotropyCap: 4,
    envMapIntensity: 0.22,
  },
  {
    id: 'high',
    label: 'Tinggi',
    shortLabel: 'HIGH',
    maxPixelRatio: 2.0,
    shadowsEnabled: true,
    shadowMapSize: 2048,
    dustCount: 80,
    ambientAnimIntervalSec: 0,
    anisotropyCap: 8,
    envMapIntensity: 0.24,
  },
] as const;

const QUALITY_MAP: Record<GraphicsQualityId, GraphicsQualitySpec> = {
  low: GRAPHICS_QUALITY_LIST[0],
  medium: GRAPHICS_QUALITY_LIST[1],
  high: GRAPHICS_QUALITY_LIST[2],
};

const STORAGE_KEY = 'aether_blade_graphics_quality_v1';

export function getGraphicsQualitySpec(id: GraphicsQualityId): GraphicsQualitySpec {
  return QUALITY_MAP[id] ?? QUALITY_MAP.high;
}

export function getNextGraphicsQualityId(current: GraphicsQualityId): GraphicsQualityId {
  if (current === 'low') return 'medium';
  if (current === 'medium') return 'high';
  return 'low';
}

export function loadSavedGraphicsQuality(fallback: GraphicsQualityId = 'high'): GraphicsQualityId {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return fallback;
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw === 'low' || raw === 'medium' || raw === 'high') {
      return raw;
    }
    return fallback;
  } catch {
    return fallback;
  }
}

export function saveGraphicsQuality(id: GraphicsQualityId): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(STORAGE_KEY, id);
  } catch {
    // Ignore storage quota or sandbox restrictions
  }
}

export interface FpsStats {
  fps: number;
  low1Fps: number;
  frameTimeMs: number;
  sampleCount: number;
}

export interface RenderMetricsSnapshot extends FpsStats {
  drawCalls: number;
  triangles: number;
  quality: GraphicsQualityId;
}

/**
 * Zero-GC fixed-capacity rolling frame-time monitor.
 */
export class FpsMonitor {
  private readonly samples: Float64Array;
  private readonly sortedScratch: Float64Array;
  private cursor = 0;
  private count = 0;
  private runningSumMs = 0;

  constructor(capacity = 60) {
    const cap = Math.max(8, Math.floor(capacity));
    this.samples = new Float64Array(cap);
    this.sortedScratch = new Float64Array(cap);
  }

  recordFrame(deltaMs: number): void {
    if (!Number.isFinite(deltaMs) || deltaMs <= 0) return;
    // Clamp extreme tab-switch pauses so 1 background pause doesn't poison telemetry
    const clampedMs = Math.min(250, Math.max(1, deltaMs));
    const cap = this.samples.length;

    if (this.count < cap) {
      this.samples[this.cursor] = clampedMs;
      this.runningSumMs += clampedMs;
      this.count++;
    } else {
      this.runningSumMs -= this.samples[this.cursor];
      this.samples[this.cursor] = clampedMs;
      this.runningSumMs += clampedMs;
    }
    this.cursor = (this.cursor + 1) % cap;
  }

  getStats(): FpsStats {
    if (this.count === 0) {
      return { fps: 0, low1Fps: 0, frameTimeMs: 0, sampleCount: 0 };
    }
    const avgMs = this.runningSumMs / this.count;
    const fps = avgMs > 0 ? Math.round(1000 / avgMs) : 0;

    // Copy active window into pre-allocated scratch buffer to find slow-frame percentile (zero GC)
    let maxMs = 0;
    for (let i = 0; i < this.count; i++) {
      const v = this.samples[i];
      this.sortedScratch[i] = v;
      if (v > maxMs) maxMs = v;
    }
    // Simple partial selection for 95th percentile slowest frame
    const sub = this.sortedScratch.subarray(0, this.count);
    sub.sort();
    const slowIdx = Math.min(this.count - 1, Math.floor(this.count * 0.95));
    const slowMs = sub[slowIdx] || maxMs;
    const low1Fps = slowMs > 0 ? Math.round(1000 / slowMs) : 0;

    return {
      fps,
      low1Fps,
      frameTimeMs: Math.round(avgMs * 10) / 10,
      sampleCount: this.count,
    };
  }

  reset(): void {
    this.cursor = 0;
    this.count = 0;
    this.runningSumMs = 0;
    this.samples.fill(0);
  }
}

export interface PoolableItem {
  active: boolean;
}

/**
 * Fixed-capacity pre-allocated ring pool to guarantee zero runtime heap churn.
 */
export class FixedRingPool<T extends PoolableItem> {
  readonly items: readonly T[];
  private cursor = 0;

  constructor(capacity: number, factory: (index: number) => T) {
    const cap = Math.max(1, Math.floor(capacity));
    const list: T[] = [];
    for (let i = 0; i < cap; i++) {
      list.push(factory(i));
    }
    this.items = list;
  }

  acquire(): { item: T; index: number } {
    const len = this.items.length;
    // Prefer an inactive slot first before overwriting the oldest active item
    for (let offset = 0; offset < len; offset++) {
      const idx = (this.cursor + offset) % len;
      if (!this.items[idx].active) {
        this.cursor = (idx + 1) % len;
        return { item: this.items[idx], index: idx };
      }
    }
    const idx = this.cursor;
    this.cursor = (idx + 1) % len;
    return { item: this.items[idx], index: idx };
  }

  getActiveCount(): number {
    let n = 0;
    for (let i = 0; i < this.items.length; i++) {
      if (this.items[i].active) n++;
    }
    return n;
  }

  reset(): void {
    for (let i = 0; i < this.items.length; i++) {
      this.items[i].active = false;
    }
    this.cursor = 0;
  }
}
