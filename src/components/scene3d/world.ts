import {
  BEAT_LEN, BEATS, Builder, CAR_OFFSETS, CARGO_FLOOR, clamp01, easeOut, Frame, GREEN, HAIR, INK, ISLAND, lerp, LOOP, MUTE, mix, ORANGE, PATH, pathAt, RED, rotY, S0, S1, S2, SCREEN, shade, smooth, trap, WHITE, BLUE,
  type Cam, type Part, type V3,
} from "./kit";

export * from "./kit";

/** Loop time at which each beat is "complete" (what a held beat freezes on). */
export const HOLD = [3.6, 7.95, 10.3, 14.5, 18.9, 23.4] as const;

/* -------------------------------------------------------------- the world */



/** Home: a room corner on the first island. Everything faces +z. */
export const PHONE = { w: 0.98, h: 1.74, t: 0.15, base: 0.82, cx: -5.0, cz: 3.1, sw: 0.88, sh: 1.58, cy: 0.87 };
export const phoneFrame = new Frame(PHONE.cx, PHONE.base, PHONE.cz, 0);
export const SCREEN_Z = PHONE.t / 2 + 0.004;
/** The patient stands on a mat in front of the phone, facing it. */
export const PATIENT = { cx: -5.6, cz: 5.6 };
export const MAT = { w: 1.4, d: 1.3, h: 0.05 };
/**
 * The room is wider than the island under the other two places: this much extra floor and wall to the left, so the
 * person's widest reach (both arms out, mid-swing) stays clear of the left wall (see the test "arms stay clear of both walls").
 */
export const ROOM_EXT = 0.9;
/** Inner faces of the two walls of the room: the left wall is the plane x = ROOM_WALL_X, the back wall the plane z = ROOM_BACK_Z. */
export const ROOM_WALL_X = S0[0] - ISLAND - ROOM_EXT + 0.16;
export const ROOM_BACK_Z = S0[1] - ISLAND + 0.16;

/** Hospital: a filing cabinet whose top drawer opens towards the track, and a small board for the check. */
export const CAB = { cx: -1.55, cz: -0.45, depth: 0.9, width: 1.4, body: 1.3, drawerH: 0.58 };
export const BOARD = { cx: 0.85, cz: -1.3, w: 2.0, h: 1.8, base: 0.5, poleX: -1.25 };

/** Staff screen: a window on the back strip of the last island. */
export const PANEL = { w: 3.2, h: 2.4, t: 0.22, base: 0.62, cx: 4.4, cz: -5.75, inset: 0.16 };
export const panelFrame = new Frame(PANEL.cx, PANEL.base, PANEL.cz, 0);
export const PANEL_Z = PANEL.t / 2 + 0.004;
export const PHYSIO = { cx: 2.75, cz: -4.0 };
/** Row layout in the panel's local screen coordinates (y up from the window's bottom edge). */
export const ROWS = [1.42, 0.92, 0.42].map((y) => ({ y }));
export const ACTIVE_ROW = 1;

const cabFront = CAB.cx + CAB.depth / 2;

/** The phone on its stand (shared by both stories). The screen's moving content is drawn by the primitives. */
export function phonePart(): Part {
  const b = new Builder();
  b.box(PHONE.cx, 0, PHONE.cz, 0.8, 0.08, 0.46, 0, INK);
  b.box(PHONE.cx, 0.08, PHONE.cz, 0.14, PHONE.base - 0.06, 0.1, 0, INK);
  b.box(PHONE.cx, PHONE.base, PHONE.cz, PHONE.w, PHONE.h, PHONE.t, 0, INK);
  phoneFrame.rect(b, -PHONE.sw / 2, PHONE.cy - PHONE.sh / 2, PHONE.sw / 2, PHONE.cy + PHONE.sh / 2, SCREEN_Z, SCREEN);
  phoneFrame.rect(b, -0.2, PHONE.cy + PHONE.sh / 2 - 0.15, 0.2, PHONE.cy + PHONE.sh / 2 - 0.08, SCREEN_Z + 0.004, INK);
  phoneFrame.rect(b, -0.22, PHONE.cy - PHONE.sh / 2 + 0.08, 0.22, PHONE.cy - PHONE.sh / 2 + 0.12, SCREEN_Z + 0.004, HAIR);
  b.box(PHONE.cx + PHONE.w / 2 + 0.02, PHONE.base + 1.15, PHONE.cz, 0.04, 0.3, 0.06, 0, INK, false);
  b.box(PHONE.cx + PHONE.w / 2 + 0.02, PHONE.base + 0.72, PHONE.cz, 0.04, 0.2, 0.06, 0, INK, false);
  return b.part("phone", 3, [PHONE.cx, 0, PHONE.cz]);
}

