import { describe, expect, it } from "vitest";
import { mayLoadMark } from "./markGate";
import { markBox, narrowBand, siteLayoutOptions } from "./siteLayout";

const ok = { motion: true, saveData: false, near: true, failed: false };

describe("mayLoadMark", () => {
  it("loads only when motion is allowed, data saving is off, the section is near and nothing failed", () => {
    expect(mayLoadMark(ok)).toBe(true);
    expect(mayLoadMark({ ...ok, motion: false })).toBe(false);
    expect(mayLoadMark({ ...ok, saveData: true })).toBe(false);
    expect(mayLoadMark({ ...ok, near: false })).toBe(false);
    expect(mayLoadMark({ ...ok, failed: true })).toBe(false);
  });
});

describe("markBox", () => {
  it("sits right of the heading on wide screens and inside the section", () => {
    const b = markBox(1440, 965);
    expect(b.cx - (b.h * 0.9) / 2).toBeGreaterThan(0.66 * 1440);
    expect(b.cx + (b.h * 0.9) / 2).toBeLessThan(1440 - 40);
    expect(b.cy - b.h / 2).toBeGreaterThan(220);
  });
  it("sits in the band above the copy on narrow screens", () => {
    const b = markBox(390, 1370);
    expect(b.cy + b.h / 2).toBeLessThanOrEqual(narrowBand(390));
    expect(b.cx + b.h / 2).toBeLessThan(390);
  });
  it("gives finite layout fractions", () => {
    for (const [w, h] of [[1440, 965], [390, 1370], [900, 800]]) for (const v of Object.values(siteLayoutOptions(w, h))) expect(Number.isFinite(v)).toBe(true);
  });
});
