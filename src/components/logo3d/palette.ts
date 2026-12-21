import { INK, lineDefs, PAPER } from "@/data/lines";

export type Ground = "paper" | "ink";

export { INK, PAPER };

/** The seven line colours in network order: the only colours besides paper and ink. */
export const SLAB_COLORS: string[] = lineDefs.map((l) => l.color);

/** Hex of the ground a variant sits on. */
export function groundHex(g: Ground): string {
  return g === "paper" ? PAPER : INK;
}

/** The colour of marks drawn "against" the ground: ink on paper, paper on ink. */
export function foregroundHex(g: Ground): string {
  return g === "paper" ? INK : PAPER;
}

/** Linear mix of two #rrggbb colours (t = 0 -> a, 1 -> b). Used for tints of the palette, never for new hues. */
export function mixHex(a: string, b: string, t: number): string {
  const pa = parseInt(a.slice(1), 16);
  const pb = parseInt(b.slice(1), 16);
  const ch = (shift: number) => Math.round(((pa >> shift) & 255) * (1 - t) + ((pb >> shift) & 255) * t);
  return `#${((1 << 24) | (ch(16) << 16) | (ch(8) << 8) | ch(0)).toString(16).slice(1)}`;
}