/** Everything that never moves. */
export function buildWorld() {
  const parts: Part[] = [];

  for (const s of [S0, S1, S2]) {
    const b = new Builder();
    // the home island is wider to the left (the room)
    const ext = s === S0 ? ROOM_EXT : 0;
    b.box(s[0] - ext / 2, -0.36, s[1], ISLAND * 2 + ext, 0.36, ISLAND * 2, 0, WHITE);
    parts.push(b.part(`island-${s[0]}`, 0, [s[0], 0, s[1]]));
  }

  {
    const b = new Builder();
    b.ribbon(PATH.pts, 0.52, 0, 0.13, INK, 0);
    b.ribbon(PATH.pts, 0.38, 0, 0.16, ORANGE, 2);
    for (const s of [S0, S1, S2]) {
      b.cyl(s[0], 0, s[1], 0.7, 0.18, INK, false, 32, 10);
      b.cyl(s[0], 0, s[1], 0.5, 0.23, WHITE, false, 32, 11);
    }
    parts.push(b.part("track", 2, [0, 0, 0]));
  }

  {
    const b = new Builder();
    const sh = (cx: number, cz: number, rx: number, rz: number) => {
      for (const k of [1.0, 0.78, 0.56]) b.ellipse(cx + 0.16, 0.012, cz + 0.16, rx * k, rz * k, 0, INK);
    };
    sh(PHONE.cx, PHONE.cz, 0.85, 0.45);
    sh(PATIENT.cx, PATIENT.cz, 0.55, 0.4);
    sh(CAB.cx, CAB.cz, 0.8, 1.0);
    sh(BOARD.cx, BOARD.cz, 1.1, 0.4);
    sh(PANEL.cx, PANEL.cz, 1.9, 0.5);
    sh(PHYSIO.cx, PHYSIO.cz, 0.5, 0.4);
    parts.push(b.part("shadows", 1, [0, 0, 0], 0.07));
  }

  /* home: room corner, window, mat, plant */
  {
    const b = new Builder();
    b.box(S0[0] - ROOM_EXT / 2, 0, S0[1] - ISLAND + 0.08, ISLAND * 2 + ROOM_EXT, 4.4, 0.16, 0, WHITE);
    b.box(S0[0] - ISLAND - ROOM_EXT + 0.08, 0, S0[1] + 0.08, 0.16, 4.4, ISLAND * 2 - 0.16, 0, WHITE);
    const wz = S0[1] - ISLAND + 0.16 + 0.006;
    const winC = mix(WHITE, BLUE, 0.28);
    b.polys.push({ v: [[-3.9, 1.8, wz], [-2.9, 1.8, wz], [-2.9, 3.1, wz], [-3.9, 3.1, wz]], color: shade(winC, [0, 0, 1]), n: [0, 0, 1], edge: true, o: 1 });
    for (const [a, c] of [[[-3.9, 1.8], [-2.9, 1.8]], [[-2.9, 1.8], [-2.9, 3.1]], [[-2.9, 3.1], [-3.9, 3.1]], [[-3.9, 3.1], [-3.9, 1.8]], [[-3.4, 1.8], [-3.4, 3.1]]] as const) b.segs.push({ a: [a[0], a[1], wz], b: [c[0], c[1], wz] });
    b.box(PATIENT.cx, 0, PATIENT.cz, MAT.w, MAT.h, MAT.d, 0, mix(WHITE, GREEN, 0.3));
    b.box(-6.0, 0, 3.05, 0.34, 0.3, 0.34, 0, WHITE);
    b.cone(-6.0, 0.28, 3.05, 0.34, 1.0, GREEN);
    b.cone(-5.82, 0.28, 3.2, 0.24, 0.7, GREEN);
    parts.push(b.part("room", 3, [S0[0], 0, S0[1] - 1.9]));
  }

  /* phone on a stand (the screen's moving content is drawn by the primitives) */
  parts.push(phonePart());

  /* hospital: cabinet body and cavity, drawer fronts, the check board and its flag pole */
  {
    const b = new Builder();
    b.box(CAB.cx, 0, CAB.cz, CAB.depth, CAB.body, CAB.width, 0, WHITE);
    // cavity under the sliding drawer (a little smaller than the drawer, so it is hidden while closed)
    b.box(CAB.cx, CAB.body, CAB.cz, CAB.depth - 0.1, CAB.drawerH - 0.04, CAB.width - 0.1, 0, INK, false);
    const fz = cabFront + 0.006;
    for (const [y0, y1] of [[0.08, 0.6], [0.68, 1.22]] as const) {
      b.polys.push({ v: [[fz, y0, CAB.cz - 0.6], [fz, y0, CAB.cz + 0.6], [fz, y1, CAB.cz + 0.6], [fz, y1, CAB.cz - 0.6]], color: shade(HAIR, [1, 0, 0]), n: [1, 0, 0], edge: true, o: 1 });
      b.polys.push({ v: [[fz + 0.004, (y0 + y1) / 2 - 0.03, CAB.cz - 0.2], [fz + 0.004, (y0 + y1) / 2 - 0.03, CAB.cz + 0.2], [fz + 0.004, (y0 + y1) / 2 + 0.03, CAB.cz + 0.2], [fz + 0.004, (y0 + y1) / 2 + 0.03, CAB.cz - 0.2]], color: INK, n: [1, 0, 0], edge: false, o: 2 });
      b.segs.push({ a: [fz, y0, CAB.cz - 0.6], b: [fz, y0, CAB.cz + 0.6] }, { a: [fz, y1, CAB.cz - 0.6], b: [fz, y1, CAB.cz + 0.6] }, { a: [fz, y0, CAB.cz - 0.6], b: [fz, y1, CAB.cz - 0.6] }, { a: [fz, y0, CAB.cz + 0.6], b: [fz, y1, CAB.cz + 0.6] });
    }
    // board
    b.box(BOARD.cx, 0, BOARD.cz, 0.9, 0.08, 0.4, 0, INK);
    b.box(BOARD.cx, 0.08, BOARD.cz, 0.18, BOARD.base - 0.06, 0.12, 0, INK);
    b.box(BOARD.cx, BOARD.base, BOARD.cz, BOARD.w, BOARD.h, 0.12, 0, WHITE);
    const bz = BOARD.cz + 0.066;
    const bx0 = BOARD.cx - BOARD.w / 2 + 0.2;
    const bx1 = BOARD.cx + BOARD.w / 2 - 0.2;
    const by = BOARD.base + 0.28;
    b.polys.push({ v: [[bx0, by - 0.025, bz], [bx1, by - 0.025, bz], [bx1, by + 0.025, bz], [bx0, by + 0.025, bz]], color: INK, n: [0, 0, 1], edge: false, o: 1 });
    b.box(BOARD.cx + BOARD.poleX, 0, BOARD.cz, 0.08, 2.2, 0.08, 0, INK, false);
    parts.push(b.part("hospital", 3, [CAB.cx, 0, BOARD.cz]));
  }

  /* staff screen: stand, window, title bar, patient rows */
  {
    const b = new Builder();
    b.box(PANEL.cx, 0, PANEL.cz, 1.5, 0.1, 0.6, 0, INK);
    b.box(PANEL.cx, 0.1, PANEL.cz, 0.42, PANEL.base - 0.1 + 0.02, 0.22, 0, INK);
    b.box(PANEL.cx, PANEL.base, PANEL.cz, PANEL.w, PANEL.h, PANEL.t, 0, WHITE);
    const f = panelFrame;
    const sx = PANEL.w / 2 - PANEL.inset;
    f.rect(b, -sx, PANEL.inset, sx, PANEL.h - PANEL.inset, PANEL_Z, SCREEN, true);
    f.rect(b, -sx, PANEL.h - 0.6, sx, PANEL.h - PANEL.inset, PANEL_Z + 0.004, HAIR, false);
    [RED, "#F2C200", GREEN].forEach((c, i) => f.disc(b, -sx + 0.24 + i * 0.26, PANEL.h - 0.38, 0.07, PANEL_Z + 0.008, c, 14));
    for (const [i, r] of ROWS.entries()) {
      f.rect(b, -1.0, r.y - 0.1, 1.2, r.y + 0.1, PANEL_Z + 0.004, mix(HAIR, WHITE, 0.55));
      f.disc(b, -1.2, r.y, 0.085, PANEL_Z + 0.008, MUTE, 14);
      f.rect(b, -0.95, r.y - 0.07, -0.95 + [0.7, 0.6, 0.78][i], r.y + 0.07, PANEL_Z + 0.008, MUTE);
      [0.1, 0.16, 0.12, 0.2, 0.14].forEach((h, k) => f.rect(b, -0.2 + k * 0.155, r.y - 0.07, -0.2 + k * 0.155 + 0.08, r.y - 0.07 + h * 0.8, PANEL_Z + 0.008, HAIR));
    }
    parts.push(b.part("panel", 3, [PANEL.cx, 0, PANEL.cz]));
  }

  /* a few small trees, the only other green */
  {
    const b = new Builder();
    const trees: Array<[number, number, number, number]> = [
      [-2.85, 5.95, 0.3, 0.8],
      [-1.5, 1.45, 0.32, 0.95],
      [-1.0, 1.7, 0.22, 0.6],
      [1.45, 1.5, 0.28, 0.75],
      [5.8, -3.0, 0.3, 0.85],
      [5.95, -5.9, 0.24, 0.6],
    ];
    for (const [tx, tz, r, h] of trees) {
      b.box(tx, 0, tz, 0.1, 0.26, 0.1, 0, INK, false);
      b.cone(tx, 0.2, tz, r, h, GREEN);
    }
    parts.push(b.part("trees", 3, [0, 0, 0]));
  }
  return { parts };
}

