import { INK, shade, type Basis, type Frame, type Part, type Pose, type V3 } from "./world";

/**
 * Everything in the story that moves, as plain primitives (box, cylinder, sphere) with a position, a size, a turn and a
 * colour. The three.js scene draws them as three instanced meshes plus an ink hull each; the static fallback turns the
 * same list into polygons. Both read this one function, so the picture and the fallback cannot disagree.
 */
export interface Prim {
  k: "box" | "cyl" | "sph";
  p: V3;
  /** Full size along the primitive's own axes (a cylinder's axis is y). */
  s: V3;
  yaw: number;
  pitch: number;
  roll: number;
  c: string;
  /** Ink outline around it. */
  o: boolean;
  /** Unlit: the colour as given (decals on a screen). */
  flat: boolean;
}

export interface PrimOptions {
  /** A real screenshot replaces the drawn phone screen / staff screen: overlays tied to the drawing step aside. */
  phoneImage: boolean;
  panelImage: boolean;
  /** The second manager's screen, in the story that has one. */
  panel2Image?: boolean;
}

export const KP = 0.88;
export const HALF_PI = Math.PI / 2;

export class Out {
  list: Prim[] = [];
  add(k: Prim["k"], p: V3, s: V3, c: string, o = true, yaw = 0, pitch = 0, roll = 0, flat = false) {
    if (s[0] <= 0.001 || s[1] <= 0.001 || s[2] <= 0.001) return;
    this.list.push({ k, p, s, yaw, pitch, roll, c, o, flat });
  }
  /** Box in a frame's local coordinates. */
  fbox(f: Frame, lx: number, ly: number, lz: number, sx: number, sy: number, sz: number, c: string, o = true, roll = 0, flat = false) {
    this.add("box", f.at(lx, ly, lz), [sx, sy, sz], c, o, f.yaw, 0, roll, flat);
  }
  /** Disc whose axis is the frame's normal. */
  fdisc(f: Frame, lx: number, ly: number, lz: number, d: number, thick: number, c: string, o = false, flat = true) {
    this.add("cyl", f.at(lx, ly, lz), [d, thick, d], c, o, f.yaw, HALF_PI, 0, flat);
  }
  /** Bar between two points of the frame's plane. */
  fseg(f: Frame, ax: number, ay: number, bx: number, by: number, lz: number, thick: number, depth: number, c: string, o = true, flat = false) {
    const len = Math.hypot(bx - ax, by - ay);
    this.fbox(f, (ax + bx) / 2, (ay + by) / 2, lz, len, thick, depth, c, o, Math.atan2(by - ay, bx - ax), flat);
  }
}

/** A person standing on the ground of frame `f`, facing -z (towards what the frame's normal points away from). */
export function person(out: Out, f: Frame, p: Pose, look: { shirt: string; sleeve: string; skin: string; legs: string; hair: string }, nod = 0, face = false) {
  const m = (x: number, y: number): [number, number] => [x * KP, (y + 1.3) * KP];
  const J = p.joints.map(([x, y]) => m(x, y));
  const [neck, lsh, rsh, lel, rel, lwr, rwr, pel, lkn, rkn, lan, ran] = J;
  const th = 0.17 * KP;
  // legs: thigh and shin from the hips
  const hips: Array<[number, number]> = [[pel[0] - 0.18 * KP, pel[1]], [pel[0] + 0.18 * KP, pel[1]]];
  [[hips[0], lkn, lan], [hips[1], rkn, ran]].forEach(([h, k, a]) => {
    out.fseg(f, h[0], h[1], k[0], k[1], 0, th, th, look.legs);
    out.fseg(f, k[0], k[1], a[0], a[1], 0, th * 0.9, th * 0.9, look.legs);
    out.fbox(f, a[0], a[1] + 0.05, -0.08, th * 1.1, 0.1, 0.34 * KP, look.legs);
  });
  // torso, from the pelvis up to the shoulders
  const cy = (neck[1] + pel[1]) / 2 + 0.02;
  out.fbox(f, 0, cy, 0, 0.62 * KP, neck[1] - pel[1] + 0.08 * KP, 0.3 * KP, look.shirt);
  // arms
  const ar = 0.13 * KP;
  [[lsh, lel, lwr], [rsh, rel, rwr]].forEach(([s, e, w]) => {
    out.fseg(f, s[0], s[1], e[0], e[1], 0, ar * 1.25, ar * 1.25, look.sleeve);
    out.fseg(f, e[0], e[1], w[0], w[1], 0, ar, ar, look.skin);
    out.add("sph", f.at(w[0], w[1], 0), [ar * 1.5, ar * 1.5, ar * 1.5], look.skin, true, f.yaw);
  });
  // head and hair (seen from behind: the hair covers the back of the head)
  const hx = p.head[0] * KP;
  const hy = (p.head[1] + 1.3) * KP - nod * 0.05;
  const hz = -nod * 0.07;
  const hr = 0.46 * KP;
  out.add("sph", f.at(hx, hy, hz), [hr, hr, hr], look.skin, true, f.yaw);
  if (face) {
    out.add("sph", f.at(hx, hy + 0.06, hz + 0.07), [hr * 1.04, hr * 0.96, hr * 0.96], look.hair, false, f.yaw);
    for (const s of [-1, 1]) out.add("box", f.at(hx + s * 0.09, hy - 0.02, hz - hr * 0.5), [0.07, 0.08, 0.05], INK, false, f.yaw);
  } else {
    out.add("sph", f.at(hx, hy + 0.03, hz + 0.05), [hr * 1.02, hr * 1.0, hr * 0.92], look.hair, false, f.yaw);
  }
  out.fbox(f, 0, neck[1] + 0.02, 0, 0.14, 0.12, 0.14, look.skin, false);
}

