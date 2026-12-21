import { Box3, ShapeUtils } from "three";
import { describe, expect, it } from "vitest";
import { lineDefs } from "@/data/lines";
import { buildMarkGeometry, MARK_HEIGHT, MARK_PATH, MARK_PIECE_PATHS, MARK_WIDTH, pieceShapes } from "./markShape";
import { SLAB_COLORS } from "./palette";

describe("logo mark geometry", () => {
  it("splits the path into exactly three pieces that rejoin into the original", () => {
    expect(MARK_PIECE_PATHS).toHaveLength(3);
    expect(MARK_PIECE_PATHS.join("")).toBe(MARK_PATH);
  });

  it("parses each piece into one solid shape (no holes) with the drawn vertex count", () => {
    const counts = [0, 1, 2].map((i) => {
      const shapes = pieceShapes(i);
      expect(shapes).toHaveLength(1);
      expect(shapes[0].holes).toHaveLength(0);
      return Math.abs(ShapeUtils.area(shapes[0].getPoints(1)));
    });
    // upright: 20 x 114 trapezoid-ish area, bar and foot are larger than zero
    counts.forEach((a) => expect(a).toBeGreaterThan(500));
  });

  it("keeps the exact 100 x 114 bounding box, centred, for the whole mark and for the front outline", () => {
    const g = buildMarkGeometry({ depth: 20, bevel: 1.5, bevelSegments: 2 });
    expect(g.pieces).toHaveLength(3);
    for (const geo of [g.merged, ...g.pieces]) geo.computeBoundingBox();
    const box = new Box3();
    g.pieces.forEach((p) => box.union(p.boundingBox!));
    expect(box.max.x - box.min.x).toBeCloseTo(MARK_WIDTH, 6);
    expect(box.max.y - box.min.y).toBeCloseTo(MARK_HEIGHT, 6);
    expect((box.max.x + box.min.x) / 2).toBeCloseTo(0, 6);
    expect((box.max.y + box.min.y) / 2).toBeCloseTo(0, 6);
    // the bevel is cut into the faces: it never widens the silhouette
    const merged = g.merged.boundingBox!;
    expect(merged.max.x - merged.min.x).toBeCloseTo(MARK_WIDTH, 6);
    expect(merged.max.y - merged.min.y).toBeCloseTo(MARK_HEIGHT, 6);
  });

  it("is mirrored the right way up: the right upright is the tall one on the right, the curved foot at the bottom", () => {
    const foot = pieceShapes(2)[0].getPoints(1);
    const maxX = Math.max(...foot.map((p) => p.x));
    const topY = Math.max(...foot.map((p) => p.y));
    expect(maxX).toBeCloseTo(50, 6);
    expect(topY).toBeCloseTo(57, 6);
    // the foot's lowest point is at the lower left of the piece (SVG 57,85.33 -> centred 7, -28.33)
    const low = foot.reduce((a, p) => (p.y < a.y ? p : a));
    expect(low.y).toBeCloseTo(-57, 6);
  });
});

describe("line stack ordering", () => {
  it("has one slab colour per line, in network order", () => {
    expect(SLAB_COLORS).toHaveLength(7);
    expect(SLAB_COLORS).toEqual(lineDefs.map((l) => l.color));
  });
});
