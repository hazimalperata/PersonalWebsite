/** The line through numbered dots, as a function of scroll progress: a dot is on only once the line has reached it. */

type Box = Pick<DOMRect, "x" | "y" | "width" | "height">;

/** Where each dot sits along the line, 0 (first) to 1 (last). Works for a row and for a column. */
export function stopPositions(dots: readonly Box[]): number[] {
  const along = dots.map((d) => d.x + d.width / 2 + d.y + d.height / 2);
  const length = along[along.length - 1] - along[0];
  return along.map((v, i) => (length > 0 ? (v - along[0]) / length : i / Math.max(1, dots.length - 1)));
}

/** `fill[i]` is how much of the line between dot i and dot i + 1 is drawn. */
export function stepLine(progress: number, at: readonly number[]): { on: boolean[]; fill: number[] } {
  const fill = at.slice(1).map((end, i) => Math.min(1, Math.max(0, (progress - at[i]) / (end - at[i]))));
  return { on: [progress > 0, ...fill.map((f) => f === 1)], fill };
}
