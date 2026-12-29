import { BufferGeometry, Float32BufferAttribute, ShapeUtils, Vector2, type Shape } from "three";

/**
 * An extrusion whose bevel is a true inset of the outline. three's `ExtrudeGeometry` moves every outline point on its
 * own and never trims: where a finely sampled curve runs into a sharp corner (the tip of the mark's foot) the points
 * next to the corner cross the opposite edge, and the bevel folds over itself. It also caps the mitre of sharp corners,
 * so the bevel gets thinner there. Here a corner keeps the full bevel width and the crossed points are trimmed.
 */

/** Turns sharper than this (radians) are corners; anything softer is a sample on a curve. */
const CORNER = Math.PI / 9;
const EPS = 1e-6;

/** Moves a counter-clockwise outline inwards by `d`. Same number of points; trimmed ones share one position. */
export function insetContour(pts: readonly Vector2[], d: number): Vector2[] {
  const n = pts.length;
  const at = (i: number) => ((i % n) + n) % n;
  const dirs = pts.map((p, i) => pts[at(i + 1)].clone().sub(p).normalize());
  const normals = dirs.map((v) => new Vector2(-v.y, v.x));
  const moved = pts.map((p, i) => {
    const a = normals[at(i - 1)];
    const b = normals[i];
    return a.clone().add(b).multiplyScalar(d / (1 + a.dot(b))).add(p);
  });
  if (d <= 0) return moved;
  const out = moved.map((p) => p.clone());
  for (let i = 0; i < n; i++) {
    const before = dirs[at(i - 1)];
    if (Math.atan2(before.cross(dirs[i]), before.dot(dirs[i])) < CORNER) continue;
    for (const side of [-1, 1]) {
      // points on one side of the corner are measured against the edge on its other side
      const edge = normals[side === -1 ? i : at(i - 1)];
      const gap = (p: Vector2) => (p.x - pts[i].x) * edge.x + (p.y - pts[i].y) * edge.y - d;
      let k = 1;
      while (k < n - 1 && gap(moved[at(i + side * k)]) < -EPS) k++;
      if (k === 1) continue;
      const kept = moved[at(i + side * k)];
      const lost = moved[at(i + side * (k - 1))];
      const corner = kept.clone().lerp(lost, gap(kept) / (gap(kept) - gap(lost)));
      for (let j = 0; j < k; j++) out[at(i + side * j)].copy(corner);
    }
  }
  return out;
}

/** Outline points of a shape: counter-clockwise, no point twice. */
export function contourOf(shape: Shape, curveSegments: number): Vector2[] {
  const pts = distinct(shape.extractPoints(curveSegments).shape);
  return ShapeUtils.isClockWise(pts) ? pts.reverse() : pts;
}

function distinct(pts: Vector2[]): Vector2[] {
  return pts.filter((p, i) => p.distanceTo(pts[(i + pts.length - 1) % pts.length]) > EPS);
}

export interface BevelOptions {
  depth: number;
  /** Bevel size and thickness, cut into the faces: the side wall stays on the drawn outline. */
  bevel: number;
  bevelSegments: number;
  curveSegments: number;
}

/** Not indexed. Per shape two material groups: 0 = front and back faces, 1 = side walls and bevel. */
export function bevelGeometry(shapes: Shape[], o: BevelOptions): BufferGeometry {
  const geometry = new BufferGeometry();
  const position: number[] = [];
  type P = readonly [number, number, number];
  const triangle = (a: P, b: P, c: P) => {
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    const v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    const area = Math.hypot(u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]);
    // trimmed points share a position: their triangles have no area and would only carry a broken normal
    if (area > EPS) position.push(...a, ...b, ...c);
  };
  // the profile from the back face to the front face: how far in, and at which depth
  const half = o.depth / 2;
  const curve = Array.from({ length: o.bevel > 0 ? o.bevelSegments + 1 : 1 }, (_, s) => {
    const angle = o.bevel > 0 ? (s / o.bevelSegments) * (Math.PI / 2) : Math.PI / 2;
    return { inset: o.bevel * (1 - Math.sin(angle)), z: half + o.bevel * Math.cos(angle) };
  });
  const profile = [...curve.map((r) => ({ inset: r.inset, z: -r.z })), ...[...curve].reverse()];

  for (const shape of shapes) {
    const outline = contourOf(shape, o.curveSegments);
    const rings = profile.map((r) => insetContour(outline, r.inset).map((p): P => [p.x, p.y, r.z]));

    const caps = position.length / 3;
    const face = distinct(insetContour(outline, o.bevel));
    const z = profile[profile.length - 1].z;
    for (const [a, b, c] of ShapeUtils.triangulateShape(face, [])) {
      const [p, q, r] = [face[a], face[b], face[c]];
      triangle([p.x, p.y, z], [q.x, q.y, z], [r.x, r.y, z]);
      triangle([r.x, r.y, -z], [q.x, q.y, -z], [p.x, p.y, -z]);
    }
    const sides = position.length / 3;
    geometry.addGroup(caps, sides - caps, 0);

    for (let r = 0; r + 1 < rings.length; r++) {
      for (let i = 0; i < outline.length; i++) {
        const j = (i + 1) % outline.length;
        triangle(rings[r][i], rings[r][j], rings[r + 1][i]);
        triangle(rings[r][j], rings[r + 1][j], rings[r + 1][i]);
      }
    }
    geometry.addGroup(sides, position.length / 3 - sides, 1);
  }
  geometry.setAttribute("position", new Float32BufferAttribute(position, 3));
  geometry.computeVertexNormals();
  return geometry;
}