/* ---------------------------------------------------------------- figure */

export interface Pose {
  /** Joint markers: neck, shoulders, elbows, wrists, pelvis, knees, ankles. */
  joints: Array<[number, number]>;
  limbs: Array<[number, number, number, number]>;
  head: [number, number];
  /** Indices into `joints` of the left arm (screen-left), where the form slips. */
  leftArm: number[];
}

export const EXERCISE_PERIOD = 1.2;
/** Loop times at which the arms are at the top: the phone counts a repetition here. */
export const PEAKS = [4.2, 5.4, 6.6, 7.8] as const;

/** Both arms swing up and down with a small knee bend; `slip` lets the screen-left arm lag (the form slips). */
export function pose(time: number, slip = 0): Pose {
  const ph = ((time / EXERCISE_PERIOD) % 1) * Math.PI * 2;
  const k = (1 - Math.cos(ph)) / 2;
  return poseK(k, k, k, slip);
}

/**
 * The same body with each arm at its own height: `kl` / `kr` are 0 (hanging) to 1 (straight up) for the screen-left and
 * screen-right arm, `dipK` the knee bend. The other story's people use it to point at a screen.
 */
export function poseK(kl: number, kr: number, dipK = 0, slip = 0): Pose {
  const k = dipK;
  const ankleY = -1.3;
  const dip = k * 0.08;
  const hipY = ankleY + 1.2 - dip;
  const neckY = hipY + 0.8;
  const shY = neckY - 0.08;
  const headY = neckY + 0.4;
  const hipX = 0.18;
  const shX = 0.3;
  const up = 0.33;
  const fo = 0.31;
  const arm = (s: number): Array<[number, number]> => {
    const a1 = (lerp(12, 166, s < 0 ? kl : kr) - (s < 0 ? slip * 48 : 0)) * (Math.PI / 180);
    const a2 = a1 + 0.12 * (1 - Math.abs(Math.cos(a1)));
    const el: [number, number] = [s * shX + s * Math.sin(a1) * up, shY - Math.cos(a1) * up];
    const wr: [number, number] = [el[0] + s * Math.sin(a2) * fo, el[1] - Math.cos(a2) * fo];
    return [el, wr];
  };
  const leg = (s: number): Array<[number, number]> => {
    const ax = s * 0.28;
    const hx = s * hipX;
    const T = 0.62;
    const Sh = 0.6;
    const dx = ax - hx;
    const dy = ankleY - hipY;
    const d = Math.min(Math.hypot(dx, dy), T + Sh - 0.001);
    const a = (T * T - Sh * Sh + d * d) / (2 * d);
    const hh = Math.sqrt(Math.max(0, T * T - a * a));
    const ux = dx / d;
    const uy = dy / d;
    return [[hx + ux * a + s * -uy * hh, hipY + uy * a + s * ux * hh], [ax, ankleY]];
  };
  const [lel, lwr] = arm(-1);
  const [rel, rwr] = arm(1);
  const [lkn, lan] = leg(-1);
  const [rkn, ran] = leg(1);
  const neck: [number, number] = [0, neckY];
  const pelvis: [number, number] = [0, hipY];
  const lsh: [number, number] = [-shX, shY];
  const rsh: [number, number] = [shX, shY];
  const lhp: [number, number] = [-hipX, hipY];
  const rhp: [number, number] = [hipX, hipY];
  const joints: Array<[number, number]> = [neck, lsh, rsh, lel, rel, lwr, rwr, pelvis, lkn, rkn, lan, ran];
  const L = (a: [number, number], b: [number, number]): [number, number, number, number] => [a[0], a[1], b[0], b[1]];
  const limbs = [L(neck, [0, headY - 0.22]), L(lsh, rsh), L(neck, pelvis), L(lsh, lel), L(lel, lwr), L(rsh, rel), L(rel, rwr), L(lhp, rhp), L(lhp, lkn), L(lkn, lan), L(rhp, rkn), L(rkn, ran)];
  return { joints, limbs, head: [0, headY], leftArm: [1, 3, 5] };
}

