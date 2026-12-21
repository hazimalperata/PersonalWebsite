import {
  Builder,
  CAR_OFFSETS,
  CARGO_FLOOR,
  Frame,
  GREEN,
  HAIR,
  INK,
  ISLAND,
  lerp,
  LOOP,
  MUTE,
  mix,
  ORANGE,
  PATH,
  pathAt,
  phonePart,
  phoneFrame,
  PHONE,
  rotY,
  S0,
  S1,
  S2,
  SCREEN,
  SCREEN_Z,
  smooth,
  trap,
  WHITE,
  type Cam,
  type Part,
  type V3,
  BEATS,
  BEAT_LEN,
  STOP_HOME,
} from "./world";

/**
 * The second story: a staff member's leave request and its approval chain. Three places on the same line as the first
 * story (a staff member's phone, the hospital's system, the managers' screens), one request card that rides the train,
 * and two managers who approve in order. The world is plain data (the three.js scene and the flat SVG both read it); the
 * timeline is a pure function of the loop clock, six beats of four seconds.
 *
 * What it shows is what the system does, and no more: a request, an ordered chain of approvers made by the system, the
 * item waiting only on the first approver's screen, the approval written to a ledger (who and when), the next approver,
 * and the result back on the phone's own screen. No patients, no money, no push banner, no instant sync.
 */

export const HOLD_H = [3.4, 7.7, 11.3, 15.5, 18.6, 23.5] as const;

/* ------------------------------------------------------------------ places */

/** Staff member: stands left of the phone, facing the viewer, and taps it. */
export const STAFF = { cx: -6.0, cz: 3.75 };
/** The check: a frame the request card stands in (posts and a bar) on the hospital's island. */
export const HOLDER = { cx: -1.05, cz: -0.55, post: 0.88, top: 2.55, cardY: 1.75, scale: 1.5 };
/** The ledger board: a standing panel whose rows are added by the system. */
export const LEDGER = { cx: 1.05, cz: -1.45, w: 2.0, h: 1.9, base: 0.5, t: 0.12, inset: 0.14 };
export const ledgerFrame = new Frame(LEDGER.cx, LEDGER.base, LEDGER.cz, 0);
export const LEDGER_Z = LEDGER.t / 2 + 0.004;
export const LEDGER_ROWS = [1.05, 0.7, 0.35];
/** The managers' two screens, side by side on the last island, and the people beside them. */
export const MGR = { w: 1.2, h: 1.6, t: 0.16, base: 0.55, inset: 0.12, cz: -5.75, cx: [3.65, 4.95] as const };
export const mgrFrames = MGR.cx.map((x) => new Frame(x, MGR.base, MGR.cz, 0));
export const MGR_Z = MGR.t / 2 + 0.004;
export const MGR_PEOPLE = [
  { cx: 2.75, cz: -5.6 },
  { cx: 5.95, cz: -5.6 },
] as const;
/** The item's row on a manager's screen (local y) and the layout of the placeholder rows. */
export const ITEM_Y = 1.005;
export const MGR_ROWS = [0.88, 0.56, 0.24];

/** The stops of the train, as the arc length of the open car's centre. */
export const STOP_B = PATH.arcB;
export const STOP_M = PATH.arcQ - CAR_OFFSETS[2];

/* ------------------------------------------------------------------ world */

