/**
 * The contact mark's intro (variant 21, Assemble) as a pure function of intro time. No three.js in here: a timeline takes
 * seconds since the intro started and returns every number the scene needs (piece poses, rig turn, light levels), so
 * the tests can sample it. Everything ends at exactly `REST` at `duration`.
 *
 * Units: poses in mark units (the mark is 100 x 114), angles in radians, light levels relative to the resting
 * studio (1 = how the finished mark is lit at rest, 0 = off).
 */

export type IntroId = 21;

export interface Pose {
  x: number;
  y: number;
  z: number;
  rx: number;
  ry: number;
  rz: number;
}

export interface IntroState {
  pieces: Pose[];
  /** Turn of the whole mark. The rest values are REST_YAW / REST_PITCH. */
  yaw: number;
  pitch: number;
  /** Small push of the whole mark along z (mark units): the weight of a piece seating. */
  rigZ: number;
  /** Studio reflections (scene.environmentIntensity) and the key light, 1 at rest. */
  env: number;
  key: number;
  /** Wall: brightness (1 = the ground colour), pool of light, shadow strength, shadow offset, shadow squash. */
  dim: number;
  pool: number;
  shadow: number;
  shadowOff: number;
  sqx: number;
  /** A band of white light crossing the faces: position along its direction, half width, amount, gain on the lit material. */
  bandPos: number;
  bandW: number;
  bandAmt: number;
  bandGain: number;
  /** Light on the chamfers per piece, and on the silhouette rim (backlight). */
  edge: number[];
  rim: number;
  /** Backlight behind the mark (0..1). */
  back: number;
  /** Where the material has come alive, per piece (position along the reveal direction, mark units). */
  revPos: number[];
  /** How bright the material still is ahead of the reveal edge (0 = black, 1 = untouched). */
  revFloor: number;
  /** Contour drawing: progress 0..1, brightness and the travelling head, per piece. */
  line: number[];
  lineAmt: number[];
  head: number[];
  /** Seam halo per piece (Lock). */
  seam: number[];
  /** The one headline number: how much light there is overall. Ends at REST_LEVEL. */
  level: number;
}

export interface Intro {
  id: IntroId;
  duration: number;
  state(t: number): IntroState;
}

export const REST_YAW = -0.2;
export const REST_PITCH = 0.05;
export const REST_LEVEL = 1;

/* ---------------------------------------------------------------- helpers ---------------------------------------- */

export const c01 = (x: number) => Math.min(1, Math.max(0, x));
/** 0..1 progress of t between a and b. */
export const seg = (t: number, a: number, b: number) => c01((t - a) / (b - a));
/** Smoothstep on an already clamped progress. */
export const ss = (x: number) => x * x * (3 - 2 * x);
/** sin squared: zero slope at both ends. */
export const sin2 = (x: number) => 0.5 - 0.5 * Math.cos(Math.PI * c01(x));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/** CSS-style cubic-bezier easing, solved by bisection (monotone x, so it is exact enough and branch free). */
export function bezier(x1: number, y1: number, x2: number, y2: number): (x: number) => number {
  const cx = 3 * x1;
  const bx = 3 * (x2 - x1) - cx;
  const ax = 1 - cx - bx;
  const cy = 3 * y1;
  const by = 3 * (y2 - y1) - cy;
  const ay = 1 - cy - by;
  const X = (u: number) => ((ax * u + bx) * u + cx) * u;
  const Y = (u: number) => ((ay * u + by) * u + cy) * u;
  return (x) => {
    if (x <= 0) return 0;
    if (x >= 1) return 1;
    let lo = 0;
    let hi = 1;
    for (let i = 0; i < 28; i++) {
      const mid = (lo + hi) / 2;
      if (X(mid) < x) lo = mid;
      else hi = mid;
    }
    return Y((lo + hi) / 2);
  };
}

/** Rise to `peak` over [t0, tp] (slow at both ends), fall to `rest` over [tp, t1] (zero slope at both ends). */
export function swell(t: number, t0: number, tp: number, t1: number, start: number, peak: number, rest: number, rise = sin2): number {
  if (t <= tp) return lerp(start, peak, rise(seg(t, t0, tp)));
  return lerp(peak, rest, sin2(seg(t, tp, t1)));
}

const pose = (o: readonly number[], d: number): Pose => ({ x: o[0] * d, y: o[1] * d, z: o[2] * d, rx: o[3] * d, ry: o[4] * d, rz: o[5] * d });
const zeros = (n: number) => Array.from({ length: n }, () => 0);

function base(): IntroState {
  return {
    pieces: [pose([0, 0, 0, 0, 0, 0], 0), pose([0, 0, 0, 0, 0, 0], 0), pose([0, 0, 0, 0, 0, 0], 0)],
    yaw: REST_YAW,
    pitch: REST_PITCH,
    rigZ: 0,
    env: 1,
    key: 1,
    dim: 1,
    pool: 1,
    shadow: 1,
    shadowOff: 1,
    sqx: 1,
    bandPos: 0,
    bandW: 14,
    bandAmt: 0,
    bandGain: 0,
    edge: zeros(3),
    rim: 0,
    back: 0,
    revPos: [200, 200, 200],
    revFloor: 0,
    line: [1, 1, 1],
    lineAmt: zeros(3),
    head: zeros(3),
    seam: zeros(3),
    level: REST_LEVEL,
  };
}

