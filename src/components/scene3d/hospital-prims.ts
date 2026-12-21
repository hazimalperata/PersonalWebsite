import { Out, person, type Prim, type PrimOptions } from "./primkit";
import { BLUE, clamp01, Frame, GREEN, HAIR, INK, MUTE, mix, ORANGE, phoneFrame, poseK, SCREEN_Z, WHITE, type V3 } from "./world";
import { HOLDER, ITEM_Y, LEDGER_ROWS, ledgerFrame, LEDGER_Z, MGR, MGR_PEOPLE, MGR_Z, mgrFrames, STAFF, type HCard, type HStory } from "./hospital";

/**
 * Everything in the leave-request story that moves, as the same plain primitives the first story uses. The three.js scene
 * draws them and the flat SVG turns the same list into polygons, so the two cannot disagree.
 */

const STAFF_LOOK = { shirt: ORANGE, sleeve: ORANGE, skin: WHITE, legs: INK, hair: INK };
const MGR_LOOK = [
  { shirt: WHITE, sleeve: WHITE, skin: WHITE, legs: INK, hair: INK },
  { shirt: mix(WHITE, BLUE, 0.32), sleeve: mix(WHITE, BLUE, 0.32), skin: WHITE, legs: INK, hair: INK },
];

type M3 = number[][];
const mul = (a: M3, b: M3): M3 => a.map((_, i) => [0, 1, 2].map((j) => a[i][0] * b[0][j] + a[i][1] * b[1][j] + a[i][2] * b[2][j]));
const rY = (a: number): M3 => [[Math.cos(a), 0, Math.sin(a)], [0, 1, 0], [-Math.sin(a), 0, Math.cos(a)]];
const rX = (a: number): M3 => [[1, 0, 0], [0, Math.cos(a), -Math.sin(a)], [0, Math.sin(a), Math.cos(a)]];
/** Euler angles in the (yaw, pitch, roll) order the primitives use (YXZ) for a rotation matrix. */
function eulerYXZ(m: M3): { yaw: number; pitch: number; roll: number } {
  const pitch = Math.asin(-Math.max(-1, Math.min(1, m[1][2])));
  if (Math.abs(m[1][2]) < 0.9999999) return { yaw: Math.atan2(m[0][2], m[2][2]), pitch, roll: Math.atan2(m[1][0], m[1][1]) };
  return { yaw: Math.atan2(-m[2][0], m[0][0]), pitch, roll: 0 };
}

/**
 * The request card: a white sheet with a small calendar mark (the days asked for) and, once the system has checked it,
 * two approval slots in order, joined by a short bar. `pitch` stands it up facing +z (as it is in the system's check).
 */
