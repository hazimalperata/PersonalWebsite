import type { LineId } from "@/data/lines";

/**
 * Hand-authored coordinates for the transit diagram. Two layouts share one topology:
 *  - "wide"  (viewBox 1000 x 580): the hero on desktop, the ride panel and the map overlay on desktop;
 *  - "tall"  (viewBox 390 x 650): the hero and the overlay on phones; station labels wrap to short lines.
 * Only 0, 45 and 90 degree segments. Labels are horizontal.
 * Station i of a line is station i of that line in `src/data/network.ts`. This file holds geometry only: label text
 * (`station.short`, line tags, the hub name) comes from the network and messages, in the visitor's language.
 * `src/components/transit/map.test.ts` checks that no label touches another label, a line or a station.
 */

export type LayoutId = "wide" | "tall";
/** a = above, b = below, l = left, r = right of the station */
export type Side = "a" | "b" | "l" | "r";
export type Pt = [number, number];

export interface StationSpec {
  x: number;
  y: number;
  side: Side;
  /** Longest line (in characters) before the label wraps. Unset: the layout default, which is no wrapping in "wide". */
  wrap?: number;
}

export interface TagSpec {
  x: number;
  y: number;
  side: Side;
}

export interface LineSpec {
  pts: Pt[];
  stations: StationSpec[];
  tag: TagSpec;
}

export interface LayoutSpec {
  id: LayoutId;
  vb: [number, number, number, number];
  hub: { x: number; y: number; w: number; h: number };
  lineWidth: number;
  stationR: number;
  roundelR: number;
  corner: number;
  fontSize: number;
  tagSize: number;
  hubFont: number;
  /** Default `wrap` for stations of this layout (0 = never wrap). */
  wrap: number;
  lines: Record<LineId, LineSpec>;
}

const wide: LayoutSpec = {
  id: "wide",
  vb: [70, 110, 1000, 580],
  hub: { x: 500, y: 380, w: 190, h: 42 },
  lineWidth: 13,
  stationR: 11,
  roundelR: 18,
  corner: 32,
  fontSize: 20,
  tagSize: 13,
  hubFont: 15,
  wrap: 0,
  lines: {
    mobile: {
      pts: [[405, 380], [130, 380], [95, 345], [95, 150]],
      stations: [
        { x: 340, y: 380, side: "a" },
        { x: 270, y: 380, side: "b" },
        { x: 210, y: 380, side: "a" },
        { x: 95, y: 270, side: "r" },
        { x: 95, y: 205, side: "r" },
      ],
      tag: { x: 95, y: 150, side: "r" },
    },
    web: {
      pts: [[595, 380], [900, 380]],
      stations: [
        { x: 700, y: 380, side: "a" },
        { x: 810, y: 380, side: "b" },
      ],
      tag: { x: 900, y: 380, side: "r" },
    },
    panels: {
      pts: [[570, 359], [570, 320], [680, 210], [900, 210]],
      // Three stations on a short run: the labels wrap to two lines and alternate below and above the line.
      stations: [
        { x: 720, y: 210, side: "b", wrap: 8 },
        { x: 790, y: 210, side: "a", wrap: 8 },
        { x: 860, y: 210, side: "b", wrap: 8 },
      ],
      tag: { x: 900, y: 210, side: "r" },
    },
    systems: {
      pts: [[570, 401], [570, 470], [640, 540], [900, 540]],
      stations: [
        { x: 765, y: 540, side: "a" },
        { x: 850, y: 540, side: "b" },
      ],
      tag: { x: 900, y: 540, side: "r" },
    },
    "3d": {
      pts: [[500, 401], [500, 650]],
      stations: [{ x: 500, y: 580, side: "r" }],
      tag: { x: 500, y: 650, side: "r" },
    },
    games: {
      pts: [[445, 401], [445, 470], [385, 530], [205, 530]],
      stations: [{ x: 335, y: 530, side: "b" }],
      tag: { x: 205, y: 530, side: "l" },
    },
    tools: {
      pts: [[430, 359], [430, 150]],
      stations: [
        { x: 430, y: 290, side: "r" },
        { x: 430, y: 218, side: "r", wrap: 15 },
      ],
      tag: { x: 430, y: 150, side: "r" },
    },
  },
};

