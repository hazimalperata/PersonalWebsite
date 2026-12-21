"use client";

import { useSyncExternalStore } from "react";

/** Tiny shared state: the line ridden last (marks timetable rows) and the ride's jump functions. */
let lastLine: string | null = null;
const subs = new Set<() => void>();

export function setLastLine(id: string) {
  if (lastLine === id) return;
  lastLine = id;
  subs.forEach((f) => f());
}

export function useLastLine(): string | null {
  return useSyncExternalStore(
    (f) => {
      subs.add(f);
      return () => subs.delete(f);
    },
    () => lastLine,
    () => null,
  );
}

/** Set by the pinned ride while it is mounted; null in the list layout and before the home page has one. */
export const rideApi: { goTo: ((slug: string) => void) | null; goToLine: ((id: string) => void) | null } = {
  goTo: null,
  goToLine: null,
};

/**
 * The header band takes the colour of the line the visitor is on, but only while the range section is on screen:
 * above and below it the band is ink again. `--line` lives on the root element because the header is outside the page.
 */
let band: { color: string; on: string } | null = null;
let bandActive = false;

function paintBand() {
  if (typeof document === "undefined") return;
  const style = document.documentElement.style;
  if (bandActive && band) {
    style.setProperty("--line", band.color);
    style.setProperty("--line-on", band.on);
  } else {
    style.removeProperty("--line");
    style.removeProperty("--line-on");
  }
}

export function setBand(next: { color: string; on: string } | null) {
  band = next;
  paintBand();
}

export function setBandActive(active: boolean) {
  bandActive = active;
  paintBand();
}
