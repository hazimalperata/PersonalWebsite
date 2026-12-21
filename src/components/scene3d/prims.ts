import {
  ACTIVE_ROW,
  BOARD,
  CAB,
  clamp01,
  drawerPos,
  Frame,
  GREEN,
  HAIR,
  INK,
  MAT,
  MUTE,
  ORANGE,
  PANEL,
  PANEL_Z,
  PATIENT,
  PHONE,
  phoneFrame,
  PHYSIO,
  panelFrame,
  pose,
  RED,
  ROWS,
  SCREEN_Z,
  WHITE,
  mix,
  type Story,
  type V3,
} from "./world";
import { HALF_PI, Out, person, type Prim, type PrimOptions } from "./primkit";

export { primPart, type Prim, type PrimOptions } from "./primkit";


/** The line figure on the phone's screen: scaled to the screen (it was drawn for a 2.56 high screen). */
const PS = PHONE.sh / 2.56;
const SF = 0.68 * PS;


/** A flat card (programme or report) lying in a frame of its own; `pitch` stands it up facing +z. */
function card(out: Out, p: V3, yaw: number, pitch: number, scale: number, kind: "report" | "program") {
  const rot = (x: number, y: number, z: number): V3 => {
    // Rx(pitch) then Ry(yaw), as the primitives do
    const y1 = y * Math.cos(pitch) - z * Math.sin(pitch);
    const z1 = y * Math.sin(pitch) + z * Math.cos(pitch);
    return [p[0] + (x * Math.cos(yaw) + z1 * Math.sin(yaw)) * scale, p[1] + y1 * scale, p[2] + (-x * Math.sin(yaw) + z1 * Math.cos(yaw)) * scale];
  };
  const part = (x: number, y: number, z: number, sx: number, sy: number, sz: number, c: string, o: boolean) => out.add("box", rot(x, y, z), [sx * scale, sy * scale, sz * scale], c, o, yaw, pitch, 0, false);
  part(0, 0, 0, 0.9, 0.05, 0.62, WHITE, true);
  if (kind === "program") {
    [-0.17, 0, 0.17].forEach((z) => {
      part(-0.3, 0.035, z, 0.08, 0.02, 0.08, ORANGE, false);
      part(0.05, 0.035, z, 0.5, 0.02, 0.06, MUTE, false);
    });
  } else {
    [0.14, 0.22, 0.18, 0.3].forEach((h, i) => part(-0.3 + i * 0.14, 0.035 + h / 2 - 0.01, 0.12, 0.09, h, 0.09, i === 3 ? ORANGE : MUTE, false));
    part(0.32, 0.12, -0.12, 0.035, 0.22, 0.035, INK, false);
    part(0.38, 0.2, -0.12, 0.12, 0.08, 0.035, RED, false);
  }
}

const PATIENT_LOOK = { shirt: ORANGE, sleeve: ORANGE, skin: WHITE, legs: INK, hair: INK };
const PHYSIO_LOOK = { shirt: WHITE, sleeve: WHITE, skin: WHITE, legs: INK, hair: INK };