/* ------------------------------------------------------------ fallback */

const rot = (v: V3, pr: Prim): V3 => {
  let [x, y, z] = v;
  let c = Math.cos(pr.roll);
  let s = Math.sin(pr.roll);
  [x, y] = [x * c - y * s, x * s + y * c];
  c = Math.cos(pr.pitch);
  s = Math.sin(pr.pitch);
  [y, z] = [y * c - z * s, y * s + z * c];
  c = Math.cos(pr.yaw);
  s = Math.sin(pr.yaw);
  [x, z] = [x * c + z * s, -x * s + z * c];
  return [x, y, z];
};

/** One primitive as polygons for the flat SVG. Spheres become discs facing the camera. */
export function primPart(pr: Prim, i: number, B: Basis): Part {
  const polys: Part["polys"] = [];
  const at = (l: V3): V3 => {
    const r = rot(l, pr);
    return [pr.p[0] + r[0], pr.p[1] + r[1], pr.p[2] + r[2]];
  };
  const col = (n: V3) => (pr.flat ? pr.c : shade(pr.c, n));
  const [sx, sy, sz] = pr.s;
  if (pr.k === "box") {
    const h = [sx / 2, sy / 2, sz / 2];
    const faces: Array<[V3, V3[]]> = [
      [[1, 0, 0], [[h[0], -h[1], -h[2]], [h[0], -h[1], h[2]], [h[0], h[1], h[2]], [h[0], h[1], -h[2]]]],
      [[-1, 0, 0], [[-h[0], -h[1], -h[2]], [-h[0], -h[1], h[2]], [-h[0], h[1], h[2]], [-h[0], h[1], -h[2]]]],
      [[0, 1, 0], [[-h[0], h[1], -h[2]], [-h[0], h[1], h[2]], [h[0], h[1], h[2]], [h[0], h[1], -h[2]]]],
      [[0, -1, 0], [[-h[0], -h[1], -h[2]], [-h[0], -h[1], h[2]], [h[0], -h[1], h[2]], [h[0], -h[1], -h[2]]]],
      [[0, 0, 1], [[-h[0], -h[1], h[2]], [h[0], -h[1], h[2]], [h[0], h[1], h[2]], [-h[0], h[1], h[2]]]],
      [[0, 0, -1], [[-h[0], -h[1], -h[2]], [h[0], -h[1], -h[2]], [h[0], h[1], -h[2]], [-h[0], h[1], -h[2]]]],
    ];
    for (const [n, vs] of faces) {
      const wn = rot(n, pr);
      polys.push({ v: vs.map(at), color: col(wn), n: wn, edge: pr.o });
    }
  } else if (pr.k === "cyl") {
    const N = 14;
    const ring = (y: number) => Array.from({ length: N }, (_, k): V3 => [Math.cos((k / N) * Math.PI * 2) * (sx / 2), y, Math.sin((k / N) * Math.PI * 2) * (sz / 2)]);
    const lo = ring(-sy / 2);
    const hi = ring(sy / 2);
    for (let k = 0; k < N; k++) {
      const j = (k + 1) % N;
      const am = ((k + 0.5) / N) * Math.PI * 2;
      const wn = rot([Math.cos(am), 0, Math.sin(am)], pr);
      polys.push({ v: [lo[k], lo[j], hi[j], hi[k]].map(at), color: col(wn), n: wn, edge: false });
    }
    const wn = rot([0, 1, 0], pr);
    polys.push({ v: hi.map(at), color: col(wn), n: wn, edge: pr.o });
    const wm = rot([0, -1, 0], pr);
    polys.push({ v: lo.map(at), color: col(wm), n: wm, edge: pr.o });
  } else {
    const N = 16;
    const toward: V3 = [-B.f[0], -B.f[1], -B.f[2]];
    polys.push({
      v: Array.from({ length: N }, (_, k): V3 => {
        const a = (k / N) * Math.PI * 2;
        const rr = sx / 2;
        return [pr.p[0] + (B.r[0] * Math.cos(a) + B.u[0] * Math.sin(a)) * rr, pr.p[1] + (B.r[1] * Math.cos(a) + B.u[1] * Math.sin(a)) * rr, pr.p[2] + (B.r[2] * Math.cos(a) + B.u[2] * Math.sin(a)) * rr];
      }),
      color: col([0.3, 0.8, 0.5]),
      n: toward,
      edge: pr.o,
    });
  }
  return { id: `p${i}`, layer: 3, key: pr.p, polys, segs: [] };
}