/** Train stops, as the arc length of the open car's centre. */
export const STOP_HOME = PATH.arc0 + 2.85;
export const STOP_HOSPITAL = PATH.arcB;
export const STOP_STAFF = PATH.arcQ - CAR_OFFSETS[2];

const OUT1 = [10.6, 12.4] as const;
const OUT2 = [14.9, 16.4] as const;
const BACK = [19.5, 21.9] as const;
const DRAWER = { open: [12.45, 12.85], close: [13.55, 13.95] } as const;
const BAR0 = 13.6;
const FLAG1 = [14.1, 14.5] as const;
const TOKEN0 = [8.1, 8.4, 8.7] as const;
const TOKEN_FLY = 1.0;
const TOKEN_DROP0 = 12.75;
const REPORT = { fly: [14.45, 15.0] } as const;
const STAFF = { card: [16.45, 17.1], row: [17.0, 17.3], chart: [17.1, 17.9], flag: [17.8, 18.1], tick: [18.15, 18.65], nod: [18.55, 19.1], prog: [18.9, 19.5] } as const;
const HOME_CARD = { fly: [21.9, 22.5], out: [23.6, 24.0] } as const;

const win = (t: number, a: number, b: number, c: number, d: number) => smooth(a, b, t) * (1 - smooth(c, d, t));