export function prims(S: Story, opt: PrimOptions): Prim[] {
  const out = new Out();

  /* the patient, in front of the phone */
  const pf = new Frame(PATIENT.cx, MAT.h, PATIENT.cz, 0);
  const pp = pose(S.ex, S.slip);
  person(out, pf, pp, PATIENT_LOOK);

  /* the phone's picture: the same figure as lines, with joint markers that follow it */
  if (!opt.phoneImage) {
    const z = SCREEN_Z + 0.02;
    const m = (x: number, y: number): [number, number] => [x * SF, PHONE.cy + y * SF];
    pp.limbs.forEach((l, i) => {
      const a = m(l[0], l[1]);
      const b = m(l[2], l[3]);
      out.fseg(phoneFrame, a[0], a[1], b[0], b[1], z, 0.055 * PS, 0.012, INK, false, true);
      void i;
    });
    const hd = m(pp.head[0], pp.head[1]);
    out.fdisc(phoneFrame, hd[0], hd[1], z + 0.004, 0.2 * PS, 0.012, INK);
    out.fdisc(phoneFrame, hd[0], hd[1], z + 0.008, 0.15 * PS, 0.012, "#FBFAF6");
    if (S.markers > 0.01) {
      pp.joints.forEach(([x, y], i) => {
        const q = m(x, y);
        const pop = S.markers * (1 + 0.25 * Math.sin(Math.PI * clamp01((S.markers - 0.6) * 2.5)));
        const alarm = pp.leftArm.includes(i) ? S.slip : 0;
        out.fdisc(phoneFrame, q[0], q[1], z + 0.012, 0.15 * PS * pop, 0.012, INK);
        out.fdisc(phoneFrame, q[0], q[1], z + 0.02, 0.095 * PS * pop, 0.012, alarm > 0.5 ? RED : ORANGE);
      });
    }
  }

  /* the counter above the phone: one pip per repetition */
  if (S.counter > 0.01) {
    const c = S.counter;
    const y = PHONE.h + 0.3;
    out.fbox(phoneFrame, 0, y, 0.05, 1.2 * c, 0.3 * c, 0.14 * c, WHITE, true);
    S.pips.forEach((f, i) => {
      const x = (-0.42 + i * 0.28) * c;
      const bump = 1 + 0.5 * Math.sin(Math.PI * clamp01(f));
      out.fdisc(phoneFrame, x, y, 0.05 + 0.075 * c, 0.15 * c * (f < 1 ? bump : 1), 0.02, f > 0.5 ? ORANGE : HAIR, false, true);
    });
  }

  /* sound arcs: the phone speaks up when the form slips */
  S.arcs.forEach((a, i) => {
    if (a < 0.02) return;
    const r = (0.38 + 0.26 * i) * (0.6 + 0.4 * a);
    const cx = PHONE.w / 2 + 0.08;
    const cy = PHONE.h - 0.45;
    const N = 5;
    for (let k = 0; k < N; k++) {
      const a0 = (-0.75 + (1.5 * k) / N) as number;
      const a1 = -0.75 + (1.5 * (k + 1)) / N;
      out.fseg(phoneFrame, cx + Math.cos(a0) * r, cy + Math.sin(a0) * r, cx + Math.cos(a1) * r, cy + Math.sin(a1) * r, 0.1, 0.11 * a, 0.08, ORANGE, true);
    }
  });

  /* tokens: the numbers, as little cubes */
  S.tokens.forEach((tk) => {
    if (tk.s < 0.02) return;
    out.add("box", tk.p, [0.38 * tk.s, 0.3 * tk.s, 0.38 * tk.s], ORANGE, true);
    out.add("box", [tk.p[0], tk.p[1] + 0.155 * tk.s, tk.p[2]], [0.22 * tk.s, 0.03 * tk.s, 0.22 * tk.s], WHITE, false);
  });

  /* the hospital's cabinet drawer, the patient's folder, the check board */
  {
    const [dx, dy, dz] = drawerPos(S.drawer);
    out.add("box", [dx, dy + CAB.drawerH / 2, dz], [CAB.depth, CAB.drawerH, CAB.width], WHITE, true);
    out.add("box", [dx + CAB.depth / 2 + 0.01, dy + CAB.drawerH / 2, dz], [0.03, 0.07, 0.5], INK, false);
    if (S.drawer > 0.04) {
      const k = Math.min(1, S.drawer * 1.5);
      out.add("box", [dx, dy + CAB.drawerH + 0.004, dz], [0.72 * k, 0.01, 1.14 * k], INK, false);
      out.add("box", [dx, dy + CAB.drawerH + 0.04, dz], [0.58 * k, 0.05, 0.92 * k], mix(HAIR, "#F2E6C9", 0.7), true);
      out.add("box", [dx + 0.2 * k, dy + CAB.drawerH + 0.075, dz - 0.5 * k], [0.18 * k, 0.03, 0.22 * k], ORANGE, false);
    }
    const bf = new Frame(BOARD.cx, BOARD.base, BOARD.cz, 0);
    const heights = [0.55, 0.8, 0.65, 1.1];
    S.bars.forEach((b, i) => {
      if (b < 0.01) return;
      const h = heights[i] * b;
      out.fbox(bf, -0.6 + i * 0.4, 0.3 + h / 2, 0.1, 0.27, h, 0.07, i === 3 ? ORANGE : MUTE, true);
    });
    if (S.flag > 0.01) {
      const s = Math.min(1, S.flag * 5);
      const y = 0.7 + 1.2 * S.flag;
      const px = BOARD.cx + BOARD.poleX;
      out.add("box", [px - 0.27 * s, y, BOARD.cz + 0.02], [0.5 * s, 0.3 * s, 0.05], RED, true);
    }
  }

  /* the staff screen: the patient's row lights, its chart grows, a flag and a tick */
  {
    const row = ROWS[ACTIVE_ROW].y;
    const z = PANEL_Z + 0.02;
    const pf2 = panelFrame;
    const img = opt.panelImage;
    if (!img && S.row > 0.01) {
      const w = 2.2 * S.row;
      out.fbox(pf2, -1.0 + w / 2, row, z - 0.004, w, 0.25, 0.01, mix(ORANGE, WHITE, 0.8), false, 0, true);
      out.fdisc(pf2, -1.2, row, z + 0.006, 0.2 * S.row, 0.012, ORANGE);
      out.fbox(pf2, -0.95 + 0.35 * S.row, row, z + 0.004, 0.7 * S.row, 0.14, 0.012, INK, false, 0, true);
      [0.16, 0.24, 0.2, 0.3, 0.22].forEach((h, k) => {
        const hh = h * S.chart[k];
        if (hh > 0.005) out.fbox(pf2, -0.16 + k * 0.155, row - 0.07 + hh / 2, z + 0.004, 0.08, hh, 0.012, ORANGE, false, 0, true);
      });
    }
    if (S.staffFlag > 0.01) {
      const s = Math.min(1, S.staffFlag * 4);
      const at = img ? ([PANEL.w / 2 - 0.2, PANEL.h + 0.45, 0.15] as const) : ([0.8, row - 0.12 + 0.34 * S.staffFlag * 0.5, z + 0.02] as const);
      out.fbox(pf2, at[0], at[1], at[2], 0.05, 0.5 * s, 0.04, INK, false, 0, true);
      out.fbox(pf2, at[0] + 0.14 * s, at[1] + 0.17 * s, at[2], 0.28 * s, 0.18 * s, 0.03, RED, false, 0, true);
    }
    if (S.tick > 0.01) {
      const lift = (1 - S.tick) * (1 - S.tick);
      const at = img ? ([PANEL.w / 2 - 0.1, PANEL.h - 0.1] as const) : ([1.12, row] as const);
      const lz = z + 0.03 + lift * 0.8;
      const sc = 1 + lift * 0.5;
      out.fdisc(pf2, at[0], at[1], lz, 0.54 * sc, 0.05, GREEN, true, false);
      out.fseg(pf2, at[0] - 0.1 * sc, at[1] + 0.0, at[0] - 0.03 * sc, at[1] - 0.08 * sc, lz + 0.04, 0.05 * sc, 0.02, WHITE, false, true);
      out.fseg(pf2, at[0] - 0.03 * sc, at[1] - 0.08 * sc, at[0] + 0.11 * sc, at[1] + 0.1 * sc, lz + 0.04, 0.05 * sc, 0.02, WHITE, false, true);
    }
  }

  /* the physiotherapist, beside the screen; nods when the tick lands */
  person(out, new Frame(PHYSIO.cx, 0, PHYSIO.cz, 0), pose(0), PHYSIO_LOOK, S.nod);

  if (S.report) card(out, S.report.p, S.report.yaw, 0, S.report.s, "report");
  if (S.program && S.program.s > 0.02) card(out, S.program.p, S.program.yaw, S.program.onScreen * HALF_PI, S.program.s * (1 + 0.3 * S.program.onScreen), "program");

  return out.list;
}
