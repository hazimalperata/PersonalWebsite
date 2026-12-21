import { describe, expect, it } from "vitest";
import { hospitalPrims } from "./hospital-prims";
import { buildHospitalWorld, HOLD_H, hospitalStory, hospitalTrainArc, STOP_B, STOP_M } from "./hospital";
import { STORIES } from "./stories";
import { BEAT_LEN, BEATS, LOOP, PATH, STOP_HOME } from "./world";

const close = (a: number, b: number, eps = 1e-6) => Math.abs(a - b) <= eps;
const OPT = { phoneImage: false, panelImage: false };
/** First loop time (stepping 0.02 s) at which a condition holds. */
const firstAt = (f: (t: number) => boolean) => {
  for (let t = 0; t < LOOP; t += 0.02) if (f(t)) return t;
  return Infinity;
};

describe("leave-request story: timeline", () => {
  it("is six beats of four seconds, and each held frame sits inside its own beat", () => {
    expect(BEATS * BEAT_LEN).toBe(LOOP);
    HOLD_H.forEach((h, i) => {
      expect(h).toBeGreaterThan(i * BEAT_LEN);
      expect(h).toBeLessThan((i + 1) * BEAT_LEN);
      expect(hospitalStory(h).beat).toBe(i);
    });
    expect(STORIES["hospital-system"].hold).toBe(HOLD_H);
  });

  it("joins without a jump: the loop at 24 s equals the loop at 0 s, with nothing left over from the last beat", () => {
    for (const compact of [false, true]) {
      const a = hospitalStory(0, compact);
      const b = hospitalStory(LOOP - 1e-6, compact);
      for (const k of Object.keys(a.cam) as Array<keyof typeof a.cam>) expect(close(a.cam[k], b.cam[k], 1e-3), `cam.${k}`).toBe(true);
      expect(close(a.trainS, b.trainS, 1e-3)).toBe(true);
      for (const k of ["tap", "press", "sent", "waiting", "approved", "check"] as const) expect(close(a[k], b[k], 1e-2), k).toBe(true);
      a.rows.forEach((v, i) => expect(close(v, b.rows[i], 1e-2), `row ${i}`).toBe(true));
      a.item.forEach((v, i) => expect(close(v, b.item[i], 1e-3)).toBe(true));
      a.places.forEach((v, i) => expect(close(v, b.places[i], 1e-3), `place ${i}`).toBe(true));
      expect(a.card).toBeNull();
      expect(b.card).toBeNull();
      expect(b.stamp).toBeNull();
    }
  });

  it("moves smoothly: no frame-to-frame jump in the camera or the train", () => {
    let prev = hospitalStory(0);
    for (let t = 1 / 60; t <= LOOP + 1e-9; t += 1 / 60) {
      const b = hospitalStory(t);
      expect(Math.abs(b.cam.tx - prev.cam.tx)).toBeLessThan(0.25);
      expect(Math.abs(b.cam.tz - prev.cam.tz)).toBeLessThan(0.25);
      expect(Math.abs(b.cam.halfH - prev.cam.halfH)).toBeLessThan(0.1);
      expect(Math.abs(b.cam.yaw - prev.cam.yaw)).toBeLessThan(1.5);
      if (t < LOOP - 0.02) expect(Math.abs(b.trainS - prev.trainS)).toBeLessThan(0.2);
      prev = b;
    }
  });

  it("the train goes phone, system, managers, system, managers, system, phone, and always keeps to the track", () => {
    expect(hospitalTrainArc(1)).toBe(STOP_HOME);
    expect(hospitalTrainArc(6.5)).toBe(STOP_B);
    expect(hospitalTrainArc(11)).toBe(STOP_M);
    expect(hospitalTrainArc(15)).toBe(STOP_B);
    expect(hospitalTrainArc(17.5)).toBe(STOP_M);
    expect(hospitalTrainArc(20.5)).toBe(STOP_B);
    expect(hospitalTrainArc(23)).toBe(STOP_HOME);
    for (let t = 0; t < LOOP; t += 0.25) {
      const s = hospitalTrainArc(t);
      expect(s).toBeGreaterThan(0);
      expect(s).toBeLessThan(PATH.length);
    }
  });
});