export interface Story {
  t: number;
  beat: number;
  /** The exercise clock and how far the form has slipped (0..1). */
  ex: number;
  slip: number;
  /** Joint markers on the phone's picture (pop-in 0..1). */
  markers: number;
  /** The repetition counter above the phone: pop 0..1 and each pip's fill 0..1. */
  counter: number;
  pips: number[];
  /** The sound arcs the phone sends when the form slips. */
  arcs: number[];
  /** Train: arc position of the open car and whether it is rolling. */
  trainS: number;
  /** The tokens that carry the numbers: world position and scale, one per token. */
  tokens: Array<{ p: V3; s: number }>;
  drawer: number;
  /** Bars in the check (0..1 each), the new one last, and the flag's rise. */
  bars: number[];
  flag: number;
  /** The report card between the check and the staff screen: world position and scale, null when absent. */
  report: { p: V3; s: number; yaw: number } | null;
  /** The staff screen. */
  row: number;
  chart: number[];
  staffFlag: number;
  tick: number;
  nod: number;
  /** The programme card: in the open car, on its way to the phone, on the phone's screen. */
  program: { p: V3; s: number; yaw: number; onScreen: number } | null;
  cam: Cam;
  /** Fade of the three place tags: home, hospital, staff. */
  places: [number, number, number];
}

