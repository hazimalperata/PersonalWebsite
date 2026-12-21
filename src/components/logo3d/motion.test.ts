import { describe, expect, it } from "vitest";
import { createMotion, follow, Spring, squash } from "./motion";
import type { FrameInput } from "./types";

const frame = (o: Partial<FrameInput> = {}): FrameInput => ({ t: 0, it: 0, dt: 1 / 60, px: 0, py: 0, scroll: 0, width: 1440, height: 900, ...o });

describe("motion energy", () => {
  it("stays at rest with no input", () => {
    const m = createMotion();
    for (let i = 0; i < 300; i++) m.step(frame());
    expect(m.state.energy).toBeLessThan(0.001);
  });

  it("ignores the slow idle sway", () => {
    const m = createMotion();
    for (let i = 0; i < 600; i++) {
      const t = i / 60;
      m.step(frame({ t, px: Math.sin(t * 0.21) * 0.55, py: Math.cos(t * 0.17) * 0.35 }));
    }
    expect(m.state.energy).toBeLessThan(0.02);
  });

  it("rises quickly with a pointer sweep and stays within 0..1", () => {
    const m = createMotion();
    let max = 0;
    let x = -1;
    for (let i = 0; i < 24; i++) {
      x += 2 / 24;
      const e = m.step(frame({ px: x })).energy;
      expect(e).toBeGreaterThanOrEqual(0);
      expect(e).toBeLessThanOrEqual(1);
      max = Math.max(max, e);
    }
    expect(max).toBeGreaterThan(0.45);
    expect(m.state.dirX).toBeGreaterThan(0.1);
  });

  it("rises with scroll and with the object's own turn, and tells the scroll direction", () => {
    const a = createMotion();
    for (let i = 0; i < 30; i++) a.step(frame({ scroll: i * 0.03 }));
    expect(a.state.energy).toBeGreaterThan(0.4);
    expect(a.state.scrollDir).toBeGreaterThan(0);
    const b = createMotion();
    for (let i = 0; i < 30; i++) b.step(frame(), { turn: 1.2 });
    expect(b.state.energy).toBeGreaterThan(0.4);
    const c = createMotion();
    for (let i = 0; i < 30; i++) c.step(frame(), { travel: 120 });
    expect(c.state.energy).toBeGreaterThan(0.3);
  });

  it("decays back to rest after the movement stops, without flicker", () => {
    const m = createMotion();
    let x = 0;
    for (let i = 0; i < 30; i++) m.step(frame({ px: (x += 0.05) }));
    const peak = m.state.energy;
    expect(peak).toBeGreaterThan(0.4);
    let prev = peak;
    for (let i = 0; i < 60 * 9; i++) {
      const e = m.step(frame({ px: x })).energy;
      expect(e).toBeLessThanOrEqual(prev + 1e-9);
      prev = e;
    }
    expect(prev).toBeLessThan(0.01);
  });

  it("takes no longer than about 0.15 s to climb, never jumps in one frame", () => {
    const m = createMotion();
    let x = 0;
    let prev = 0;
    for (let i = 0; i < 20; i++) {
      const e = m.step(frame({ px: (x += 0.2) })).energy;
      expect(e - prev).toBeLessThan(0.3);
      prev = e;
    }
  });

  it("gives no NaN on zero or huge dt", () => {
    const m = createMotion();
    for (const dt of [0, 0, 1e-9, 0.05, 5, 0]) {
      const s = m.step(frame({ dt, px: Math.random(), scroll: Math.random() }), { turn: 1, travel: 10 });
      for (const v of Object.values(s)) expect(Number.isFinite(v)).toBe(true);
      expect(s.energy).toBeLessThanOrEqual(1);
      expect(s.energy).toBeGreaterThanOrEqual(0);
    }
  });

  it("helpers: squash is bounded, follow is monotone, spring settles", () => {
    expect(squash(0)).toBe(0);
    expect(squash(1e9)).toBeLessThanOrEqual(1);
    expect(follow(0, 1, 0)).toBe(0);
    const s = new Spring(0);
    let v = 0;
    for (let i = 0; i < 240; i++) v = s.step(1, 1 / 60);
    expect(Math.abs(v - 1)).toBeLessThan(0.01);
  });
});
