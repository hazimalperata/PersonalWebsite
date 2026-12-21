import { describe, expect, it } from "vitest";
import { ASSEMBLE_FROM, ASSEMBLE_SEAT, assemble, bezier, REST_LEVEL, REST_PITCH, REST_YAW, type Intro, type IntroState } from "./intros";

function numbers(v: unknown, out: number[] = []): number[] {
  if (typeof v === "number") out.push(v);
  else if (Array.isArray(v)) v.forEach((x) => numbers(x, out));
  else if (v && typeof v === "object") Object.values(v).forEach((x) => numbers(x, out));
  return out;
}

const grid = (i: Intro) => Array.from({ length: Math.round(i.duration * 200) + 1 }, (_, k) => k / 200);

describe("bezier easing", () => {
  it("runs from 0 to 1 and is monotone for a normal curve", () => {
    const e = bezier(0.3, 0, 0.15, 1);
    expect(e(0)).toBe(0);
    expect(e(1)).toBe(1);
    let prev = 0;
    for (let x = 0; x <= 1; x += 0.01) {
      const y = e(x);
      expect(y).toBeGreaterThanOrEqual(prev - 1e-9);
      prev = y;
    }
  });
});

describe.each([assemble])("intro $id", (intro) => {
  it("has a duration of 2.4 to 3.6 seconds (the final intro: up to 4.6)", () => {
    expect(intro.duration).toBeGreaterThanOrEqual(2.4);
    expect(intro.duration).toBeLessThanOrEqual(intro.id === 21 ? 4.6 : 3.6);
  });

  it("never produces NaN or infinity, before the start or long after the end", () => {
    for (const t of [...grid(intro), -1, 50]) for (const n of numbers(intro.state(t))) expect(Number.isFinite(n)).toBe(true);
  });

  it("starts away from the finished mark and ends exactly at rest", () => {
    const a = intro.state(0);
    const e = intro.state(intro.duration);
    const far = numbers(intro.state(intro.duration + 30));
    numbers(e).forEach((v, k) => expect(v).toBeCloseTo(far[k], 4));
    for (const p of e.pieces) for (const v of Object.values(p)) expect(v).toBeCloseTo(0, 9);
    expect(e.yaw).toBeCloseTo(REST_YAW, 9);
    expect(e.pitch).toBeCloseTo(REST_PITCH, 9);
    expect(e.rigZ).toBeCloseTo(0, 9);
    for (const k of ["env", "key", "dim", "pool", "shadow", "shadowOff", "sqx"] as const) expect(e[k]).toBeCloseTo(1, 9);
    for (const k of ["bandAmt", "bandGain", "rim", "back"] as const) expect(e[k]).toBeCloseTo(0, 9);
    for (const v of [...e.edge, ...e.lineAmt, ...e.head, ...e.seam]) expect(v).toBeCloseTo(0, 9);
    expect(e.level).toBeCloseTo(REST_LEVEL, 9);
    // the start is a different picture: darker or taken apart or turned away
    const apart = a.pieces.some((p) => Math.abs(p.x) + Math.abs(p.y) + Math.abs(p.z) > 1);
    expect(apart || a.env < 0.7 || a.back > 0 || Math.abs(a.yaw - REST_YAW) > 0.2).toBe(true);
    expect(a.level).toBeLessThan(REST_LEVEL * 0.9);
  });

  it("has a real peak and the light only goes down after it", () => {
    const g = grid(intro);
    const lv = g.map((t) => intro.state(t).level);
    const max = Math.max(...lv);
    const at = lv.indexOf(max);
    expect(max).toBeGreaterThan(REST_LEVEL * 1.2);
    expect(g[at]).toBeGreaterThan(intro.duration * 0.3);
    expect(g[at]).toBeLessThan(intro.duration * 0.85);
    for (let k = at + 1; k < lv.length; k++) expect(lv[k]).toBeLessThanOrEqual(lv[k - 1] + 1e-9);
    expect(lv[lv.length - 1]).toBeCloseTo(REST_LEVEL, 9);
  });

  it("changes no light value faster than 120 ms allows (no strobe)", () => {
    const dt = 0.01;
    let prev: IntroState = intro.state(0);
    for (let t = dt; t <= intro.duration + dt; t += dt) {
      const s = intro.state(t);
      // a full 0..1 swing needs at least 0.12 s: the slope per 10 ms stays below 1/12
      for (const k of ["env", "key", "back", "bandAmt", "level"] as const) {
        expect(Math.abs(s[k] - prev[k])).toBeLessThan((dt / 0.12) * 2.0 + 1e-9);
      }
      prev = s;
    }
  });
});

/** Centres of the three pieces in the centred mark (upright, bar, foot), mark units. */
const HOME = [[-40, 0], [0, 2], [28.5, 0]];