/* ----------------------------------------------------------------- 17 Sweep ------------------------------------- */

export const SWEEP_DIR: readonly [number, number] = [0.86, -0.5];

/* ------------------------------------------------------------------ 21 Assemble ---------------------------------- */

/**
 * The final intro: 19's dark stage and slowly rising light, the three pieces arriving from far away (long perspective
 * travel, apart, each turning a little), a lock with weight, then 17's one white band over the joined mark.
 * Offsets are in mark units; z runs towards the camera, so a negative z is distance.
 */
export const ASSEMBLE_FROM: number[][] = [
  // x, y, z, rx, ry, rz
  [-310, 170, -1650, 0.5, -1.0, 0.45],
  [150, -250, -1250, -0.62, 0.8, -0.38],
  [330, 120, -1000, 0.36, 1.2, 0.3],
];
export const ASSEMBLE_START = [0.1, 0.5, 0.85];
export const ASSEMBLE_TRAVEL = [1.85, 1.9, 2.05];
export const ASSEMBLE_SEAT = ASSEMBLE_START.map((a, i) => a + ASSEMBLE_TRAVEL[i]);
const ASM_BZ = bezier(0.5, 0, 0.12, 1);
const ASM_END = 4.4;
/** Lateral and turning offsets fade faster than the distance, so the last stretch is a straight approach (no piece crosses a neighbour). */
const asmDist = (tau: number, i: number) => 1 - ASM_BZ(c01(tau / ASSEMBLE_TRAVEL[i]));
/** After the seat: a small damped push beyond home and back. It reads as mass. */
const asmBump = (tau: number, a: number) => (tau <= 0 ? 0 : a * Math.exp(-8 * tau) * Math.sin(2 * Math.PI * 2.7 * tau) * (1 - sin2(seg(tau, 0.55, 0.95))));
/** A white glint on the edges at a lock: 0.06 s up, 0.09 s time constant, gone after 0.4 s. */
const glint = (tau: number) => (tau <= 0 || tau >= 0.4 ? 0 : (tau < 0.06 ? ss(tau / 0.06) : Math.exp(-(tau - 0.06) / 0.09)) * (1 - sin2(seg(tau, 0.25, 0.4))));

export const assemble: Intro = {
  id: 21,
  duration: ASM_END,
  state(t) {
    const s = base();
    const ds = ASSEMBLE_START.map((a, i) => asmDist(t - a, i));
    const home = ASSEMBLE_SEAT.map((a) => t - a);
    s.pieces = ds.map((d, i) => {
      const f = ASSEMBLE_FROM[i];
      const lat = Math.pow(d, 2.4);
      const turn = Math.pow(d, 1.6);
      return { x: f[0] * lat, y: f[1] * lat, z: f[2] * d + asmBump(home[i], 5 + 2 * i), rx: f[3] * turn, ry: f[4] * turn, rz: f[5] * turn };
    });
    s.rigZ = -(asmBump(home[0], 3.5) * 0.5 + asmBump(home[1], 5) * 0.6 + asmBump(home[2], 12));
    s.edge = home.map((tau) => 0.75 * glint(tau));
    const meanD = (ds[0] + ds[1] + ds[2]) / 3;
    // light: found slowly (ease in) while they travel, a little more as they lock, the sweep is the peak, then down to rest
    const up = (x: number) => Math.pow(ss(c01(x)), 1.2);
    const tp = 3.3;
    s.env = swell(t, 0.1, tp, ASM_END, 0.12, 1.12, 1, up);
    s.key = swell(t, 0.1, tp, ASM_END, 0.1, 1.15, 1, up);
    s.pool = swell(t, 0.3, tp, ASM_END, 0, 1.3, 1, up);
    s.dim = lerp(0.4, 1, ss(seg(t, 0.3, 2.9)));
    s.shadow = Math.pow(1 - meanD, 1.4) * swell(t, 0.8, tp, ASM_END, 0, 1.1, 1, up);
    s.shadowOff = 1 + 1.4 * meanD;
    // the sweep
    const b0 = ASSEMBLE_SEAT[2] - 0.05;
    const travel = bezier(0.42, 0, 0.22, 1)(seg(t, b0, b0 + 1.2));
    s.bandPos = lerp(-108, 108, travel);
    s.bandW = lerp(11, 17, sin2(seg(t, b0, b0 + 0.6)));
    const rise = sin2(seg(t, b0, b0 + 0.4));
    const fall = 1 - sin2(seg(t, b0 + 0.65, b0 + 1.2));
    s.bandAmt = 1.7 * rise * fall;
    s.bandGain = 1.5 * rise * fall;
    // the film and the reflections wake behind the band; ahead of it the mark is held back
    s.revPos = [s.bandPos - 5, s.bandPos - 5, s.bandPos - 5];
    s.revFloor = lerp(0.8, 0.5, ss(seg(t, 0.2, 2.8)));
    const yawE = bezier(0.3, 0, 0.15, 1)(seg(t, 0, 4.1));
    s.yaw = REST_YAW + 0.34 * (1 - yawE);
    // each lock knocks the whole mark a hair: the last one most
    const kick = asmBump(home[0], 0.25) + asmBump(home[1], 0.35) + asmBump(home[2], 1);
    s.pitch = REST_PITCH + 0.05 * (1 - yawE) + 0.018 * kick;
    s.yaw += 0.012 * kick;
    s.level = s.env + 0.6 * s.bandAmt;
    return s;
  },
};
