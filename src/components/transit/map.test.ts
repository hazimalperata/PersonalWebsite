import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { lineDefs } from "@/data/lines";
import { networkDef } from "@/data/network";
import { routing } from "@/i18n/routing";
import { LAYOUTS, lineHeight, place, wrapLabel, type LayoutId, type LayoutSpec, type Pt } from "./map";

interface Messages {
  lines: Record<string, { tag: string; tagShort: string }>;
  stations: Record<string, { short: string }>;
  map: { hub: string };
}

const load = (locale: string) =>
  JSON.parse(readFileSync(path.join(process.cwd(), "messages", locale, "transit.json"), "utf8")) as Messages;

interface Box {
  what: string;
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

/** Character width of the label face, as a fraction of the font size (the estimate the plan asks for). */
const CHAR = 0.6;
/** The tag face is monospaced with 0.07em letter spacing. */
const TAG_CHAR = 0.6 + 0.07;

function boxOf(what: string, lines: string[], p: ReturnType<typeof place>, fs: number, char: number): Box {
  const w = Math.max(...lines.map((l) => l.length)) * fs * char;
  const x0 = p.anchor === "start" ? p.x : p.anchor === "middle" ? p.x - w / 2 : p.x - w;
  const y0 = p.y - fs * 0.72;
  const y1 = p.y + (lines.length - 1) * lineHeight(fs) + fs * 0.2;
  return { what, x0, y0, x1: x0 + w, y1 };
}

function labelBoxes(layout: LayoutSpec, m: Messages): Box[] {
  const boxes: Box[] = [];
  for (const { line, stations } of networkDef) {
    const spec = layout.lines[line];
    stations.forEach((st, i) => {
      const s = spec.stations[i];
      if (!s) return;
      const lines = wrapLabel(m.stations[st.slug].short, s.wrap ?? layout.wrap);
      const p = place(s.x, s.y, s.side, layout.stationR, lines.length, layout.fontSize, 9);
      boxes.push(boxOf(`station ${st.slug}`, lines, p, layout.fontSize, CHAR));
    });
    const tagText = layout.id === "wide" ? m.lines[line].tag : m.lines[line].tagShort;
    const tl = tagText.split("\n");
    const t = spec.tag;
    const p = place(t.x, t.y, t.side, layout.roundelR, tl.length, layout.tagSize, 9);
    boxes.push(boxOf(`tag ${line}`, tl, p, layout.tagSize, TAG_CHAR));
  }
  return boxes;
}

const overlap = (a: Box, b: Box, pad = 1) =>
  a.x0 < b.x1 + pad && b.x0 < a.x1 + pad && a.y0 < b.y1 + pad && b.y0 < a.y1 + pad;

function segmentHitsBox(a: Pt, b: Pt, box: Box, grow: number): boolean {
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const steps = Math.max(1, Math.ceil(len));
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const x = a[0] + (b[0] - a[0]) * t;
    const y = a[1] + (b[1] - a[1]) * t;
    if (x > box.x0 - grow && x < box.x1 + grow && y > box.y0 - grow && y < box.y1 + grow) return true;
  }
  return false;
}

function circleHitsBox(cx: number, cy: number, r: number, box: Box): boolean {
  const nx = Math.max(box.x0, Math.min(cx, box.x1));
  const ny = Math.max(box.y0, Math.min(cy, box.y1));
  return Math.hypot(nx - cx, ny - cy) < r;
}

const layouts = Object.keys(LAYOUTS) as LayoutId[];

describe("transit map geometry", () => {
  it("every station of the network has a coordinate in both layouts", () => {
    for (const id of layouts) {
      const layout = LAYOUTS[id];
      expect(Object.keys(layout.lines).sort(), id).toEqual(lineDefs.map((l) => l.id).sort());
      for (const { line, stations } of networkDef) {
        expect(layout.lines[line].stations.length, `${id} ${line}`).toBe(stations.length);
        expect(layout.lines[line].pts.length, `${id} ${line} pts`).toBeGreaterThanOrEqual(2);
      }
    }
  });

  it("uses only 0, 45 and 90 degree segments", () => {
    for (const id of layouts) {
      for (const [line, spec] of Object.entries(LAYOUTS[id].lines)) {
        for (let i = 0; i < spec.pts.length - 1; i++) {
          const dx = Math.abs(spec.pts[i + 1][0] - spec.pts[i][0]);
          const dy = Math.abs(spec.pts[i + 1][1] - spec.pts[i][1]);
          expect(dx === 0 || dy === 0 || Math.abs(dx - dy) < 0.5, `${id} ${line} segment ${i}`).toBe(true);
        }
      }
    }
  });

  for (const locale of routing.locales) {
    for (const id of layouts) {
      it(`no two label boxes overlap and no label box crosses a line or a station (${id}, ${locale})`, () => {
        const layout = LAYOUTS[id];
        const m = load(locale);
        const boxes = labelBoxes(layout, m);
        const problems: string[] = [];

        for (let i = 0; i < boxes.length; i++) {
          for (let j = i + 1; j < boxes.length; j++) {
            if (overlap(boxes[i], boxes[j])) problems.push(`${boxes[i].what} overlaps ${boxes[j].what}`);
          }
        }

        const halfLine = layout.lineWidth / 2 + 1;
        for (const box of boxes) {
          for (const [line, spec] of Object.entries(layout.lines)) {
            for (let i = 0; i < spec.pts.length - 1; i++) {
              if (segmentHitsBox(spec.pts[i], spec.pts[i + 1], box, halfLine)) {
                problems.push(`${box.what} crosses line ${line}`);
                break;
              }
            }
            spec.stations.forEach((s, k) => {
              if (circleHitsBox(s.x, s.y, layout.stationR + 3, box)) problems.push(`${box.what} covers station ${line}#${k}`);
            });
            if (circleHitsBox(spec.tag.x, spec.tag.y, layout.roundelR + 2, box)) problems.push(`${box.what} covers roundel ${line}`);
          }
          const h = layout.hub;
          const hub: Box = { what: "hub", x0: h.x - h.w / 2, y0: h.y - h.h / 2, x1: h.x + h.w / 2, y1: h.y + h.h / 2 };
          if (overlap(box, hub, 4)) problems.push(`${box.what} overlaps the hub`);
        }

        // The hub name must fit inside its pill.
        const hubText = m.map.hub.length * layout.hubFont * 0.66;
        expect(hubText, "hub name fits the pill").toBeLessThan(layout.hub.w - 16);

        // Nothing leaves the view box by more than a few units (the SVG would clip it on the page).
        const [vx, vy, vw, vh] = layout.vb;
        for (const b of boxes) {
          if (b.x0 < vx - 4 || b.y0 < vy - 4 || b.x1 > vx + vw + 4 || b.y1 > vy + vh + 4) problems.push(`${b.what} leaves the view box`);
        }
        expect([...new Set(problems)]).toEqual([]);
      });
    }
  }
});

describe("wrapLabel", () => {
  it("keeps a short label whole and breaks a long one at spaces and hyphens", () => {
    expect(wrapLabel("Lonesome", 9)).toEqual(["Lonesome"]);
    expect(wrapLabel("1likte Mobile", 9)).toEqual(["1likte", "Mobile"]);
    expect(wrapLabel("The Pale Blue Dot", 9)).toEqual(["The Pale", "Blue Dot"]);
    expect(wrapLabel("react-floating-windows", 15)).toEqual(["react-floating-", "windows"]);
    expect(wrapLabel("Adventures Of The Knight", 0)).toEqual(["Adventures Of The Knight"]);
  });
});
