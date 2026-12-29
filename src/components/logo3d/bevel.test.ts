import { ShapeUtils, Vector2, type BufferGeometry } from "three";
import { describe, expect, it } from "vitest";
import { contourOf, insetContour } from "./bevel";
import { buildMarkGeometry, MARK_PIECE_NAMES, pieceShapes } from "./markShape";

// the site's own mark: same numbers as introKit.ts
const SITE = { depth: 24, bevel: 3, bevelSegments: 10, curveSegments: 40, crease: Math.PI / 3 };

function toOutline(p: Vector2, outline: Vector2[]): number {
  return Math.min(
    ...outline.map((a, i) => {
      const b = outline[(i + 1) % outline.length];
      const ab = b.clone().sub(a);
      const t = Math.min(1, Math.max(0, p.clone().sub(a).dot(ab) / ab.lengthSq()));
      return a.clone().add(ab.multiplyScalar(t)).distanceTo(p);
    }),
  );
}

/** Face normals and corners of every triangle. */
function triangles(g: BufferGeometry) {
  const pos = g.getAttribute("position");
  return Array.from({ length: pos.count / 3 }, (_, f) => {
    const p = [0, 1, 2].map((k) => [pos.getX(f * 3 + k), pos.getY(f * 3 + k), pos.getZ(f * 3 + k)]);
    const u = p[1].map((v, i) => v - p[0][i]);
    const v = p[2].map((w, i) => w - p[0][i]);
    const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    const l = Math.hypot(...n);
    return { p, n: n.map((c) => c / l), area: l / 2 };
  });
}

describe("the mark's bevel", () => {
  const { pieces } = buildMarkGeometry(SITE);

  it.each(MARK_PIECE_NAMES.map((name, i) => [name, i] as const))("%s: the front face keeps the full bevel width everywhere, the tip included", (_, i) => {
    const outline = contourOf(pieceShapes(i)[0], SITE.curveSegments);
    const front = SITE.depth / 2 + SITE.bevel;
    const pos = pieces[i].getAttribute("position");
    let seen = 0;
    for (let k = 0; k < pos.count; k++) {
      if (Math.abs(pos.getZ(k) - front) > 1e-4) continue;
      seen++;
      expect(toOutline(new Vector2(pos.getX(k), pos.getY(k)), outline)).toBeGreaterThan(SITE.bevel - 0.01);
    }
    expect(seen).toBeGreaterThan(0);
  });

  it.each(MARK_PIECE_NAMES.map((name, i) => [name, i] as const))("%s: nothing folds over: the front half faces forward, the back half backward", (_, i) => {
    for (const t of triangles(pieces[i])) {
      expect(t.area).toBeGreaterThan(0);
      const z = t.p.reduce((s, p) => s + p[2], 0) / 3;
      if (z > SITE.depth / 2) expect(t.n[2]).toBeGreaterThan(0);
      if (z < -SITE.depth / 2) expect(t.n[2]).toBeLessThan(0);
    }
  });

  it("every normal is a unit vector", () => {
    for (const g of pieces) {
      const nor = g.getAttribute("normal");
      for (let k = 0; k < nor.count; k++) expect(Math.hypot(nor.getX(k), nor.getY(k), nor.getZ(k))).toBeCloseTo(1, 4);
    }
  });

  it("an inset outline never turns over, whatever the depth of the cut", () => {
    for (const i of [0, 1, 2]) {
      const outline = contourOf(pieceShapes(i)[0], SITE.curveSegments);
      let area = ShapeUtils.area(outline);
      for (const d of [0.5, 1, 2, 3, 4.5]) {
        const next = ShapeUtils.area(insetContour(outline, d));
        expect(next).toBeLessThan(area);
        expect(next).toBeGreaterThan(0);
        area = next;
      }
    }
  });
});