function card(out: Out, c: HCard) {
  const cy = Math.cos(c.yaw);
  const sy = Math.sin(c.yaw);
  const cp = Math.cos(c.pitch);
  const sp = Math.sin(c.pitch);
  const at = (x: number, y: number, z: number): V3 => {
    const y1 = y * cp - z * sp;
    const z1 = y * sp + z * cp;
    return [c.p[0] + (x * cy + z1 * sy) * c.s, c.p[1] + y1 * c.s, c.p[2] + (-x * sy + z1 * cy) * c.s];
  };
  const base = mul(rY(c.yaw), rX(c.pitch));
  const part = (k: Prim["k"], x: number, y: number, z: number, sx: number, sy2: number, sz: number, color: string, o: boolean, phi = 0, flat = false) => {
    const e = eulerYXZ(mul(base, rY(phi)));
    out.add(k, at(x, y, z), [sx * c.s, sy2 * c.s, sz * c.s], color, o, e.yaw, e.pitch, e.roll, flat);
  };
  part("box", 0, 0, 0, 0.9, 0.05, 0.62, WHITE, true);
  // the days asked for: a small calendar sheet and three marked days
  part("box", -0.29, 0.034, -0.02, 0.3, 0.022, 0.32, HAIR, false);
  part("box", -0.29, 0.042, -0.15, 0.3, 0.022, 0.08, ORANGE, false);
  [-0.37, -0.29, -0.21].forEach((x) => part("box", x, 0.05, 0.04, 0.065, 0.02, 0.065, INK, false));
  // the two approval slots, first then second
  const slotX = [0.04, 0.36];
  c.slot.forEach((pop, i) => {
    if (pop < 0.02) return;
    const filled = c.fill[i];
    const d = 0.19 * pop * (1 + 0.25 * Math.sin(Math.PI * clamp01(pop)) * (pop < 1 ? 1 : 0));
    // an empty box to tick, like a check box
    part("box", slotX[i], 0.045, 0.0, d, 0.03, d, filled > 0.5 ? GREEN : WHITE, true);
    if (filled > 0.02) {
      const k = filled * pop;
      // a tick lying in the card's plane: short stroke down-right, long stroke up-right
      const seg = (ax: number, az: number, bx: number, bz: number) => {
        const len = Math.hypot(bx - ax, bz - az);
        part("box", slotX[i] + ((ax + bx) / 2) * k, 0.066, ((az + bz) / 2) * k, len * k, 0.012, 0.028 * k, WHITE, false, -Math.atan2(bz - az, bx - ax), true);
      };
      seg(-0.04, 0.0, -0.012, 0.03);
      seg(-0.012, 0.03, 0.045, -0.035);
    }
  });
  if (c.link > 0.02) {
    // an arrow from the first box to the second: first, then the next
    const k = c.link;
    const x0 = slotX[0] + 0.13;
    const x1 = slotX[1] - 0.13;
    part("box", (x0 + x1) / 2, 0.046, 0, (x1 - x0) * k, 0.016, 0.03 * k, INK, false);
    for (const s of [-1, 1]) part("box", x1 - 0.022, 0.046, s * 0.028, 0.06 * k, 0.016, 0.026 * k, INK, false, s * 0.8);
  }
}

/** A tick in a frame's plane, centred at (x, y). */
function tick(out: Out, f: Frame, x: number, y: number, z: number, k: number, thick = 0.05) {
  out.fseg(f, x - 0.1 * k, y + 0.0, x - 0.03 * k, y - 0.08 * k, z, thick * k, 0.02, WHITE, false, true);
  out.fseg(f, x - 0.03 * k, y - 0.08 * k, x + 0.11 * k, y + 0.1 * k, z, thick * k, 0.02, WHITE, false, true);
}

