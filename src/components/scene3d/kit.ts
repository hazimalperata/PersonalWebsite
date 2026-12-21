import { INK, lineDefs, PAPER } from "@/data/lines";

/**
 * The shared kit of the system scenes, as plain data: polygons with flat colours and ink edges, the track path, the
 * exercise figure, the 24 s story timeline and the camera maths. No WebGL in here: the three.js scene turns it into
 * meshes and the static fallback turns the very same polygons into an SVG, so the two can never drift apart.
 *
 * The story has six beats of four seconds. Everything that moves is a pure function of the loop clock.
 */

export type V3 = [number, number, number];

export const BEAT_LEN = 4;
export const BEATS = 6;
export const LOOP = BEAT_LEN * BEATS;


const lc = (id: string) => lineDefs.find((l) => l.id === id)!.color;
export const ORANGE = lc("systems");
export const RED = lc("mobile");
export const GREEN = lc("panels");
export const BLUE = lc("web");
export { INK, PAPER };
export const WHITE = "#FFFFFF";
export const HAIR = "#D8D5CC";
export const MUTE = "#5A5F66";
export const SCREEN = "#FBFAF6";

/* ------------------------------------------------------------------ colour */

const hexToRgb = (h: string): V3 => {
  const n = parseInt(h.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};
const rgbToHex = (c: V3) => `#${c.map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0")).join("")}`;
export const mix = (a: string, b: string, t: number): string => {
  const x = hexToRgb(a);
  const y = hexToRgb(b);
  return rgbToHex([x[0] + (y[0] - x[0]) * t, x[1] + (y[1] - x[1]) * t, x[2] + (y[2] - x[2]) * t]);
};
const luma = (h: string) => {
  const [r, g, b] = hexToRgb(h);
  return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
};

export const LIGHT: V3 = (() => {
  const v: V3 = [0.35, 0.85, 0.5];
  const l = Math.hypot(...v);
  return [v[0] / l, v[1] / l, v[2] / l];
})();

/** Flat shade of a face by its world normal: light colours darken, dark colours lighten a little (so ink still has form). */
export function shade(base: string, n: V3): string {
  const lum = Math.max(0, n[0] * LIGHT[0] + n[1] * LIGHT[1] + n[2] * LIGHT[2]) / 0.81;
  const q = Math.round(Math.min(1, lum) * 6) / 6;
  if (luma(base) < 0.2) return mix(base, "#5B626D", q * 0.5);
  return mix(mix(base, "#7E7A70", 0.3), base, 0.3 + 0.7 * q);
}

/* --------------------------------------------------------------- geometry */

export interface Poly {
  v: V3[];
  color: string;
  n: V3;
  /** Drawn with an ink outline in the static fallback (the 3D scene draws the part's `segs` instead). */
  edge: boolean;
  /** Decal order: a polygon lying on another one is painted after it, whatever the depth says. */
  o?: number;
}
export interface Seg {
  a: V3;
  b: V3;
  sil?: boolean;
}
export interface Part {
  id: string;
  /** 0 island, 1 shadow, 2 track, 3 object. Painter order in the fallback. */
  layer: number;
  key: V3;
  alpha?: number;
  polys: Poly[];
  segs: Seg[];
}

export const rotY = (x: number, z: number, yaw: number): [number, number] => [x * Math.cos(yaw) + z * Math.sin(yaw), -x * Math.sin(yaw) + z * Math.cos(yaw)];

export class Builder {
  polys: Poly[] = [];
  segs: Seg[] = [];

  box(cx: number, y0: number, cz: number, sx: number, sy: number, sz: number, yaw: number, color: string, edges = true): this {
    const y1 = y0 + sy;
    const hx = sx / 2;
    const hz = sz / 2;
    const P = (lx: number, y: number, lz: number): V3 => {
      const [x, z] = rotY(lx, lz, yaw);
      return [cx + x, y, cz + z];
    };
    const N = (nx: number, nz: number): V3 => {
      const [x, z] = rotY(nx, nz, yaw);
      return [x, 0, z];
    };
    const faces: Array<{ v: V3[]; n: V3 }> = [
      { v: [P(-hx, y1, -hz), P(-hx, y1, hz), P(hx, y1, hz), P(hx, y1, -hz)], n: [0, 1, 0] },
      { v: [P(hx, y0, -hz), P(hx, y0, hz), P(hx, y1, hz), P(hx, y1, -hz)], n: N(1, 0) },
      { v: [P(-hx, y0, -hz), P(-hx, y0, hz), P(-hx, y1, hz), P(-hx, y1, -hz)], n: N(-1, 0) },
      { v: [P(-hx, y0, hz), P(hx, y0, hz), P(hx, y1, hz), P(-hx, y1, hz)], n: N(0, 1) },
      { v: [P(-hx, y0, -hz), P(hx, y0, -hz), P(hx, y1, -hz), P(-hx, y1, -hz)], n: N(0, -1) },
    ];
    for (const f of faces) this.polys.push({ v: f.v, color: shade(color, f.n), n: f.n, edge: edges });
    if (edges) {
      const c = [P(-hx, y0, -hz), P(hx, y0, -hz), P(hx, y0, hz), P(-hx, y0, hz)];
      const d = [P(-hx, y1, -hz), P(hx, y1, -hz), P(hx, y1, hz), P(-hx, y1, hz)];
      for (let i = 0; i < 4; i++) {
        this.segs.push({ a: c[i], b: c[(i + 1) % 4] }, { a: d[i], b: d[(i + 1) % 4] }, { a: c[i], b: d[i] });
      }
    }
    return this;
  }

  cyl(cx: number, y0: number, cz: number, r: number, h: number, color: string, edges = true, segs = 28, o = 0): this {
    const y1 = y0 + h;
    const ring = (y: number): V3[] => Array.from({ length: segs }, (_, i) => [cx + Math.cos((i / segs) * Math.PI * 2) * r, y, cz + Math.sin((i / segs) * Math.PI * 2) * r]);
    const lo = ring(y0);
    const hi = ring(y1);
    for (let i = 0; i < segs; i++) {
      const j = (i + 1) % segs;
      const am = ((i + 0.5) / segs) * Math.PI * 2;
      const n: V3 = [Math.cos(am), 0, Math.sin(am)];
      this.polys.push({ v: [lo[i], lo[j], hi[j], hi[i]], color: shade(color, n), n, edge: false, o });
    }
    this.polys.push({ v: hi, color: shade(color, [0, 1, 0]), n: [0, 1, 0], edge: edges, o });
    if (edges) {
      for (let i = 0; i < segs; i++) {
        const j = (i + 1) % segs;
        this.segs.push({ a: hi[i], b: hi[j] }, { a: lo[i], b: lo[j] });
      }
      const s = Math.SQRT1_2 * r;
      this.segs.push({ a: [cx + s, y0, cz - s], b: [cx + s, y1, cz - s], sil: true }, { a: [cx - s, y0, cz + s], b: [cx - s, y1, cz + s], sil: true });
    }
    return this;
  }

  cone(cx: number, y0: number, cz: number, r: number, h: number, color: string, segs = 8): this {
    const tip: V3 = [cx, y0 + h, cz];
    const ring: V3[] = Array.from({ length: segs }, (_, i) => [cx + Math.cos(((i + 0.5) / segs) * Math.PI * 2) * r, y0, cz + Math.sin(((i + 0.5) / segs) * Math.PI * 2) * r]);
    for (let i = 0; i < segs; i++) {
      const j = (i + 1) % segs;
      const am = ((i + 1) / segs) * Math.PI * 2;
      const nl = Math.hypot(h, r);
      const n: V3 = [(Math.cos(am) * h) / nl, r / nl, (Math.sin(am) * h) / nl];
      this.polys.push({ v: [ring[i], ring[j], tip], color: shade(color, n), n, edge: true });
    }
    for (let i = 0; i < segs; i++) this.segs.push({ a: ring[i], b: ring[(i + 1) % segs] });
    const s = Math.SQRT1_2 * r;
    this.segs.push({ a: [cx + s, y0, cz - s], b: tip, sil: true }, { a: [cx - s, y0, cz + s], b: tip, sil: true });
    return this;
  }

  flat(pts: Array<[number, number]>, y: number, color: string, edge = false): this {
    this.polys.push({ v: pts.map(([x, z]) => [x, y, z] as V3), color, n: [0, 1, 0], edge });
    return this;
  }
  ellipse(cx: number, y: number, cz: number, rx: number, rz: number, yaw: number, color: string, segs = 28): this {
    const pts = Array.from({ length: segs }, (_, i) => {
      const [x, z] = rotY(Math.cos((i / segs) * Math.PI * 2) * rx, Math.sin((i / segs) * Math.PI * 2) * rz, yaw);
      return [cx + x, cz + z] as [number, number];
    });
    return this.flat(pts, y, color);
  }

  ribbon(pts: Array<[number, number]>, half: number, y0: number, y1: number, color: string, o = 0): this {
    const L: Array<[number, number]> = [];
    const R: Array<[number, number]> = [];
    for (let i = 0; i < pts.length; i++) {
      const a = pts[Math.max(0, i - 1)];
      const b = pts[Math.min(pts.length - 1, i + 1)];
      const dx = b[0] - a[0];
      const dz = b[1] - a[1];
      const l = Math.hypot(dx, dz) || 1;
      const nx = -dz / l;
      const nz = dx / l;
      L.push([pts[i][0] + nx * half, pts[i][1] + nz * half]);
      R.push([pts[i][0] - nx * half, pts[i][1] - nz * half]);
    }
    for (let i = 0; i < pts.length - 1; i++) {
      this.polys.push({ v: [[L[i][0], y1, L[i][1]], [R[i][0], y1, R[i][1]], [R[i + 1][0], y1, R[i + 1][1]], [L[i + 1][0], y1, L[i + 1][1]]], color: shade(color, [0, 1, 0]), n: [0, 1, 0], edge: false, o });
      for (const [S, sign] of [[L, 1], [R, -1]] as const) {
        const dx = S[i + 1][0] - S[i][0];
        const dz = S[i + 1][1] - S[i][1];
        const l = Math.hypot(dx, dz) || 1;
        const n: V3 = [(-dz / l) * sign, 0, (dx / l) * sign];
        this.polys.push({ v: [[S[i][0], y0, S[i][1]], [S[i + 1][0], y0, S[i + 1][1]], [S[i + 1][0], y1, S[i + 1][1]], [S[i][0], y1, S[i][1]]], color: shade(color, n), n, edge: false, o });
      }
    }
    return this;
  }

  part(id: string, layer: number, key: V3, alpha?: number): Part {
    return { id, layer, key, alpha, polys: this.polys, segs: this.segs };
  }
}

/* ------------------------------------------------------------------- path */

export const LEG = 4.4;
export const S0: [number, number] = [-LEG, LEG];
export const C1: [number, number] = [0, LEG];
export const S1: [number, number] = [0, 0];
export const C2: [number, number] = [LEG, 0];
export const S2: [number, number] = [LEG, -LEG];
const START: [number, number] = [-5.7, LEG];
const END: [number, number] = [LEG, -5.0];
const FILLET = 1.5;

function buildPath() {
  const corners: Array<[number, number]> = [START, C1, S1, C2, END];
  const pts: Array<[number, number]> = [corners[0]];
  for (let i = 1; i < corners.length - 1; i++) {
    const p = corners[i - 1];
    const c = corners[i];
    const q = corners[i + 1];
    const d1: [number, number] = [Math.sign(c[0] - p[0]), Math.sign(c[1] - p[1])];
    const d2: [number, number] = [Math.sign(q[0] - c[0]), Math.sign(q[1] - c[1])];
    const a: [number, number] = [c[0] - d1[0] * FILLET, c[1] - d1[1] * FILLET];
    const b: [number, number] = [c[0] + d2[0] * FILLET, c[1] + d2[1] * FILLET];
    pts.push(a);
    const ctr: [number, number] = [a[0] + d2[0] * FILLET, a[1] + d2[1] * FILLET];
    const a0 = Math.atan2(a[1] - ctr[1], a[0] - ctr[0]);
    const a1 = Math.atan2(b[1] - ctr[1], b[0] - ctr[0]);
    let da = a1 - a0;
    while (da > Math.PI) da -= Math.PI * 2;
    while (da < -Math.PI) da += Math.PI * 2;
    const N = 10;
    for (let k = 1; k < N; k++) {
      const ang = a0 + (da * k) / N;
      pts.push([ctr[0] + Math.cos(ang) * FILLET, ctr[1] + Math.sin(ang) * FILLET]);
    }
    pts.push(b);
  }
  pts.push(corners[corners.length - 1]);
  const cum = [0];
  for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const arcOf = (target: [number, number]) => {
    let best = 0;
    let bd = Infinity;
    pts.forEach((p, i) => {
      const d = Math.hypot(p[0] - target[0], p[1] - target[1]);
      if (d < bd) {
        bd = d;
        best = i;
      }
    });
    return cum[best];
  };
  return { pts, cum, length: cum[cum.length - 1], arc0: arcOf(S0), arcB: arcOf(S1), arcQ: arcOf(S2) };
}
export const PATH = buildPath();

export function pathAt(s: number): { x: number; z: number; yaw: number } {
  const { pts, cum, length } = PATH;
  if (s <= 0) return { x: pts[0][0] + s, z: pts[0][1], yaw: 0 };
  if (s >= length) {
    const a = pts[pts.length - 2];
    const b = pts[pts.length - 1];
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const ex = (b[0] - a[0]) / l;
    const ez = (b[1] - a[1]) / l;
    return { x: b[0] + ex * (s - length), z: b[1] + ez * (s - length), yaw: Math.atan2(-ez, ex) };
  }
  let i = 0;
  while (i < pts.length - 2 && cum[i + 1] < s) i++;
  const a = pts[i];
  const b = pts[i + 1];
  const seg = cum[i + 1] - cum[i] || 1;
  const t = (s - cum[i]) / seg;
  const dx = b[0] - a[0];
  const dz = b[1] - a[1];
  return { x: a[0] + dx * t, z: a[1] + dz * t, yaw: Math.atan2(-dz, dx) };
}

/* ----------------------------------------------------------------- frames */

/** A standing panel: a point on the floor, a heading, and local screen coordinates (x right, y up, z out). */
export class Frame {
  constructor(
    public cx: number,
    public y0: number,
    public cz: number,
    public yaw: number,
  ) {}
  at(lx: number, ly: number, lz = 0): V3 {
    const [x, z] = rotY(lx, lz, this.yaw);
    return [this.cx + x, this.y0 + ly, this.cz + z];
  }
  dir(lx: number, lz: number): V3 {
    const [x, z] = rotY(lx, lz, this.yaw);
    return [x, 0, z];
  }
  rect(b: Builder, x0: number, y0: number, x1: number, y1: number, lz: number, color: string, edge = false) {
    b.polys.push({ v: [this.at(x0, y0, lz), this.at(x1, y0, lz), this.at(x1, y1, lz), this.at(x0, y1, lz)], color, n: this.dir(0, 1), edge, o: Math.round(lz * 1000) });
    if (edge) {
      const c = [this.at(x0, y0, lz), this.at(x1, y0, lz), this.at(x1, y1, lz), this.at(x0, y1, lz)];
      for (let i = 0; i < 4; i++) b.segs.push({ a: c[i], b: c[(i + 1) % 4] });
    }
  }
  disc(b: Builder, x: number, y: number, r: number, lz: number, color: string, segs = 20) {
    b.polys.push({ v: Array.from({ length: segs }, (_, i) => this.at(x + Math.cos((i / segs) * Math.PI * 2) * r, y + Math.sin((i / segs) * Math.PI * 2) * r, lz)), color, n: this.dir(0, 1), edge: false, o: Math.round(lz * 1000) });
  }
}

export const ISLAND = 1.95;

/* ------------------------------------------------------------------ train */

/** The train is symmetrical (a cab at both ends and an open car in the middle), so it can go back the way it came. */
export function buildCar(kind: "cab" | "cargo"): Part {
  const b = new Builder();
  const w = 0.62;
  if (kind === "cab") {
    const len = 1.0;
    const h = 0.5;
    b.box(0, 0, 0, len, h, w, 0, WHITE);
    b.box(0, 0, 0, len + 0.004, 0.14, w + 0.004, 0, INK, false);
    b.box(0, h, 0, 0.62, 0.26, w - 0.06, 0, WHITE);
    for (const side of [-1, 1]) {
      const z = (side * (w + 0.008)) / 2;
      const n: V3 = [0, 0, side];
      b.polys.push({ v: [[-0.2, h + 0.06, z], [0.2, h + 0.06, z], [0.2, h + 0.2, z], [-0.2, h + 0.2, z]], color: shade(INK, n), n, edge: false, o: 1 });
    }
    for (const side of [-1, 1]) {
      const x = side * (len / 2 + 0.004);
      const n: V3 = [side, 0, 0];
      b.polys.push({ v: [[x, 0.2, -0.2], [x, 0.2, 0.2], [x, 0.44, 0.2], [x, 0.44, -0.2]], color: shade(INK, n), n, edge: false, o: 1 });
    }
    return b.part("car-cab", 3, [0, 0, 0]);
  }
  const len = 1.1;
  b.box(0, 0, 0, len, 0.34, w, 0, WHITE);
  b.box(0, 0, 0, len + 0.004, 0.12, w + 0.004, 0, INK, false);
  for (const side of [-1, 1]) {
    b.box(0, 0.34, (side * (w - 0.06)) / 2, len, 0.24, 0.06, 0, WHITE);
    b.box((side * (len - 0.06)) / 2, 0.34, 0, 0.06, 0.24, w - 0.12, 0, WHITE);
  }
  return b.part("car-cargo", 3, [0, 0, 0]);
}
export const CAR_OFFSETS = [-1.15, 0, 1.15] as const;
export const CAR_KINDS = ["cab", "cargo", "cab"] as const;
/** Height of a car's base above the island. */
export const CAR_Y = 0.2;
/** Top of the open car's floor, above the island. */
export const CARGO_FLOOR = CAR_Y + 0.34;

export function transformPart(p: Part, pos: V3, yaw: number): Part {
  const f = (v: V3): V3 => {
    const [x, z] = rotY(v[0], v[2], yaw);
    return [pos[0] + x, pos[1] + v[1], pos[2] + z];
  };
  const g = (n: V3): V3 => {
    const [x, z] = rotY(n[0], n[2], yaw);
    return [x, n[1], z];
  };
  return {
    ...p,
    polys: p.polys.map((q) => ({ ...q, v: q.v.map(f), n: g(q.n) })),
    segs: p.segs.map((s) => ({ ...s, a: f(s.a), b: f(s.b) })),
  };
}

export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
export const smooth = (a: number, b: number, v: number) => {
  const t = clamp01((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};
export const easeOut = (t: number) => 1 - Math.pow(1 - t, 3);
/** Accelerate, cruise, brake: constant speed in the middle so a following camera never lurches. */
export const trap = (p: number, a = 0.22) => {
  const x = clamp01(p);
  const v = 1 / (1 - a);
  if (x < a) return (v * x * x) / (2 * a);
  if (x > 1 - a) return 1 - (v * (1 - x) * (1 - x)) / (2 * a);
  return (v * a) / 2 + v * (x - a);
};

export interface Cam {
  tx: number;
  ty: number;
  tz: number;
  halfH: number;
  yaw: number;
}
export const PITCH = 34;

/* ----------------------------------------------------------------- camera */

export interface Basis {
  r: V3;
  u: V3;
  f: V3;
}
export function basis(yawDeg: number, pitchDeg = PITCH): Basis {
  const yaw = (yawDeg * Math.PI) / 180;
  const pit = (pitchDeg * Math.PI) / 180;
  const dir: V3 = [Math.sin(yaw) * Math.cos(pit), Math.sin(pit), Math.cos(yaw) * Math.cos(pit)];
  const f: V3 = [-dir[0], -dir[1], -dir[2]];
  const r: V3 = [-f[2], 0, f[0]];
  const rl = Math.hypot(r[0], r[2]);
  r[0] /= rl;
  r[2] /= rl;
  const u: V3 = [r[1] * f[2] - r[2] * f[1], r[2] * f[0] - r[0] * f[2], r[0] * f[1] - r[1] * f[0]];
  return { r, u, f };
}

/** Screen position of a world point as fractions of the frame (0..1, y down) and a depth for sorting. */
export function project(p: V3, c: Cam, aspect: number): { x: number; y: number; depth: number } {
  const B = basis(c.yaw);
  const d: V3 = [p[0] - c.tx, p[1] - c.ty, p[2] - c.tz];
  const sx = d[0] * B.r[0] + d[1] * B.r[1] + d[2] * B.r[2];
  const sy = d[0] * B.u[0] + d[1] * B.u[1] + d[2] * B.u[2];
  const depth = d[0] * B.f[0] + d[1] * B.f[1] + d[2] * B.f[2];
  return { x: 0.5 + sx / (2 * c.halfH * aspect), y: 0.5 - sy / (2 * c.halfH), depth };
}