export function buildHospitalWorld() {
  const parts: Part[] = [];

  for (const s of [S0, S1, S2]) {
    const b = new Builder();
    b.box(s[0], -0.36, s[1], ISLAND * 2, 0.36, ISLAND * 2, 0, WHITE);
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
    sh(STAFF.cx, STAFF.cz, 0.55, 0.4);
    sh(HOLDER.cx, HOLDER.cz, 1.1, 0.5);
    sh(LEDGER.cx, LEDGER.cz, 1.1, 0.4);
    for (const x of MGR.cx) sh(x, MGR.cz, 0.9, 0.4);
    for (const m of MGR_PEOPLE) sh(m.cx, m.cz, 0.5, 0.4);
    parts.push(b.part("shadows", 1, [0, 0, 0], 0.07));
  }

  /* the staff member's place: the phone, a doormat-sized rug and a plant */
  {
    const b = new Builder();
    b.box(STAFF.cx + 0.2, 0, STAFF.cz, 1.1, 0.05, 1.0, 0, mix(WHITE, GREEN, 0.3));
    b.box(-3.0, 0, 3.4, 0.34, 0.3, 0.34, 0, WHITE);
    b.cone(-3.0, 0.28, 3.4, 0.34, 1.0, GREEN);
    parts.push(b.part("home", 3, [S0[0], 0, S0[1] - 1.9]));
  }
  parts.push(phonePart());

  /* the hospital's system: the check frame and the ledger */
  {
    const b = new Builder();
    // the frame the request card stands in
    b.box(HOLDER.cx, 0, HOLDER.cz, 1.9, 0.08, 0.5, 0, INK);
    for (const s of [-1, 1]) b.box(HOLDER.cx + s * HOLDER.post, 0.08, HOLDER.cz, 0.1, HOLDER.top - 0.08, 0.1, 0, WHITE);
    b.box(HOLDER.cx, HOLDER.top, HOLDER.cz, HOLDER.post * 2 + 0.1, 0.1, 0.1, 0, INK);
    // the ledger
    b.box(LEDGER.cx, 0, LEDGER.cz, 0.9, 0.08, 0.4, 0, INK);
    b.box(LEDGER.cx, 0.08, LEDGER.cz, 0.18, LEDGER.base - 0.06, 0.12, 0, INK);
    b.box(LEDGER.cx, LEDGER.base, LEDGER.cz, LEDGER.w, LEDGER.h, LEDGER.t, 0, INK);
    const f = ledgerFrame;
    const sx = LEDGER.w / 2 - LEDGER.inset;
    f.rect(b, -sx, LEDGER.inset, sx, LEDGER.h - LEDGER.inset, LEDGER_Z, SCREEN, true);
    f.rect(b, -sx, LEDGER.h - 0.58, sx, LEDGER.h - LEDGER.inset, LEDGER_Z + 0.004, HAIR, false);
    // the clip of a clipboard at the top edge
    f.rect(b, -0.3, LEDGER.h - 0.1, 0.3, LEDGER.h + 0.12, LEDGER_Z + 0.012, HAIR, true);
    // a small open book in the header
    f.rect(b, -0.5, LEDGER.h - 0.5, -0.04, LEDGER.h - 0.22, LEDGER_Z + 0.008, WHITE, true);
    f.rect(b, 0.04, LEDGER.h - 0.5, 0.5, LEDGER.h - 0.22, LEDGER_Z + 0.008, WHITE, true);
    for (const y of LEDGER_ROWS) f.rect(b, -sx + 0.06, y - 0.012, sx - 0.06, y + 0.012, LEDGER_Z + 0.006, HAIR);
    parts.push(b.part("hospital", 3, [HOLDER.cx, 0, LEDGER.cz]));
  }

  /* the managers' two screens */
  for (const [i, f] of mgrFrames.entries()) {
    const b = new Builder();
    const cx = MGR.cx[i];
    b.box(cx, 0, MGR.cz, 1.1, 0.1, 0.5, 0, INK);
    b.box(cx, 0.1, MGR.cz, 0.34, MGR.base - 0.1 + 0.02, 0.2, 0, INK);
    b.box(cx, MGR.base, MGR.cz, MGR.w, MGR.h, MGR.t, 0, WHITE);
    const sx = MGR.w / 2 - MGR.inset;
    f.rect(b, -sx, MGR.inset, sx, MGR.h - MGR.inset, MGR_Z, SCREEN, true);
    f.rect(b, -sx, MGR.h - 0.38, sx, MGR.h - MGR.inset, MGR_Z + 0.004, HAIR, false);
    // one dot or two: the first approver and the one above
    for (let k = 0; k <= i; k++) f.disc(b, -sx + 0.14 + k * 0.17, MGR.h - 0.25, 0.062, MGR_Z + 0.008, INK, 14);
    for (const [k, y] of MGR_ROWS.entries()) {
      f.rect(b, -sx + 0.06, y - 0.115, sx - 0.06, y + 0.115, MGR_Z + 0.004, mix(HAIR, WHITE, 0.55));
      f.disc(b, -sx + 0.17, y, 0.06, MGR_Z + 0.008, MUTE, 12);
      f.rect(b, -sx + 0.3, y - 0.04, -sx + 0.3 + [0.45, 0.35, 0.5][k], y + 0.04, MGR_Z + 0.008, MUTE);
    }
    parts.push(b.part(i === 0 ? "panel" : `panel-${i}`, 3, [cx, 0, MGR.cz]));
  }

  /* a few small trees */
  {
    const b = new Builder();
    const trees: Array<[number, number, number, number]> = [
      [-2.85, 5.95, 0.3, 0.8],
      [-1.5, 1.45, 0.32, 0.95],
      [-1.0, 1.7, 0.22, 0.6],
      [1.45, 1.5, 0.28, 0.75],
      [5.8, -2.6, 0.3, 0.85],
      [2.8, -2.7, 0.24, 0.6],
    ];
    for (const [tx, tz, r, h] of trees) {
      b.box(tx, 0, tz, 0.1, 0.26, 0.1, 0, INK, false);
      b.cone(tx, 0.2, tz, r, h, GREEN);
    }
    parts.push(b.part("trees", 3, [0, 0, 0]));
  }
  return { parts };
}