export function hospitalPrims(S: HStory, opt: PrimOptions): Prim[] {
  const out = new Out();

  /* the staff member, left of the phone, facing us, tapping it with the arm that is towards it */
  {
    const f = new Frame(STAFF.cx, 0.05, STAFF.cz, Math.PI);
    person(out, f, poseK(S.tap, 0.05), STAFF_LOOK, 0, true);
  }

  /* the phone's own screen: the days, the send button, then a waiting mark, then an approved mark */
  if (!opt.phoneImage) {
    const f = phoneFrame;
    const z = SCREEN_Z + 0.02;
    [1.3, 1.12, 0.94].forEach((y, r) => {
      [-0.32, -0.16, 0, 0.16, 0.32].forEach((x, k) => {
        const on = r === 1 && k >= 1 && k <= 3;
        out.fbox(f, x, y, z, 0.125, 0.125, 0.012, on ? ORANGE : HAIR, false, 0, true);
      });
    });
    out.fbox(f, 0, 0.78, z, 0.62, 0.05, 0.012, MUTE, false, 0, true);
    const col = mix(mix(ORANGE, INK, S.press * 0.65), HAIR, S.sent);
    out.fbox(f, 0, 0.36, z, 0.62, 0.2, 0.016, col, true, 0, false);
    out.fbox(f, 0, 0.36, z + 0.012, 0.3, 0.04, 0.01, WHITE, false, 0, true);
    if (S.waiting > 0.02) {
      const k = S.waiting;
      out.fdisc(f, 0, 0.6, z + 0.01, 0.3 * k, 0.02, ORANGE, true, true);
      out.fdisc(f, 0, 0.6, z + 0.02, 0.22 * k, 0.02, WHITE, false, true);
      out.fbox(f, 0, 0.6 + 0.04 * k, z + 0.03, 0.025 * k, 0.09 * k, 0.012, INK, false, 0, true);
      out.fbox(f, 0.03 * k, 0.6, z + 0.03, 0.07 * k, 0.025 * k, 0.012, INK, false, 0, true);
    }
    if (S.approved > 0.02) {
      const k = S.approved * (1 + 0.18 * Math.sin(Math.PI * clamp01((S.approved - 0.55) * 2.2)));
      out.fdisc(f, 0, 0.6, z + 0.01, 0.5 * k, 0.03, GREEN, true, false);
      tick(out, f, 0, 0.6, z + 0.05, 1.7 * k, 0.05);
    }
  } else {
    /* a real screenshot is on the phone: it carries the form and, after sending, the request waiting; what is drawn on top
       is the tap on the send button and, at the end, the approval laid over the request's waiting line */
    const f = phoneFrame;
    const z = SCREEN_Z + 0.02;
    if (S.press > 0.02 && S.sent < 0.5) out.fdisc(f, 0, 0.15, z + 0.01, 0.2 * S.press, 0.02, INK, false, true);
    if (S.approved > 0.02) {
      const k = S.approved * (1 + 0.18 * Math.sin(Math.PI * clamp01((S.approved - 0.55) * 2.2)));
      const big = S.compact ? 1.4 : 1;
      out.fbox(f, -0.26, 0.824, z + 0.012, 0.3 * k * big, 0.08 * k * big, 0.02, GREEN, true, 0, true);
      tick(out, f, -0.36, 0.824, z + 0.05, 0.45 * k * big, 0.03);
    }
  }

  /* the request card */
  if (S.card && S.card.s > 0.02) card(out, S.card);

  /* the system's check: a lamp on the frame while it works and a bar that sweeps the card */
  if (S.check > 0.02) {
    const k = S.check;
    out.add("box", [HOLDER.cx, HOLDER.top + 0.15, HOLDER.cz], [0.5 * k, 0.12 * k, 0.12], ORANGE, true);
  }
  if (S.scan != null) {
    const y = 2.3 - 1.15 * S.scan;
    out.add("box", [HOLDER.cx, y, HOLDER.cz + 0.2], [1.3, 0.06, 0.04], ORANGE, false, 0, 0, 0, true);
  }

  /* the ledger: one new row per approval, a person mark and a clock mark */
  const f = ledgerFrame;
  const z = LEDGER_Z + 0.02;
  S.rows.forEach((u, i) => {
    if (u < 0.01) return;
    const y = LEDGER_ROWS[i];
    const w = 1.6 * u;
    out.fbox(f, -0.8 + w / 2, y, z - 0.004, w, 0.26, 0.012, mix(ORANGE, WHITE, 0.8), false, 0, true);
    const p = clamp01((u - 0.3) / 0.7);
    if (p > 0.02) {
      // person
      out.fdisc(f, -0.62, y + 0.06, z + 0.006, 0.1 * p, 0.014, INK, false, true);
      out.fbox(f, -0.62, y - 0.045, z + 0.006, 0.17 * p, 0.09 * p, 0.014, INK, false, 0, true);
      // clock
      out.fdisc(f, -0.22, y, z + 0.006, 0.2 * p, 0.014, INK, false, true);
      out.fdisc(f, -0.22, y, z + 0.01, 0.15 * p, 0.014, WHITE, false, true);
      out.fbox(f, -0.22, y + 0.03 * p, z + 0.014, 0.022 * p, 0.065 * p, 0.012, INK, false, 0, true);
      out.fbox(f, -0.19, y, z + 0.014, 0.05 * p, 0.022 * p, 0.012, INK, false, 0, true);
      // the line of the entry
      out.fbox(f, 0.38, y + 0.045, z + 0.006, 0.7 * p, 0.05 * p, 0.012, MUTE, false, 0, true);
      out.fbox(f, 0.28, y - 0.04, z + 0.006, 0.5 * p, 0.05 * p, 0.012, HAIR, false, 0, true);
    }
  });
  if (S.stamp) out.add("box", S.stamp.p, [0.26 * S.stamp.s, 0.2 * S.stamp.s, 0.26 * S.stamp.s], ORANGE, true);

  /* the managers' screens: the waiting item, the slot fills, the glow around the lit window */
  mgrFrames.forEach((mf, i) => {
    const u = S.item[i];
    const g = S.glow[i];
    const zz = MGR_Z + 0.02;
    if (g > 0.02) {
      const sx = MGR.w / 2 - MGR.inset + 0.03;
      const top = MGR.h - MGR.inset + 0.03;
      const bot = MGR.inset - 0.03;
      const t = 0.05 * g * (S.compact ? 1.5 : 1);
      // orange while it waits, green once the approval is made
      const gc = mix(ORANGE, GREEN, S.itemFill[i][i === 0 ? 0 : 1]);
      out.fbox(mf, 0, top, MGR_Z + 0.01, 2 * sx + 0.1, t, 0.02, gc, false, 0, true);
      out.fbox(mf, 0, bot, MGR_Z + 0.01, 2 * sx + 0.1, t, 0.02, gc, false, 0, true);
      out.fbox(mf, -sx, (top + bot) / 2, MGR_Z + 0.01, t, top - bot, 0.02, gc, false, 0, true);
      out.fbox(mf, sx, (top + bot) / 2, MGR_Z + 0.01, t, top - bot, 0.02, gc, false, 0, true);
    }
    const real = i === 0 ? opt.panelImage : opt.panel2Image;
    if (u > 0.01 && real) {
      // a real list is on the screen with the request in its first row: a frame around that row and, once approved, a tick
      const fill = S.itemFill[i][i === 0 ? 0 : 1];
      const col = mix(ORANGE, GREEN, fill > 0.5 ? 1 : 0);
      const big = S.compact ? 1.7 : 1;
      const hw = 0.46;
      const hh = 0.075;
      const th = 0.024 * u * big;
      out.fbox(mf, 0, ITEM_Y + hh, zz, 2 * hw, th, 0.02, col, false, 0, true);
      out.fbox(mf, 0, ITEM_Y - hh, zz, 2 * hw, th, 0.02, col, false, 0, true);
      out.fbox(mf, -hw, ITEM_Y, zz, th, 2 * hh, 0.02, col, false, 0, true);
      out.fbox(mf, hw, ITEM_Y, zz, th, 2 * hh, 0.02, col, false, 0, true);
      if (fill > 0.02) {
        out.fdisc(mf, 0.34, ITEM_Y, zz + 0.01, 0.17 * fill * big, 0.02, GREEN, true, true);
        tick(out, mf, 0.34, ITEM_Y, zz + 0.04, 0.8 * fill * big, 0.04);
      }
    }
    if (u > 0.01 && !real) {
      out.fbox(mf, 0, ITEM_Y, zz - 0.004, 0.94 * u, 0.27, 0.012, mix(ORANGE, WHITE, 0.78), false, 0, true);
      if (u > 0.4) {
        const p = clamp01((u - 0.4) / 0.6);
        out.fbox(mf, -0.32, ITEM_Y - 0.03, zz + 0.006, 0.16 * p, 0.12 * p, 0.012, HAIR, false, 0, true);
        out.fbox(mf, -0.32, ITEM_Y + 0.06, zz + 0.008, 0.16 * p, 0.05 * p, 0.012, ORANGE, false, 0, true);
        [0.04, 0.26].forEach((x, k) => {
          const fill = S.itemFill[i][k];
          out.fbox(mf, x, ITEM_Y, zz + 0.008, 0.17 * p, 0.17 * p, 0.02, fill > 0.5 ? GREEN : WHITE, true, 0, false);
          if (fill > 0.02) tick(out, mf, x, ITEM_Y, zz + 0.045, 0.85 * fill * p, 0.045);
        });
        out.fbox(mf, 0.15, ITEM_Y, zz + 0.008, 0.05 * p, 0.022 * p, 0.012, INK, false, 0, true);
      }
    }
  });

  /* the two managers, beside their screens: the arm towards the screen taps, the head nods when the item arrives */
  person(out, new Frame(MGR_PEOPLE[0].cx, 0, MGR_PEOPLE[0].cz, Math.PI), poseK(S.arm[0], 0.05), MGR_LOOK[0], S.nod[0], true);
  person(out, new Frame(MGR_PEOPLE[1].cx, 0, MGR_PEOPLE[1].cz, Math.PI), poseK(0.05, S.arm[1]), MGR_LOOK[1], S.nod[1], true);

  return out.list;
}
