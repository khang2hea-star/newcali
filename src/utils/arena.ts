import type { ArenaMode, ArenaResult } from '../types/training';

export interface ArenaModeConfig {
  id: ArenaMode;
  label: string;
  targetSeconds: number;
  targetReps: number | null;
  hint: string;
}

export const ARENA_MODES: ArenaModeConfig[] = [
  {
    id: '60s',
    label: '60 giây',
    targetSeconds: 60,
    targetReps: null,
    hint: 'Ai chống đẩy nhiều rep sạch hơn trong 60 giây sẽ thắng.',
  },
  {
    id: '90s',
    label: '90 giây',
    targetSeconds: 90,
    targetReps: null,
    hint: 'Thử thách sức bền ngực, vai & tay sau trong 90 giây.',
  },
  {
    id: 'race30',
    label: 'Đua 30 rep',
    targetSeconds: 180,
    targetReps: 30,
    hint: 'Ai chạm mốc 30 rep trước sẽ giành chiến thắng.',
  },
];

export function getArenaModeConfig(mode: ArenaMode): ArenaModeConfig {
  return ARENA_MODES.find((m) => m.id === mode) ?? ARENA_MODES[0];
}

export function generateRoomCode(randomFn: () => number = Math.random): string {
  const num = Math.floor(1000 + randomFn() * 9000);
  return `CALI-${num}`;
}

export function normalizeRoomCode(raw: string): string {
  const cleaned = raw.trim().toUpperCase().replace(/[^A-Z0-9-]/g, '');
  if (!cleaned) return '';
  if (cleaned.startsWith('CALI-')) return cleaned.slice(0, 9);
  if (/^\d{4}$/.test(cleaned)) return `CALI-${cleaned}`;
  return cleaned.slice(0, 12);
}

export const MATCHMAKING_SLOT_COUNT = 12;

export const ARENA_PEER_CONFIG = {
  config: {
    iceServers: [
      { urls: 'stun:stun.l.google.com:19302' },
      { urls: 'stun:stun1.l.google.com:19302' },
      { urls: 'stun:stun2.l.google.com:19302' },
    ],
  },
};

export function roomCodeToPeerId(code: string): string {
  const safe = normalizeRoomCode(code).toLowerCase().replace(/[^a-z0-9]/g, '');
  return `candoi-arena-v1-${safe}`;
}

export function matchmakingSlotPeerId(mode: ArenaMode, slot: number): string {
  const clampedSlot = Math.max(0, Math.min(MATCHMAKING_SLOT_COUNT - 1, Math.floor(slot)));
  return `candoi-arena-v1-q-${mode}-${clampedSlot}`;
}

export function buildMatchmakingOrder(slotCount: number = MATCHMAKING_SLOT_COUNT): number[] {
  const safeCount = Math.max(1, Math.floor(slotCount));
  return Array.from({ length: safeCount }, (_, i) => i);
}

export function evaluateArenaResult(
  myReps: number,
  opponentReps: number,
  isSolo: boolean
): ArenaResult {
  if (isSolo) return 'solo';
  if (myReps > opponentReps) return 'win';
  if (myReps < opponentReps) return 'loss';
  return 'draw';
}

export function formatArenaResultLabel(result: ArenaResult): string {
  if (result === 'win') return 'Thắng';
  if (result === 'loss') return 'Thua';
  if (result === 'draw') return 'Hòa';
  return 'Tự tập';
}

export interface MotionDetectorOutput {
  countedRep: boolean;
  phase: 'ready' | 'down' | 'up';
  depthPercent: number;
}

/**
 * Pure hysteresis peak/valley rep detector for push-ups using a normalized
 * vertical motion signal (0 = top/baseline, 1 = deepest down position).
 * Uses a cooldown debounce so jitter or camera flicker never double-counts.
 */
export class PushupMotionDetector {
  private baseline: number | null = null;
  private smoothed = 0;
  private phase: 'ready' | 'down' | 'up' = 'ready';
  private peakDelta = 0.04;
  private lastRepAt = -Infinity;
  private readonly cooldownMs: number;
  private readonly downThreshold: number;
  private readonly upThreshold: number;

  constructor(options?: {
    cooldownMs?: number;
    downThreshold?: number;
    upThreshold?: number;
  }) {
    this.cooldownMs = options?.cooldownMs ?? 650;
    this.downThreshold = options?.downThreshold ?? 0.62;
    this.upThreshold = options?.upThreshold ?? 0.35;
  }

  reset() {
    this.baseline = null;
    this.smoothed = 0;
    this.phase = 'ready';
    this.peakDelta = 0.04;
    this.lastRepAt = -Infinity;
  }

  pushSample(normalizedSignal: number, timestampMs: number): MotionDetectorOutput {
    if (!Number.isFinite(normalizedSignal)) {
      return { countedRep: false, phase: this.phase, depthPercent: 0 };
    }

    if (this.baseline === null) {
      this.baseline = normalizedSignal;
      this.smoothed = normalizedSignal;
      return { countedRep: false, phase: 'ready', depthPercent: 0 };
    }

    // Light exponential smoothing to suppress frame flicker while staying responsive
    this.smoothed = this.smoothed * 0.45 + normalizedSignal * 0.55;

    // Slowly track standing/plank high baseline while in ready/up state
    if (this.phase !== 'down' && this.smoothed < this.baseline) {
      this.baseline = this.baseline * 0.85 + this.smoothed * 0.15;
    } else if (this.phase === 'ready') {
      this.baseline = this.baseline * 0.992 + this.smoothed * 0.008;
    }

    const delta = Math.max(0, this.smoothed - this.baseline);

    // Adaptive amplitude calibration (keeps minimum meaningful movement floor)
    if (delta > this.peakDelta) {
      this.peakDelta = this.peakDelta * 0.4 + delta * 0.6;
    } else {
      this.peakDelta = Math.max(0.055, this.peakDelta * 0.997);
    }

    const depth = Math.min(1, delta / this.peakDelta);
    const depthPercent = Math.round(depth * 100);
    let countedRep = false;

    if (this.phase !== 'down' && depth >= this.downThreshold && delta >= 0.032) {
      this.phase = 'down';
    } else if (this.phase === 'down' && depth <= this.upThreshold) {
      if (timestampMs - this.lastRepAt >= this.cooldownMs) {
        countedRep = true;
        this.lastRepAt = timestampMs;
      }
      this.phase = 'up';
    }

    return {
      countedRep,
      phase: this.phase,
      depthPercent,
    };
  }
}