/* ---------------------------------------------------------------- timeline */

const RIDES = { r1: [3.9, 5.3], r2: [8.2, 9.5], r3: [13.3, 14.6], r4: [15.6, 16.9], r5: [18.9, 20.1], r6: [21.0, 22.5] } as const;

export function hospitalTrainArc(tin: number): number {
  const t = ((tin % LOOP) + LOOP) % LOOP;
  const p = (r: readonly [number, number]) => trap((t - r[0]) / (r[1] - r[0]));
  const R = RIDES;
  if (t < R.r1[0]) return STOP_HOME;
  if (t < R.r1[1]) return lerp(STOP_HOME, STOP_B, p(R.r1));
  if (t < R.r2[0]) return STOP_B;
  if (t < R.r2[1]) return lerp(STOP_B, STOP_M, p(R.r2));
  if (t < R.r3[0]) return STOP_M;
  if (t < R.r3[1]) return lerp(STOP_M, STOP_B, p(R.r3));
  if (t < R.r4[0]) return STOP_B;
  if (t < R.r4[1]) return lerp(STOP_B, STOP_M, p(R.r4));
  if (t < R.r5[0]) return STOP_M;
  if (t < R.r5[1]) return lerp(STOP_M, STOP_B, p(R.r5));
  if (t < R.r6[0]) return STOP_B;
  if (t < R.r6[1]) return lerp(STOP_B, STOP_HOME, p(R.r6));
  return STOP_HOME;
}

const cargoAt = (t: number) => pathAt(hospitalTrainArc(t));
const inCargo = (t: number, lx: number, y: number, lz = 0): V3 => {
  const q = cargoAt(t);
  const [x, z] = rotY(lx, lz, q.yaw);
  return [q.x + x, y, q.z + z];
};
const slotAt = (t: number) => inCargo(t, 0, CARGO_FLOOR + 0.12);
const arcPoint = (a: V3, b: V3, f: number, lift: number): V3 => [lerp(a[0], b[0], f), lerp(a[1], b[1], f) + Math.sin(Math.PI * f) * lift, lerp(a[2], b[2], f)];
const win = (t: number, a: number, b: number, c: number, d: number) => smooth(a, b, t) * (1 - smooth(c, d, t));