const mixCam = (a: Cam, b: Cam, w: number): Cam => ({
  tx: lerp(a.tx, b.tx, w),
  ty: lerp(a.ty, b.ty, w),
  tz: lerp(a.tz, b.tz, w),
  halfH: lerp(a.halfH, b.halfH, w),
  yaw: lerp(a.yaw, b.yaw, w),
});

export function shots(compact: boolean) {
  const k = compact ? 0.9 : 1;
  const c = (tx: number, ty: number, tz: number, halfH: number, yaw: number): Cam => ({ tx, ty, tz, halfH: halfH * k, yaw });
  return {
    home: c(-4.2, 1.9, 4.3, 3.35, 20),
    close: c(-5.1, 1.55, 4.3, 2.75, 14),
    pull: c(-3.7, 1.4, 4.3, 4.1, 24),
    hospital: c(-0.1, 1.3, -0.5, 2.9, 40),
    staff: c(3.9, 1.7, -4.9, 3.0, 30),
    follow: (x: number, z: number) => c(x, 0.8, z, 3.7, 40),
  };
}

/** The cargo's world position and heading at a loop time. */
export function cargoAt(t: number) {
  return pathAt(trainArc(t));
}

export function trainArc(tin: number): number {
  const t = ((tin % LOOP) + LOOP) % LOOP;
  const p = (r: readonly [number, number]) => trap((t - r[0]) / (r[1] - r[0]));
  if (t < OUT1[0]) return STOP_HOME;
  if (t < OUT1[1]) return lerp(STOP_HOME, STOP_HOSPITAL, p(OUT1));
  if (t < OUT2[0]) return STOP_HOSPITAL;
  if (t < OUT2[1]) return lerp(STOP_HOSPITAL, STOP_STAFF, p(OUT2));
  if (t < BACK[0]) return STOP_STAFF;
  if (t < BACK[1]) return lerp(STOP_STAFF, STOP_HOME, p(BACK));
  return STOP_HOME;
}

/** A point on the cargo bay, in the car's own frame (x along the train, y above the island, z across), in world coordinates. */
export function inCargo(t: number, lx: number, y: number, lz = 0): V3 {
  const q = cargoAt(t);
  const [x, z] = rotY(lx, lz, q.yaw);
  return [q.x + x, y, q.z + z];
}

const arcPoint = (a: V3, b: V3, f: number, lift: number): V3 => [lerp(a[0], b[0], f), lerp(a[1], b[1], f) + Math.sin(Math.PI * f) * lift, lerp(a[2], b[2], f)];

