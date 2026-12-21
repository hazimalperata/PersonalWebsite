import { clamp } from "./common";
import type { FrameInput } from "./types";

/**
 * Motion energy: one smoothed number (0..1) that says how much is moving right now. Every light effect of the lit
 * variants reads it, so "the light follows the movement" is literally one value that can be checked.
 *
 * Inputs, per frame: pointer speed (from the already eased pointer), scroll speed, plus whatever the variant adds
 * (the object's own turn rate, the travel of its pieces). The raw sum passes a small dead zone (the slow idle sway
 * never lights anything), is squashed to 0..1, then smoothed with a fast attack and a slow release: it rises within
 * about 0.2 s and falls back over a few seconds, so nothing flickers and nothing flashes.
 */
export interface MotionExtra {
  /** Angular speed of the object in rad/s. */
  turn?: number;
  /** Travel of parts in mark units per second (Assembly). */
  travel?: number;
}

export interface MotionState {
  /** 0 at rest, 1 at the strongest movement. */
  energy: number;
  /** Smoothed pointer direction, x right, y up, scaled by how fast it moves (about -1..1). */
  dirX: number;
  dirY: number;
  /** Smoothed signed scroll velocity (positive: scrolling down, the section moves up). About -1..1. */
  scrollDir: number;
  /** Which part of the energy came from which input, each 0..1 (for effects that want to treat them differently). */
  pointer: number;
  scroll: number;
  turn: number;
}

export interface Motion {
  state: MotionState;
  step(f: FrameInput, extra?: MotionExtra): MotionState;
  reset(): void;
}

export const REST_DEADZONE = 0.13;
const ATTACK = 0.09; // seconds: time constant when rising
const RELEASE = 1.15; // seconds: time constant when falling

/** Maps a raw non-negative activity to 0..1 (smooth, never overshoots). */
export function squash(raw: number, gain = 1.1): number {
  return 1 - Math.exp(-Math.max(0, raw) * gain);
}

/** One-pole smoothing with different rates up and down. Safe for dt = 0. */
export function follow(current: number, target: number, dt: number, attack = ATTACK, release = RELEASE): number {
  const tau = target > current ? attack : release;
  const k = 1 - Math.exp(-Math.max(0, dt) / tau);
  return current + (target - current) * k;
}

export function createMotion(): Motion {
  const state: MotionState = { energy: 0, dirX: 0, dirY: 0, scrollDir: 0, pointer: 0, scroll: 0, turn: 0 };
  let px = NaN;
  let py = NaN;
  let sc = NaN;

  const step = (f: FrameInput, extra: MotionExtra = {}): MotionState => {
    const dt = Math.max(0, f.dt);
    // first frame: no previous values, so no speed
    if (Number.isNaN(px)) {
      px = f.px;
      py = f.py;
      sc = f.scroll;
    }
    const inv = dt > 1e-5 ? 1 / dt : 0;
    const vx = (f.px - px) * inv;
    const vy = (f.py - py) * inv;
    const vs = (f.scroll - sc) * inv;
    px = f.px;
    py = f.py;
    sc = f.scroll;

    const ps = Math.hypot(vx, vy);
    const pointerRaw = Math.max(0, ps - REST_DEADZONE);
    const scrollRaw = Math.max(0, Math.abs(vs) - REST_DEADZONE);
    const turnRaw = Math.max(0, Math.abs(extra.turn ?? 0) - 0.04);
    const travelRaw = Math.max(0, (extra.travel ?? 0) * 0.02 - REST_DEADZONE);

    const target = squash(pointerRaw * 0.9 + scrollRaw * 1.5 + turnRaw * 2.2 + travelRaw * 1.6);
    state.energy = clamp(follow(state.energy, target, dt), 0, 1);
    state.pointer = clamp(follow(state.pointer, squash(pointerRaw * 0.9), dt), 0, 1);
    state.scroll = clamp(follow(state.scroll, squash(scrollRaw * 1.5), dt), 0, 1);
    state.turn = clamp(follow(state.turn, squash(turnRaw * 2.2), dt), 0, 1);

    // direction: a velocity that is smoothed with the same fast-up, slow-down character, then scaled to about -1..1
    const dx = clamp(vx * 0.35, -1, 1);
    const dy = clamp(vy * 0.35, -1, 1);
    const ds = clamp(vs * 0.5, -1, 1);
    const kd = 1 - Math.exp(-dt / 0.16);
    const kr = 1 - Math.exp(-dt / 0.9);
    state.dirX += (dx - state.dirX) * (Math.abs(dx) > Math.abs(state.dirX) ? kd : kr);
    state.dirY += (dy - state.dirY) * (Math.abs(dy) > Math.abs(state.dirY) ? kd : kr);
    state.scrollDir += (ds - state.scrollDir) * (Math.abs(ds) > Math.abs(state.scrollDir) ? kd : kr);
    return state;
  };

  const reset = () => {
    px = py = sc = NaN;
    Object.assign(state, { energy: 0, dirX: 0, dirY: 0, scrollDir: 0, pointer: 0, scroll: 0, turn: 0 });
  };
  return { state, step, reset };
}

/**
 * A weighted follower: position with inertia and a touch of overshoot, so a light placed with it feels like it has
 * mass. `stiffness` and `damping` are per second; the defaults settle in about a second with one small overshoot.
 */
export class Spring {
  value: number;
  velocity = 0;
  constructor(
    initial = 0,
    private stiffness = 38,
    private damping = 8.5,
  ) {
    this.value = initial;
  }
  step(target: number, dt: number): number {
    // sub-steps keep the integration stable on slow frames
    const n = Math.max(1, Math.ceil(dt / 0.016));
    const h = dt / n;
    for (let i = 0; i < n; i++) {
      this.velocity += ((target - this.value) * this.stiffness - this.velocity * this.damping) * h;
      this.value += this.velocity * h;
    }
    return this.value;
  }
}
