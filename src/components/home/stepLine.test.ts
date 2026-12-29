import { describe, expect, it } from "vitest";
import { stepLine, stopPositions } from "./stepLine";

const box = (x: number, y: number) => ({ x, y, width: 32, height: 32 });

describe("stopPositions", () => {
  it("places the dots along a row and along a column, first at 0 and last at 1", () => {
    expect(stopPositions([box(60, 10), box(160, 10), box(360, 10)])).toEqual([0, 1 / 3, 1]);
    // steps of unequal height on a phone
    expect(stopPositions([box(20, 0), box(20, 100), box(20, 400)])).toEqual([0, 0.25, 1]);
  });

  it("falls back to equal steps when nothing is laid out", () => {
    expect(stopPositions([box(0, 0), box(0, 0), box(0, 0)])).toEqual([0, 0.5, 1]);
  });
});

describe("stepLine", () => {
  const at = [0, 0.25, 0.6, 1];

  it("a dot turns on when the line reaches it, never before", () => {
    expect(stepLine(0, at).on).toEqual([false, false, false, false]);
    expect(stepLine(0.24, at).on).toEqual([true, false, false, false]);
    expect(stepLine(0.25, at).on).toEqual([true, true, false, false]);
    expect(stepLine(0.59, at).on).toEqual([true, true, false, false]);
    expect(stepLine(0.98, at).on).toEqual([true, true, true, false]);
    expect(stepLine(1, at).on).toEqual([true, true, true, true]);
  });

  it("each piece of line fills only between its own two dots", () => {
    expect(stepLine(0, at).fill).toEqual([0, 0, 0]);
    expect(stepLine(0.125, at).fill).toEqual([0.5, 0, 0]);
    expect(stepLine(0.6, at).fill).toEqual([1, 1, 0]);
    expect(stepLine(1, at).fill).toEqual([1, 1, 1]);
  });

  it("a dot is on exactly when the piece before it is full", () => {
    for (let p = 0.001; p <= 1; p += 0.001) {
      const s = stepLine(p, at);
      s.fill.forEach((f, i) => expect(s.on[i + 1], `progress ${p}, dot ${i + 2}`).toBe(f === 1));
    }
  });
});