describe("leave-request story: what each beat shows", () => {
  it("beat 1: the request leaves the phone and is aboard the train at home when the beat is held", () => {
    const s = hospitalStory(HOLD_H[0]);
    expect(s.card?.s).toBeGreaterThan(0.99);
    expect(s.card?.slot).toEqual([0, 0]);
    expect(s.sent).toBeGreaterThan(0.99);
    expect(s.approved).toBe(0);
    expect(s.trainS).toBe(STOP_HOME);
  });

  it("beat 2: the system's check stands the card up and gives it two empty slots, in order, first then second", () => {
    const s = hospitalStory(HOLD_H[1]);
    expect(s.card?.pitch).toBeGreaterThan(1.5);
    expect(s.card?.slot[0]).toBeGreaterThan(0.99);
    expect(s.card?.slot[1]).toBeGreaterThan(0.99);
    expect(s.card?.fill).toEqual([0, 0]);
    expect(s.trainS).toBe(STOP_B);
    // the first slot appears before the second, and nothing is filled while the card is being checked
    const t1 = firstAt((t) => (hospitalStory(t).card?.slot[0] ?? 0) > 0.5);
    const t2 = firstAt((t) => (hospitalStory(t).card?.slot[1] ?? 0) > 0.5);
    expect(t1).toBeLessThan(t2);
    for (let t = 5; t < 8; t += 0.1) expect(hospitalStory(t).card?.fill).toEqual([0, 0]);
  });

  it("beat 3: only the first manager's screen has the waiting item; the second stays quiet", () => {
    const s = hospitalStory(HOLD_H[2]);
    expect(s.item[0]).toBeGreaterThan(0.99);
    expect(s.glow[0]).toBeGreaterThan(0.99);
    expect(s.item[1]).toBe(0);
    expect(s.glow[1]).toBe(0);
    // in the whole of beat 3 the second screen has nothing on it
    for (let t = 8; t < 12; t += 0.05) expect(hospitalStory(t).item[1]).toBe(0);
  });

  it("beat 4: the first slot is ticked, one line is in the ledger, the card is on its way to the second manager", () => {
    const s = hospitalStory(HOLD_H[3]);
    expect(s.itemFill[0][0]).toBeGreaterThan(0.99);
    expect(s.rows[0]).toBeGreaterThan(0.99);
    expect(s.rows[1]).toBe(0);
    expect(s.card?.fill).toEqual([1, 0]);
  });

  it("beat 5: the second slot is ticked and the chain is closed", () => {
    const s = hospitalStory(HOLD_H[4]);
    expect(s.itemFill[1][1]).toBeGreaterThan(0.99);
    expect(s.itemFill[1][0]).toBe(1);
    expect(s.card?.fill[0]).toBe(1);
    expect(s.card?.fill[1]).toBeGreaterThan(0.5);
  });

  it("beat 6: the phone's own screen shows the request as approved, and both lines are in the ledger", () => {
    const s = hospitalStory(HOLD_H[5]);
    expect(s.approved).toBeGreaterThan(0.99);
    expect(s.waiting).toBe(0);
    expect(s.rows[0]).toBeGreaterThan(0.99);
    expect(s.rows[1]).toBeGreaterThan(0.99);
    expect(s.trainS).toBe(STOP_HOME);
  });

  it("the order is the point: no screen is lit twice at once, the second item comes after the first approval and its ledger line, the phone is told last", () => {
    for (let t = 0; t < LOOP; t += 0.02) {
      const s = hospitalStory(t);
      expect(s.item[0] > 0.5 && s.item[1] > 0.5, `both screens lit at ${t.toFixed(2)}`).toBe(false);
    }
    const approve1 = firstAt((t) => hospitalStory(t).itemFill[0][0] > 0.99);
    const row1 = firstAt((t) => hospitalStory(t).rows[0] > 0.99);
    const item2 = firstAt((t) => hospitalStory(t).item[1] > 0.5);
    const approve2 = firstAt((t) => hospitalStory(t).itemFill[1][1] > 0.99);
    const row2 = firstAt((t) => hospitalStory(t).rows[1] > 0.99);
    const phone = firstAt((t) => hospitalStory(t).approved > 0.99);
    expect(approve1).toBeLessThan(row1);
    expect(row1).toBeLessThan(item2);
    expect(item2).toBeLessThan(approve2);
    expect(approve2).toBeLessThan(row2);
    expect(row2).toBeLessThan(phone);
    // the first screen is lit before anything is ticked, and the phone shows nothing approved before the last tick
    expect(firstAt((t) => hospitalStory(t).item[0] > 0.5)).toBeLessThan(approve1);
    for (let t = 0; t < approve2; t += 0.05) expect(hospitalStory(t).approved).toBe(0);
  });

  it("the card is never drawn filled before it has been checked", () => {
    const checked = firstAt((t) => (hospitalStory(t).card?.slot[1] ?? 0) > 0.99);
    for (let t = 0; t < checked; t += 0.02) {
      const c = hospitalStory(t).card;
      if (c) expect(c.fill).toEqual([0, 0]);
    }
  });

  it("the place tags are fixed in the corner: at most one is strongly visible at a time", () => {
    for (let t = 0; t < LOOP; t += 0.05) expect(hospitalStory(t).places.filter((v) => v > 0.5).length).toBeLessThanOrEqual(1);
  });
});

