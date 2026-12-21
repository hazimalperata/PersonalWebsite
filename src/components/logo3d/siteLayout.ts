/**
 * Where the 3D mark sits in the contact section, in pixels, shared by the WebGL scene and the CSS of the flat mark
 * (they must agree so nothing jumps). Wide (900 px and up): at the right, clear of the big heading. Narrow: in a band
 * of its own above the copy, whose height the section's CSS adds as padding (`--tn-mark-pad`, same formula).
 */
export interface MarkBox {
  /** Centre from the section's left and top edge, and height, all in px. */
  cx: number;
  cy: number;
  h: number;
}

export const WIDE_FROM = 900;
/** Height of the band above the copy on narrow screens (CSS: clamp(180px, 50vw, 280px)). */
export const narrowBand = (w: number) => Math.min(280, Math.max(180, 0.5 * w));

export function markBox(w: number, h: number): MarkBox {
  if (w >= WIDE_FROM) {
    return { cx: 0.835 * w, cy: 0.52 * h, h: Math.min(0.28 * w, 0.62 * h) };
  }
  const band = narrowBand(w);
  return { cx: 0.66 * w, cy: 0.52 * band, h: 0.8 * band };
}

/** The same box as the fractions `layoutMark` takes (it blends two sets by aspect, so both sets are the same). */
export function siteLayoutOptions(w: number, h: number) {
  const b = markBox(w, h);
  const o = { hL: b.h / h, hP: b.h / h, xL: b.cx / w - 0.5, xP: b.cx / w - 0.5, yL: 0.5 - b.cy / h, yP: 0.5 - b.cy / h };
  return o;
}