/** Where the request card stands in the check frame, and where each manager's item sits on their screen. */
export const HOLDER_AT: V3 = [HOLDER.cx, HOLDER.cardY, HOLDER.cz + 0.06];
export const itemAt = (i: number): V3 => mgrFrames[i].at(0, ITEM_Y, 0.16);
/** Where the request card goes in and comes out of a manager's screen: above the screen, so the screen itself stays in view. */
export const dockAt = (i: number): V3 => mgrFrames[i].at(0.1, MGR.h + 0.55, 0.3);
export const PHONE_OUT: V3 = phoneFrame.at(0, 0.5, 0.3);
export const PHONE_SCREEN: V3 = phoneFrame.at(0, PHONE.cy, SCREEN_Z + 0.08);

export interface HCard {
  p: V3;
  s: number;
  yaw: number;
  pitch: number;
  /** Pop of the two empty approval slots on the card (0..1) and how far each is filled with a tick (0..1). */
  slot: [number, number];
  fill: [number, number];
  /** The small mark between the two slots that says "first, then the next". */
  link: number;
}

export interface HStory {
  t: number;
  /** A small stage (narrow screens): the marks on the screens are drawn larger. */
  compact: boolean;
  beat: number;
  trainS: number;
  cam: Cam;
  places: [number, number, number];
  /** The staff member's arm towards the phone (0 hanging .. 1 up) and the send button. */
  tap: number;
  press: number;
  /** The phone's own screen: the button used up, a waiting mark, an approved mark. */
  sent: number;
  waiting: number;
  approved: number;
  card: HCard | null;
  /** The check: how strongly it is lit and where the scan bar is (null = off). */
  check: number;
  scan: number | null;
  /** The ledger rows (0..1 each) and the stamp that carries a line from the card to the ledger. */
  rows: [number, number];
  stamp: { p: V3; s: number } | null;
  /** The two managers' screens: the item pop, the glow around the window, the slot fills, and the managers' arms and nods. */
  item: [number, number];
  glow: [number, number];
  itemFill: Array<[number, number]>;
  arm: [number, number];
  nod: [number, number];
}

const shotsH = (compact: boolean) => {
  const k = compact ? 0.9 : 1;
  const c = (tx: number, ty: number, tz: number, halfH: number, yaw: number): Cam => ({ tx, ty, tz, halfH: halfH * k, yaw });
  return {
    home: c(-4.7, 1.65, 3.8, 2.6, 20),
    hospital: c(-0.45, 1.2, -0.25, 2.5, 38),
    ledger: c(0.5, 1.25, -0.5, 2.3, 36),
    mgrs: c(4.35, 1.45, -4.9, 2.25, 26),
    follow: (x: number, z: number) => c(x, 0.8, z, 3.7, 40),
  };
};

const mixCam = (a: Cam, b: Cam, w: number): Cam => ({
  tx: lerp(a.tx, b.tx, w),
  ty: lerp(a.ty, b.ty, w),
  tz: lerp(a.tz, b.tz, w),
  halfH: lerp(a.halfH, b.halfH, w),
  yaw: lerp(a.yaw, b.yaw, w),
});