/** Where a drawer of the cabinet is, and the spot where tokens land (the patient's folder). */
export const drawerPos = (open: number): V3 => [CAB.cx + open * 0.62, CAB.body + 0.02, CAB.cz];
export const FOLDER_LAND: V3 = [CAB.cx + 0.62, CAB.body + CAB.drawerH + 0.06, CAB.cz];

export function story(tin: number, compact = false): Story {
  const t = ((tin % LOOP) + LOOP) % LOOP;
  const beat = Math.min(BEATS - 1, Math.floor(t / BEAT_LEN));
  const sh = shots(compact);

  const slip = win(t, 6.1, 6.45, 6.75, 7.1);
  const markers = win(t, 4.0, 4.5, 7.9, 8.3);
  const counter = win(t, 4.1, 4.6, 8.0, 8.4);
  const pips = PEAKS.map((pk) => smooth(pk - 0.1, pk + 0.1, t) * (1 - smooth(8.4, 8.8, t)));
  const arcs = [0, 1, 2].map((i) => win(t, 6.7 + 0.13 * i, 6.95 + 0.13 * i, 7.6, 7.9));

  /* tokens: leave the phone, ride in the open car, drop into the folder */
  const phoneOut: V3 = phoneFrame.at(0, 0.5, 0.2);
  const tokens = [0, 1, 2].map((i) => {
    const lx = (i - 1) * 0.3;
    const y = CARGO_FLOOR + 0.13;
    const d = clamp01((t - (TOKEN_DROP0 + 0.22 * i)) / 0.75);
    if (d > 0) {
      const from = inCargo(TOKEN_DROP0 + 0.22 * i, lx, y);
      return { p: arcPoint(from, FOLDER_LAND, easeOut(d) * 0.98 + 0.02 * d, 0.9), s: d >= 1 ? 0 : 1 - smooth(0.82, 1, d) };
    }
    const f = clamp01((t - TOKEN0[i]) / TOKEN_FLY);
    if (t < TOKEN0[i]) return { p: phoneOut, s: 0 };
    if (f < 1) {
      const end = inCargo(TOKEN0[i] + TOKEN_FLY, lx, y);
      return { p: arcPoint(phoneOut, end, f * f * (3 - 2 * f), 1.3), s: Math.min(1, f * 6) };
    }
    return { p: inCargo(t, lx, y), s: 1 };
  });

  const drawer = win(t, DRAWER.open[0], DRAWER.open[1], DRAWER.close[0], DRAWER.close[1]);
  const bars = [0, 1, 2, 3].map((i) => smooth(BAR0 + 0.15 * i, BAR0 + 0.45 + 0.15 * i, t) * (1 - smooth(15.6, 16.0, t)));
  const flag = smooth(FLAG1[0], FLAG1[1], t) * (1 - smooth(15.6, 16.0, t));

  /* the report card: from the board into the open car, then on to the staff screen */
  let report: Story["report"] = null;
  const boardTop: V3 = [BOARD.cx + 0.35, BOARD.base + 1.0, BOARD.cz + 0.15];
  if (t >= REPORT.fly[0] && t < STAFF.card[1]) {
    const cargoSlot = (tt: number) => inCargo(tt, 0, CARGO_FLOOR + 0.1);
    if (t < REPORT.fly[1]) {
      const f = smooth(REPORT.fly[0], REPORT.fly[1], t);
      report = { p: arcPoint(boardTop, cargoSlot(REPORT.fly[1]), f, 0.8), s: Math.min(1, (t - REPORT.fly[0]) * 5), yaw: 0 };
    } else if (t < STAFF.card[0]) {
      report = { p: cargoSlot(t), s: 1, yaw: cargoAt(t).yaw };
    } else {
      const f = smooth(STAFF.card[0], STAFF.card[1], t);
      const row = panelFrame.at(-0.2, ROWS[ACTIVE_ROW].y, 0.12);
      report = { p: arcPoint(cargoSlot(STAFF.card[0]), row, f, 0.9), s: 1 - smooth(0.78, 1, f), yaw: 0 };
    }
  }

  /* the programme card: made at the staff screen, carried back, slid into the phone */
  let program: Story["program"] = null;
  const screenCenter: V3 = phoneFrame.at(0, PHONE.cy, SCREEN_Z + 0.06);
  if (t >= STAFF.prog[0]) {
    const slot = (tt: number) => inCargo(tt, 0, CARGO_FLOOR + 0.1);
    const outOf: V3 = panelFrame.at(1.0, 1.9, 0.5);
    if (t >= STAFF.prog[0] && t < BACK[0]) {
      const f = smooth(STAFF.prog[0], STAFF.prog[1], t);
      program = { p: arcPoint(outOf, slot(BACK[0]), f, 0.6), s: Math.min(1, (t - STAFF.prog[0]) * 5), yaw: 0, onScreen: 0 };
    } else if (t >= BACK[0] && t < HOME_CARD.fly[0]) {
      program = { p: slot(t), s: 1, yaw: cargoAt(t).yaw, onScreen: 0 };
    } else if (t >= HOME_CARD.fly[0] && t < HOME_CARD.fly[1]) {
      const f = smooth(HOME_CARD.fly[0], HOME_CARD.fly[1], t);
      program = { p: arcPoint(slot(HOME_CARD.fly[0]), screenCenter, f, 0.9), s: 1 - 0.2 * f, yaw: 0, onScreen: f };
    } else if (t >= HOME_CARD.fly[1]) {
      program = { p: screenCenter, s: 0.8 * (1 - smooth(HOME_CARD.out[0], HOME_CARD.out[1], t)), yaw: 0, onScreen: 1 };
    }
  }

  /* camera */
  const keys: Array<[number, Cam]> = [
    [0, sh.home],
    [3.8, sh.home],
    [4.8, sh.close],
    [8.2, sh.close],
    [9.2, sh.pull],
    [10.3, sh.pull],
    [12.0, sh.hospital],
    [14.7, sh.hospital],
    [16.1, sh.staff],
    [19.3, sh.staff],
    [21.3, sh.home],
    [LOOP, sh.home],
  ];
  let cam = keys[0][1];
  for (let i = 0; i < keys.length - 1; i++) {
    if (t >= keys[i][0] && t < keys[i + 1][0]) cam = mixCam(keys[i][1], keys[i + 1][1], smooth(keys[i][0], keys[i + 1][0], t));
  }
  const cg = cargoAt(t);
  const wf = Math.max(win(t, 10.3, 10.9, 12.0, 12.6), win(t, 14.7, 15.2, 15.9, 16.5), win(t, 19.3, 19.8, 21.1, 21.8));
  cam = mixCam(cam, sh.follow(cg.x, cg.z), wf);

  const away = 1 - smooth(20.0, 20.5, t);
  const places: Story["places"] = [t < 12 ? 1 - smooth(10.2, 10.7, t) : smooth(21.9, 22.4, t), win(t, 12.4, 12.9, 14.7, 15.1), win(t, 16.4, 16.9, 19.2, 19.6)];

  return {
    t,
    beat,
    ex: t,
    slip,
    markers,
    counter,
    pips,
    arcs,
    trainS: trainArc(t),
    tokens,
    drawer,
    bars,
    flag,
    report,
    row: smooth(STAFF.row[0], STAFF.row[1], t) * away,
    chart: [0, 1, 2, 3, 4].map((i) => smooth(STAFF.chart[0] + i * 0.12, STAFF.chart[0] + 0.4 + i * 0.12, t) * away),
    staffFlag: smooth(STAFF.flag[0], STAFF.flag[1], t) * away,
    tick: smooth(STAFF.tick[0], STAFF.tick[1], t) * away,
    nod: win(t, STAFF.nod[0], (STAFF.nod[0] + STAFF.nod[1]) / 2, (STAFF.nod[0] + STAFF.nod[1]) / 2, STAFF.nod[1]),
    program,
    cam,
    places,
  };
}
