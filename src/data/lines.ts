export type LineId = "mobile" | "web" | "panels" | "systems" | "3d" | "games" | "tools";

export interface LineDef {
  id: LineId;
  /** Line number shown in the roundel, 1..7. */
  n: number;
  color: string;
  /** Text colour that passes WCAG AA on `color`. */
  on: string;
  /** A 1px ink casing for colours below 3:1 against the paper. */
  casing: boolean;
}

export const INK = "#111418";
export const PAPER = "#F7F5EF";

/** The seven lines in network order. Colours are the only colours the design uses besides paper and ink. */
export const lineDefs: LineDef[] = [
  { id: "mobile", n: 1, color: "#E4002B", on: "#FFFFFF", casing: false },
  { id: "web", n: 2, color: "#0057B8", on: "#FFFFFF", casing: false },
  { id: "panels", n: 3, color: "#00843D", on: "#FFFFFF", casing: false },
  { id: "systems", n: 4, color: "#F47B00", on: INK, casing: true },
  { id: "3d", n: 5, color: "#6D2077", on: "#FFFFFF", casing: false },
  { id: "games", n: 6, color: "#F2C200", on: INK, casing: true },
  { id: "tools", n: 7, color: "#008C95", on: INK, casing: false },
];