describe("21 Assemble", () => {
  const g = grid(assemble);
  it("starts far away and apart: deep, small, each piece in its own place", () => {
    const p = assemble.state(0).pieces;
    p.forEach((q, i) => {
      expect(q.z).toBeLessThan(-900);
      expect(Math.abs(q.rx) + Math.abs(q.ry) + Math.abs(q.rz)).toBeGreaterThan(0.5);
      expect(Math.hypot(q.x - ASSEMBLE_FROM[i][0], q.y - ASSEMBLE_FROM[i][1])).toBeLessThan(1e-6);
    });
    // different depths (parallax) and different sides
    const zs = p.map((q) => q.z);
    expect(Math.max(...zs) - Math.min(...zs)).toBeGreaterThan(400);
    expect(new Set(p.map((q) => Math.sign(q.x))).size).toBeGreaterThan(1);
  });

  it("the pieces arrive one after the other, a beat apart", () => {
    for (let i = 1; i < 3; i++) expect(ASSEMBLE_SEAT[i] - ASSEMBLE_SEAT[i - 1]).toBeGreaterThan(0.3);
    // while the first one is home, the others are still far off
    const t = ASSEMBLE_SEAT[0] + 0.05;
    const p = assemble.state(t).pieces;
    expect(Math.hypot(p[0].x, p[0].y, p[0].z)).toBeLessThan(6);
    expect(p[1].z).toBeLessThan(-20);
    expect(p[2].z).toBeLessThan(-80);
  });

  it("the three pieces move towards the camera without ever going back, until each seat", () => {
    for (let i = 0; i < 3; i++) {
      let prev = -Infinity;
      for (const t of g) {
        if (t > ASSEMBLE_SEAT[i]) break;
        const z = assemble.state(t).pieces[i].z;
        expect(z).toBeGreaterThanOrEqual(prev - 1e-9);
        prev = z;
      }
    }
  });

  it("no piece passes through another on the way in", () => {
    for (const t of g) {
      const p = assemble.state(t).pieces;
      for (let i = 0; i < 3; i++) {
        // near its depth the piece is straight above its home, so it cannot cross a neighbour (they are 13+ units apart)
        if (Math.abs(p[i].z) < 40) expect(Math.hypot(p[i].x, p[i].y)).toBeLessThan(3);
        for (let j = i + 1; j < 3; j++) {
          // while either piece is still on its way (45+ units from home) the two stay apart, home position included
          const away = (q: { x: number; y: number; z: number }) => Math.hypot(q.x, q.y, q.z);
          if (away(p[i]) > 45 || away(p[j]) > 45) {
            const d = Math.hypot(HOME[i][0] + p[i].x - HOME[j][0] - p[j].x, HOME[i][1] + p[i].y - HOME[j][1] - p[j].y, p[i].z - p[j].z);
            expect(d).toBeGreaterThan(50);
          }
        }
      }
    }
  });

  it("each lock has weight: a small push beyond home and back, then exactly home", () => {
    for (let i = 0; i < 3; i++) {
      const after = Array.from({ length: 80 }, (_, k) => assemble.state(ASSEMBLE_SEAT[i] + k * 0.01).pieces[i].z);
      expect(Math.max(...after)).toBeGreaterThan(1);
      expect(Math.max(...after)).toBeLessThan(15);
      expect(Math.abs(assemble.state(ASSEMBLE_SEAT[i] + 1).pieces[i].z)).toBeLessThan(1e-6);
    }
  });

  it("the glint at a lock is white, brief and gone within half a second", () => {
    for (let i = 0; i < 3; i++) {
      expect(assemble.state(ASSEMBLE_SEAT[i] - 0.05).edge[i]).toBeCloseTo(0, 9);
      expect(Math.max(...[0.03, 0.06, 0.1].map((d) => assemble.state(ASSEMBLE_SEAT[i] + d).edge[i]))).toBeGreaterThan(0.3);
      expect(assemble.state(ASSEMBLE_SEAT[i] + 0.45).edge[i]).toBeCloseTo(0, 9);
    }
  });

  it("the sweep is the peak: it crosses the joined mark after the last lock, and the light is at rest by the end", () => {
    const last = ASSEMBLE_SEAT[2];
    expect(assemble.state(last - 0.2).bandAmt).toBeCloseTo(0, 9);
    expect(assemble.state(last + 0.6).bandAmt).toBeGreaterThan(1);
    expect(assemble.state(last + 0.6).bandPos).toBeGreaterThan(-108);
    const lv = g.map((t) => assemble.state(t).level);
    expect(g[lv.indexOf(Math.max(...lv))]).toBeGreaterThan(last);
    expect(assemble.state(assemble.duration).level).toBeCloseTo(REST_LEVEL, 9);
    // the stage starts nearly dark
    expect(assemble.state(0).env).toBeLessThan(0.15);
    expect(assemble.state(0).key).toBeLessThan(0.15);
  });
});
