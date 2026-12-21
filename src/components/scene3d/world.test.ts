import { describe, expect, it } from "vitest";
import { prims, primPart } from "./prims";
import { basis, BEAT_LEN, BEATS, buildWorld, ROOM_BACK_Z, ROOM_WALL_X, CAR_OFFSETS, HOLD, LOOP, PATH, PATIENT, PHONE, pathAt, pose, project, story, EXERCISE_PERIOD, PEAKS, STOP_HOME, type V3 } from "./world";

const close = (a: number, b: number, eps = 1e-6) => Math.abs(a - b) <= eps;
const OPT = { phoneImage: false, panelImage: false };

describe("story timeline", () => {
  it("is six beats of four seconds", () => {
    expect(LOOP).toBe(24);
    expect(BEATS * BEAT_LEN).toBe(LOOP);
    HOLD.forEach((h, i) => {
      expect(h).toBeGreaterThan(i * BEAT_LEN);
      expect(h).toBeLessThan((i + 1) * BEAT_LEN);
      expect(story(h).beat).toBe(i);
    });
  });

  it("joins without a jump: the loop at 24 s equals the loop at 0 s", () => {
    for (const compact of [false, true]) {
      const a = story(0, compact);
      const b = story(LOOP - 1e-6, compact);
      for (const k of Object.keys(a.cam) as Array<keyof typeof a.cam>) expect(close(a.cam[k], b.cam[k], 1e-3), `cam.${k}`).toBe(true);
      expect(close(a.trainS, b.trainS, 1e-3)).toBe(true);
      for (const k of ["slip", "markers", "counter", "drawer", "flag", "row", "tick", "nod"] as const) expect(close(a[k], b[k], 1e-3), k).toBe(true);
      a.bars.forEach((v, i) => expect(close(v, b.bars[i], 1e-3)).toBe(true));
      a.pips.forEach((v, i) => expect(close(v, b.pips[i], 1e-3)).toBe(true));
      a.places.forEach((v, i) => expect(close(v, b.places[i], 1e-3), `place ${i}`).toBe(true));
      expect(a.program).toBeNull();
      expect(b.program === null || b.program.s < 1e-3).toBe(true);
      expect(a.report).toBeNull();
      // the exercise repeats a whole number of times per loop
      const p0 = pose(0);
      const p1 = pose(LOOP);
      p0.joints.forEach((j, i) => expect(close(j[0], p1.joints[i][0]) && close(j[1], p1.joints[i][1])).toBe(true));
    }
    expect(close((LOOP / EXERCISE_PERIOD) % 1, 0)).toBe(true);
  });

  it("moves smoothly: no frame-to-frame jump in the camera or the train", () => {
    let prev = story(0);
    for (let t = 1 / 60; t <= LOOP + 1e-9; t += 1 / 60) {
      const b = story(t);
      expect(Math.abs(b.cam.tx - prev.cam.tx)).toBeLessThan(0.2);
      expect(Math.abs(b.cam.tz - prev.cam.tz)).toBeLessThan(0.2);
      expect(Math.abs(b.cam.halfH - prev.cam.halfH)).toBeLessThan(0.1);
      expect(Math.abs(b.cam.yaw - prev.cam.yaw)).toBeLessThan(1.5);
      if (t < LOOP - 0.02) expect(Math.abs(b.trainS - prev.trainS)).toBeLessThan(0.15);
      prev = b;
    }
  });

  it("the train waits at home, rides to the hospital, on to the staff screen, and back home", () => {
    const home = story(1).trainS;
    expect(story(9).trainS).toBe(home);
    expect(story(13).trainS).toBeGreaterThan(home + 5);
    expect(story(17).trainS).toBeGreaterThan(story(13).trainS + 5);
    expect(story(23.5).trainS).toBe(home);
    expect(close(story(13).trainS, PATH.arcB, 1e-6)).toBe(true);
    // never in the open while it is on its way: it keeps to the track
    for (let t = 0; t < LOOP; t += 0.25) {
      const s = story(t).trainS;
      expect(s).toBeGreaterThan(0);
      expect(s).toBeLessThan(PATH.length);
    }
  });

  it("beat by beat, the right thing is on show at the moment the beat is held", () => {
    const b1 = story(HOLD[0]);
    expect(b1.markers).toBe(0);
    expect(b1.counter).toBe(0);
    const b2 = story(HOLD[1]);
    expect(b2.markers).toBeGreaterThan(0.9);
    expect(b2.pips.every((p) => p > 0.99)).toBe(true);
    // a form slip happened in this beat and the arcs popped
    expect(Math.max(...Array.from({ length: 80 }, (_, i) => story(4 + i * 0.05).slip))).toBeGreaterThan(0.95);
    expect(Math.max(...Array.from({ length: 80 }, (_, i) => Math.min(...story(4 + i * 0.05).arcs)))).toBeGreaterThan(0.9);
    const b3 = story(HOLD[2]);
    expect(b3.tokens.every((tk) => tk.s > 0.99)).toBe(true);
    const b4 = story(HOLD[3]);
    expect(b4.bars.every((v) => v > 0.99)).toBe(true);
    expect(b4.flag).toBeGreaterThan(0.99);
    const b5 = story(HOLD[4]);
    expect(b5.row).toBeGreaterThan(0.99);
    expect(b5.staffFlag).toBeGreaterThan(0.99);
    expect(b5.tick).toBeGreaterThan(0.99);
    const b6 = story(HOLD[5]);
    expect(b6.program?.onScreen).toBe(1);
    expect(b6.program?.s).toBeGreaterThan(0.75);
  });

  it("beat 6: the caption and the picture agree. The card is still on its way while the caption is up, lands with time to read, and stays", () => {
    // beat 6 begins at 20 s: the train is on its way back with the card in the open car
    expect(story(20.2).program?.onScreen).toBe(0);
    expect(story(20.2).trainS).toBeGreaterThan(STOP_HOME + 1);
    // the journey back is most of the beat: the card lands in its first two thirds, not at the very end
    const landed = [];
    for (let t = 20; t < LOOP; t += 0.05) if (story(t).program?.onScreen === 1) landed.push(t);
    expect(landed[0]).toBeLessThan(20 + (2 * BEAT_LEN) / 3);
    // and it stays on the screen for at least a second before the loop ends and for the whole held frame
    expect(LOOP - 0.4 - landed[0]).toBeGreaterThan(1);
    expect(story(HOLD[5]).program?.onScreen).toBe(1);
    // the train has stopped at the phone by then
    expect(story(landed[0]).trainS).toBeCloseTo(STOP_HOME, 3);
  });

  it("the waiting train keeps clear of the patient in beat 1, and the phone is phone-sized next to the person", () => {
    // in the opening shot, the waiting train's left end sits to the right of the person's widest reach (arms out)
    const cam = story(1).cam;
    const at = (x: number, y: number, z: number) => project([x, y, z], cam, 1.6);
    const personRight = Math.max(...[-0.9, 0.9].flatMap((dx) => [0.2, 2.7].map((y) => at(PATIENT.cx + dx, y, PATIENT.cz).x)));
    const q = pathAt(story(1).trainS + CAR_OFFSETS[0]);
    const carLeft = Math.min(...[-0.55, 0.55].flatMap((dx) => [0.2, 1.1].flatMap((y) => [-0.5, 0.5].map((dz) => at(q.x + dx, y, q.z + dz).x))));
    expect(carLeft).toBeGreaterThan(personRight);
    // a phone on a stand, not a billboard: no taller than the person's head height (about 2.5 units), portrait like a phone
    expect(PHONE.h).toBeLessThan(2.0);
    expect(PHONE.sw / PHONE.sh).toBeGreaterThan(0.5);
    expect(PHONE.sw / PHONE.sh).toBeLessThan(0.62);
  });

  it("repetitions are counted at the moments the arms are at the top", () => {
    PEAKS.forEach((t) => {
      const k = (1 - Math.cos((t / EXERCISE_PERIOD) * Math.PI * 2)) / 2;
      expect(k).toBeGreaterThan(0.999);
    });
  });

  it("arms stay clear of both walls of the room: through a whole repetition, the person's hands and arms keep a margin to the left wall and to the back wall", () => {
    const MARGIN = 0.3;
    const B = basis(20);
    let minGapX = Infinity;
    let minGapZ = Infinity;
    // the person is the only moving thing standing in front of the phone: every primitive near the mat, from the feet up to the raised hands
    for (let t = 0; t < EXERCISE_PERIOD * 2; t += EXERCISE_PERIOD / 48) {
      const list = prims(story(t), OPT).filter((p) => Math.abs(p.p[2] - PATIENT.cz) < 0.7 && Math.abs(p.p[0] - PATIENT.cx) < 1.5 && p.p[1] < 3.2);
      expect(list.length).toBeGreaterThan(10);
      list.forEach((pr, i) => {
        const part = primPart(pr, i, B);
        for (const q of part.polys) {
          for (const v of q.v) {
            minGapX = Math.min(minGapX, v[0] - ROOM_WALL_X);
            minGapZ = Math.min(minGapZ, v[2] - ROOM_BACK_Z);
          }
        }
      });
    }
    expect(minGapX).toBeGreaterThan(MARGIN);
    expect(minGapZ).toBeGreaterThan(MARGIN);
    // and the widest reach really is the swing, not the standing pose: at mid-swing the hands are out the furthest
    const reach = (t: number) => Math.max(...pose(t).joints.map((j) => Math.abs(j[0])));
    expect(reach(EXERCISE_PERIOD / 4)).toBeGreaterThan(reach(0));
  });

  it("tokens leave the phone only towards the train, and are filed in the folder; nothing returns to the phone but the card", () => {
    const phoneX = story(8.4).tokens[0].p[0];
    // while flying, a token is between the phone and the open car
    const mid = story(9.0).tokens[0].p;
    expect(mid[0]).toBeGreaterThan(phoneX - 0.5);
    expect(mid[0]).toBeLessThan(0);
    expect(story(14).tokens.every((tk) => tk.s === 0)).toBe(true);
    expect(story(2).tokens.every((tk) => tk.s === 0)).toBe(true);
  });

  it("keeps every moving thing inside a sane box and shows no more primitives than the pool holds", () => {
    let most = 0;
    for (let t = 0; t < LOOP; t += 0.2) {
      const list = prims(story(t), OPT);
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

  it("the place tags are fixed in the corner, so they cannot leave the frame: at most one is strongly visible at a time", () => {
    for (let t = 0; t < LOOP; t += 0.1) {
      const p = story(t).places;
      expect(p.filter((v) => v > 0.5).length).toBeLessThanOrEqual(1);
    }
  });
});

describe("track path", () => {
  it("is continuous", () => {
    for (let s = 0; s < PATH.length - 0.05; s += 0.05) {
      const a = pathAt(s);
      const b = pathAt(s + 0.05);
      expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeLessThan(0.0501);
    }
  });
});

describe("world", () => {
  it("is small enough for a single mesh budget", () => {
    const w = buildWorld();
    const polys = w.parts.reduce((n, p) => n + p.polys.reduce((m, q) => m + Math.max(1, q.v.length - 2), 0), 0);
    expect(polys * 2).toBeLessThan(20000);
  });

  it("camera maths round-trips a point at the target to the middle of the frame", () => {
    const c = story(1).cam;
    const q = project([c.tx, c.ty, c.tz] as V3, c, 1.6);
    expect(close(q.x, 0.5, 1e-9) && close(q.y, 0.5, 1e-9)).toBe(true);
  });
});