export function hospitalStory(tin: number, compact = false): HStory {
  const t = ((tin % LOOP) + LOOP) % LOOP;
  const beat = Math.min(BEATS - 1, Math.floor(t / BEAT_LEN));
  const sh = shotsH(compact);
  const R = RIDES;

  /* the phone */
  const tap = 0.05 + 0.4 * win(t, 0.5, 0.85, 1.25, 1.6);
  const press = win(t, 0.95, 1.05, 1.25, 1.4);
  const reset = 1 - smooth(23.6, 24.0, t);
  const sent = smooth(1.3, 1.5, t) * reset;
  const approved = smooth(22.95, 23.3, t) * reset;
  const waiting = smooth(1.7, 2.0, t) * reset * (1 - approved);

  /* the request card: out of the phone, to the check, to the first screen, back to the system, and so on */
  let card: HCard | null = null;
  const slots: HCard["slot"] = [smooth(6.9, 7.2, t), smooth(7.2, 7.5, t)];
  const link = smooth(7.45, 7.7, t);
  const mk = (p: V3, s: number, pitch: number, fill: [number, number], slotPop: [number, number] = [1, 1], lk = 1, yaw = 0): HCard => ({ p, s, yaw, pitch, slot: slotPop, fill, link: lk });
  const noSlots: [number, number] = [0, 0];
  if (t >= 1.3 && t < 2.9) {
    // out of the phone, into the open car at home
    const f = smooth(1.5, 2.8, t);
    const pop = Math.min(1, (t - 1.3) * 4);
    card = mk(arcPoint(PHONE_OUT, slotAt(2.8), f, 1.3), pop, 0, [0, 0], noSlots, 0);
  } else if (t >= 2.9 && t < 5.5) {
    card = mk(slotAt(t), 1, 0, [0, 0], noSlots, 0, cargoAt(t).yaw);
  } else if (t >= 5.5 && t < 8.3) {
    // the system's check: the card lifts to the frame, is scanned, gets two empty slots, and goes back aboard
    const up = smooth(5.5, 6.3, t);
    const down = smooth(7.85, 8.2, t);
    const pos = t < 7.85 ? arcPoint(slotAt(5.5), HOLDER_AT, up, 1.0) : arcPoint(HOLDER_AT, slotAt(8.2), down, 0.7);
    const standing = t < 7.85 ? up : 1 - down;
    const sc = lerp(1, HOLDER.scale, standing);
    card = mk(pos, sc, standing * (Math.PI / 2), [0, 0], slots, link, t < 5.9 ? cargoAt(5.5).yaw * (1 - up) : 0);
  } else if (t >= 8.3 && t < 9.6) {
    card = mk(slotAt(t), 1, 0, [0, 0], [1, 1], 1, cargoAt(t).yaw);
  } else if (t >= 9.6 && t < 10.35) {
    // lands on the first manager's screen
    const f = smooth(9.6, 10.3, t);
    card = mk(arcPoint(slotAt(9.6), dockAt(0), f, 0.9), (1 + 0.1 * smooth(0, 0.5, f)) * (1 - smooth(0.78, 1, f)), f * (Math.PI / 2), [0, 0], [1, 1], 1, 0);
  } else if (t >= 12.85 && t < 13.3) {
    // the approved request leaves the first screen, slot one filled
    const f = smooth(12.85, 13.3, t);
    card = mk(arcPoint(dockAt(0), slotAt(13.3), f, 0.8), 1.05 * smooth(0, 0.45, f) * (1 - f) + f, (1 - f) * (Math.PI / 2), [1, 0], [1, 1], 1, 0);
  } else if (t >= 13.3 && t < 17.0) {
    card = mk(slotAt(t), 1, 0, [1, 0], [1, 1], 1, cargoAt(t).yaw);
  } else if (t >= 17.0 && t < 17.55) {
    const f = smooth(17.0, 17.5, t);
    card = mk(arcPoint(slotAt(17.0), dockAt(1), f, 0.9), (1 + 0.1 * smooth(0, 0.5, f)) * (1 - smooth(0.78, 1, f)), f * (Math.PI / 2), [1, 0], [1, 1], 1, 0);
  } else if (t >= 18.5 && t < 18.9) {
    const f = smooth(18.5, 18.9, t);
    card = mk(arcPoint(dockAt(1), slotAt(18.9), f, 0.8), 1.05 * smooth(0, 0.45, f) * (1 - f) + f, (1 - f) * (Math.PI / 2), [1, 1], [1, 1], 1, 0);
  } else if (t >= 18.9 && t < 22.5) {
    card = mk(slotAt(t), 1, 0, [1, 1], [1, 1], 1, cargoAt(t).yaw);
  } else if (t >= 22.5 && t < 23.2) {
    const f = smooth(22.5, 23.1, t);
    card = mk(arcPoint(slotAt(22.5), PHONE_SCREEN, f, 0.9), (1 - 0.2 * f) * (1 - smooth(0.8, 1, f)), f * (Math.PI / 2), [1, 1], [1, 1], 1, 0);
  }

  /* the check */
  const check = win(t, 6.0, 6.3, 7.8, 8.1);
  const scan = t >= 6.3 && t < 6.9 ? (t - 6.3) / 0.6 : null;

  /* the ledger: a line goes from the card to the ledger, then the row appears */
  const rows: HStory["rows"] = [smooth(15.05, 15.45, t) * smooth(24.0, 23.65, t), smooth(20.6, 21.0, t) * smooth(24.0, 23.65, t)];
  let stamp: HStory["stamp"] = null;
  for (const [a, b, row] of [[14.7, 15.15, 0], [20.2, 20.65, 1]] as const) {
    if (t >= a && t < b) {
      const f = smooth(a, b, t);
      const from = slotAt(a);
      const to = ledgerFrame.at(-0.62, LEDGER_ROWS[row], 0.2);
      stamp = { p: arcPoint(from, to, f, 1.1), s: 1 - smooth(0.85, 1, f) * 0.6 };
    }
  }

  /* the managers' screens */
  const item: HStory["item"] = [smooth(10.15, 10.5, t) * (1 - smooth(12.85, 13.15, t)), smooth(17.35, 17.7, t) * (1 - smooth(18.5, 18.8, t))];
  const itemFill: HStory["itemFill"] = [
    [smooth(12.45, 12.75, t), 0],
    [1, smooth(18.25, 18.55, t)],
  ];
  const glow: HStory["glow"] = [item[0], item[1]];
  const arm: HStory["arm"] = [0.05 + 0.4 * win(t, 11.95, 12.3, 12.6, 12.95), 0.05 + 0.4 * win(t, 17.9, 18.2, 18.4, 18.75)];
  const nodAt = (a: number, b: number) => win(t, a, (a + b) / 2, (a + b) / 2, b);
  const nod: HStory["nod"] = [nodAt(10.6, 11.2), nodAt(17.6, 18.0)];

  /* the camera: a shot per place, the follow shot while the train rides */
  const keys: Array<[number, Cam]> = [
    [0, sh.home],
    [3.8, sh.home],
    [5.5, sh.hospital],
    [8.0, sh.hospital],
    [9.8, sh.mgrs],
    [12.9, sh.mgrs],
    [14.8, sh.ledger],
    [15.7, sh.ledger],
    [17.1, sh.mgrs],
    [18.8, sh.mgrs],
    [20.2, sh.ledger],
    [21.0, sh.ledger],
    [22.6, sh.home],
    [LOOP, sh.home],
  ];
  let cam = keys[0][1];
  for (let i = 0; i < keys.length - 1; i++) {
    if (t >= keys[i][0] && t < keys[i + 1][0]) cam = mixCam(keys[i][1], keys[i + 1][1], smooth(keys[i][0], keys[i + 1][0], t));
  }
  const cg = cargoAt(t);
  const wf = Math.max(...Object.values(R).map((r) => win(t, r[0] - 0.3, r[0] + 0.35, r[1] - 0.45, r[1] + 0.2)));
  cam = mixCam(cam, sh.follow(cg.x, cg.z), wf);

  const places: HStory["places"] = [
    t < 12 ? 1 - smooth(3.9, 4.4, t) : smooth(21.9, 22.4, t),
    Math.max(win(t, 5.1, 5.5, 8.0, 8.4), win(t, 14.5, 14.9, 15.7, 16.1), win(t, 19.9, 20.2, 20.9, 21.3)),
    Math.max(win(t, 9.4, 9.8, 13.0, 13.4), win(t, 16.8, 17.2, 18.7, 19.0)),
  ];

  return { t, compact, beat, trainS: hospitalTrainArc(t), cam, places, tap, press, sent, waiting, approved, card, check, scan, rows, stamp, item, glow, itemFill, arm, nod };
}