const tall: LayoutSpec = {
  id: "tall",
  vb: [0, 0, 390, 650],
  hub: { x: 195, y: 318, w: 330, h: 36 },
  lineWidth: 7,
  stationR: 6.5,
  roundelR: 11,
  corner: 18,
  fontSize: 12,
  tagSize: 9.5,
  hubFont: 11.5,
  wrap: 9,
  lines: {
    mobile: {
      pts: [[55, 300], [55, 46]],
      stations: [
        { x: 55, y: 258, side: "r" },
        { x: 55, y: 214, side: "r" },
        { x: 55, y: 170, side: "r" },
        { x: 55, y: 126, side: "r" },
        { x: 55, y: 82, side: "r" },
      ],
      tag: { x: 55, y: 46, side: "r" },
    },
    web: {
      pts: [[170, 300], [170, 160]],
      stations: [
        { x: 170, y: 240, side: "r" },
        { x: 170, y: 190, side: "r" },
      ],
      tag: { x: 170, y: 160, side: "r" },
    },
    panels: {
      pts: [[335, 300], [335, 126]],
      stations: [
        { x: 335, y: 258, side: "l" },
        { x: 335, y: 214, side: "l" },
        { x: 335, y: 170, side: "l" },
      ],
      tag: { x: 335, y: 126, side: "l" },
    },
    systems: {
      pts: [[55, 336], [55, 490]],
      stations: [
        { x: 55, y: 392, side: "r" },
        { x: 55, y: 448, side: "r" },
      ],
      tag: { x: 55, y: 490, side: "r" },
    },
    games: {
      pts: [[150, 336], [150, 430]],
      stations: [{ x: 150, y: 392, side: "r", wrap: 10 }],
      tag: { x: 150, y: 430, side: "r" },
    },
    "3d": {
      pts: [[258, 336], [258, 430]],
      stations: [{ x: 258, y: 392, side: "r" }],
      tag: { x: 258, y: 430, side: "r" },
    },
    tools: {
      pts: [[340, 336], [340, 614]],
      stations: [
        { x: 340, y: 520, side: "l" },
        { x: 340, y: 574, side: "l", wrap: 13 },
      ],
      tag: { x: 340, y: 614, side: "l" },
    },
  },
};

export const LAYOUTS: Record<LayoutId, LayoutSpec> = { wide, tall };

/** Splits a label into lines of at most `max` characters, at spaces and after hyphens. `max` 0 keeps one line. */
export function wrapLabel(text: string, max: number): string[] {
  if (!max || text.length <= max) return [text];
  const words = text.split(/(?<=-)|\s+/).filter(Boolean);
  const lines: string[] = [];
  let cur = "";
  for (const w of words) {
    const joined = cur === "" ? w : cur.endsWith("-") ? cur + w : `${cur} ${w}`;
    if (cur !== "" && joined.length > max) {
      lines.push(cur);
      cur = w;
    } else {
      cur = joined;
    }
  }
  if (cur) lines.push(cur);
  return lines;
}

export interface Place {
  x: number;
  y: number;
  anchor: "start" | "middle" | "end";
}

/** Where the first baseline and the anchor of a block of `n` horizontal lines go, next to a mark of radius `r`. */
export function place(x: number, y: number, side: Side, r: number, n: number, fs: number, gap: number): Place {
  const lh = fs * 1.12;
  if (side === "a") return { x, y: y - r - gap - (n - 1) * lh, anchor: "middle" };
  if (side === "b") return { x, y: y + r + gap + fs * 0.78, anchor: "middle" };
  const first = y + fs * 0.36 - ((n - 1) * lh) / 2;
  if (side === "r") return { x: x + r + gap + 2, y: first, anchor: "start" };
  return { x: x - r - gap - 2, y: first, anchor: "end" };
}

/** Line height of a multi-line label of font size `fs`. */
export const lineHeight = (fs: number) => fs * 1.12;

/** SVG path with rounded joins (quadratic corners). */
export function roundedPath(pts: Pt[], radius: number): string {
  let d = `M${pts[0][0]} ${pts[0][1]}`;
  for (let i = 1; i < pts.length - 1; i++) {
    const [x0, y0] = pts[i - 1];
    const [x1, y1] = pts[i];
    const [x2, y2] = pts[i + 1];
    const l1 = Math.hypot(x0 - x1, y0 - y1);
    const l2 = Math.hypot(x2 - x1, y2 - y1);
    const r = Math.min(radius, l1 / 2, l2 / 2);
    const ax = x1 + ((x0 - x1) / l1) * r;
    const ay = y1 + ((y0 - y1) / l1) * r;
    const bx = x1 + ((x2 - x1) / l2) * r;
    const by = y1 + ((y2 - y1) / l2) * r;
    d += ` L${ax.toFixed(2)} ${ay.toFixed(2)} Q${x1} ${y1} ${bx.toFixed(2)} ${by.toFixed(2)}`;
  }
  const last = pts[pts.length - 1];
  d += ` L${last[0]} ${last[1]}`;
  return d;
}

/** Fraction (0..1) along the sharp polyline for a point on it. Used to time the draw-on. */
export function fractionAlong(pts: Pt[], x: number, y: number): number {
  let total = 0;
  const segs: number[] = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const l = Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]);
    segs.push(l);
    total += l;
  }
  let best = Infinity;
  let at = 0;
  let acc = 0;
  for (let i = 0; i < segs.length; i++) {
    const [x0, y0] = pts[i];
    const [x1, y1] = pts[i + 1];
    const t = Math.max(0, Math.min(1, ((x - x0) * (x1 - x0) + (y - y0) * (y1 - y0)) / (segs[i] * segs[i])));
    const px = x0 + (x1 - x0) * t;
    const py = y0 + (y1 - y0) * t;
    const dist = Math.hypot(px - x, py - y);
    if (dist < best) {
      best = dist;
      at = acc + segs[i] * t;
    }
    acc += segs[i];
  }
  return at / total;
}

/** Inverse of GSAP's power2.inOut: the time (0..1) at which the eased progress reaches `f`. */
export function inverseInOut2(f: number): number {
  return f < 0.5 ? Math.sqrt(f / 2) : 1 - Math.sqrt((1 - f) / 2);
}