describe("leave-request story: world and primitives", () => {
  it("builds a world within the polygon budget", () => {
    const w = buildHospitalWorld();
    const polys = w.parts.reduce((n, p) => n + p.polys.reduce((m, q) => m + Math.max(1, q.v.length - 2), 0), 0);
    expect(polys * 2).toBeLessThan(20000);
    expect(w.parts.some((p) => p.id === "phone")).toBe(true);
    expect(w.parts.some((p) => p.id === "panel")).toBe(true);
  });

  it("keeps every moving thing inside a sane box and shows no more primitives than the pool holds", () => {
    let most = 0;
    for (let t = 0; t < LOOP; t += 0.1) {
      const list = hospitalPrims(hospitalStory(t), OPT);
      most = Math.max(most, list.length);
      for (const p of list) {
        expect(Math.abs(p.p[0])).toBeLessThan(9);
        expect(Math.abs(p.p[2])).toBeLessThan(9);
        expect(p.p[1]).toBeGreaterThan(-0.1);
        expect(p.p[1]).toBeLessThan(6);
        expect(p.p.every(Number.isFinite) && p.s.every(Number.isFinite)).toBe(true);
      }
    }
    expect(most).toBeLessThan(300);
  });

  it("the static picture is the story at its end: the phone approved, both lines in the ledger", () => {
    const p = STORIES["hospital-system"].poster() as ReturnType<typeof hospitalStory>;
    expect(p.approved).toBeGreaterThan(0.99);
    expect(p.rows).toEqual([1, 1]);
    expect(p.card).toBeNull();
  });
});

describe("leave-request story: real screens", () => {
  const def = STORIES["hospital-system"];
  it("has screens for the phone and both managers, and shows the waiting list on the phone only after sending", () => {
    expect(Object.keys(def.screens ?? {}).sort()).toEqual(["panel", "panel2", "phone"]);
    expect(def.shown?.(hospitalStory(0.2))?.phone).toBe(0);
    expect(def.shown?.(hospitalStory(HOLD_H[2]))?.phone).toBe(1);
  });

  it("the first manager's list appears with the card and the second manager's only after the first approval", () => {
    const at = (t: number) => def.shown?.(hospitalStory(t)) ?? {};
    expect(at(HOLD_H[2]).panel).toBe(1);
    expect(at(HOLD_H[2]).panel2).toBe(0);
    expect(at(HOLD_H[4]).panel2).toBe(1);
  });

  it("draws the highlight over the real list, and the old drawn item only without it", () => {
    const withReal = hospitalPrims(hospitalStory(HOLD_H[2]), { phoneImage: true, panelImage: true, panel2Image: true });
    const drawn = hospitalPrims(hospitalStory(HOLD_H[2]), OPT);
    expect(withReal.length).not.toBe(drawn.length);
    for (const p of withReal) expect(p.p.every(Number.isFinite)).toBe(true);
  });
});
