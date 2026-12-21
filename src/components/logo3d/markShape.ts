import { BufferGeometry, ExtrudeGeometry, type Shape } from "three";
import { toCreasedNormals } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { SVGLoader } from "three/examples/jsm/loaders/SVGLoader.js";
import { MARK_HEIGHT, MARK_PIECE_PATHS, MARK_WIDTH } from "./markPath";

/**
 * The monogram, exactly as drawn: three flat polygons (left upright, slanted bar, right upright with a curved foot).
 * The shape spans x 0..100, y 0..114 inside the viewBox below. Nothing here may be restyled or redrawn: every 3D
 * variant and every static fallback is built from this one path.
 */
export { MARK_HEIGHT, MARK_PATH, MARK_PIECE_NAMES, MARK_PIECE_PATHS, MARK_VIEWBOX, MARK_WIDTH } from "./markPath";

export interface MarkGeometryOptions {
  /** Straight extrusion depth between the two bevels. */
  depth: number;
  /** Bevel size and thickness. The bevel is cut INTO the faces, so the silhouette stays exactly the drawn outline. */
  bevel?: number;
  bevelSegments?: number;
  curveSegments?: number;
  /** Smooth the bevel shading; creases sharper than this (radians) stay crisp. */
  crease?: number;
}

export interface MarkGeometry {
  /** One geometry per piece, centred on the logo's bounding box (x, y) and on the extrusion (z). */
  pieces: BufferGeometry[];
  /** The three pieces in one geometry (material groups: 0 = front and back faces, 1 = side walls and bevel). */
  merged: BufferGeometry;
  /** The flat outline shapes of each piece, y up, centred. */
  shapes: Shape[];
}

/** Shapes of one piece: SVG y flipped and the shape centred on its bounding box (x 0..100 -> -50..50, y 0..114 -> 57..-57). */
export function pieceShapes(piece: number): Shape[] {
  const d = MARK_PIECE_PATHS[piece];
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg"><path transform="translate(${-MARK_WIDTH / 2} ${MARK_HEIGHT / 2}) scale(1 -1)" d="${d}"/></svg>`;
  const data = new SVGLoader().parse(svg);
  return data.paths.flatMap((p) => p.toShapes());
}

export function buildMarkGeometry(o: MarkGeometryOptions): MarkGeometry {
  const bevel = o.bevel ?? 0;
  const extrude = (shapes: Shape[]): BufferGeometry => {
    const g = new ExtrudeGeometry(shapes, {
      depth: o.depth,
      steps: 1,
      curveSegments: o.curveSegments ?? 12,
      bevelEnabled: bevel > 0,
      bevelSize: bevel,
      bevelThickness: bevel,
      // bevelOffset = -bevelSize: the side wall sits exactly on the drawn outline, the front face is inset
      bevelOffset: -bevel,
      bevelSegments: o.bevelSegments ?? 2,
    });
    g.translate(0, 0, -o.depth / 2);
    // ExtrudeGeometry is not indexed, so this smooths the bevel shading in place and keeps the material groups
    return o.crease === undefined ? g : toCreasedNormals(g, o.crease);
  };
  const perPiece = MARK_PIECE_PATHS.map((_, i) => pieceShapes(i));
  const shapes = perPiece.flat();
  return { pieces: perPiece.map(extrude), merged: extrude(shapes), shapes };
}
