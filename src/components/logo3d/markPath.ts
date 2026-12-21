/**
 * The monogram's outline as drawn: three flat polygons (left upright, slanted bar, right upright with a curved foot).
 * Plain constants with no import, so the flat mark in the page's own code never pulls in `three` (markShape.ts does).
 */
export const MARK_VIEWBOX = "-14 -7 128 128";
export const MARK_PATH =
  "M0 0V114L20 100.67V13.33L0 0ZM33 79V54L67 31.33V56.33L33 79ZM57 85.33L100 114V0L80 13.33V63C80 74 68.6 81.6 57 85.33Z";
export const MARK_WIDTH = 100;
export const MARK_HEIGHT = 114;
export const MARK_PIECE_NAMES = ["upright", "bar", "foot"] as const;
/** The path split into its three sub-paths, in drawing order. */
export const MARK_PIECE_PATHS: readonly string[] = MARK_PATH.split(/(?=M)/);
