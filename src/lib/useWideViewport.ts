"use client";

import { useSyncExternalStore } from "react";

/** The width from which a station's own page may show its live scene instead of the video. */
export const WIDE_MIN = 900;

/**
 * True when the viewport is at least `min` px wide. This is a LAYOUT check ("is there room for a big live scene, and
 * is this a screen that should pay for one"), not a motion gate: the only motion gate stays `useMotionEnabled()`.
 * The server snapshot is false, so the server HTML and the first client render show the narrow version (the video),
 * and a wide screen swaps in after hydration.
 */
export function useWideViewport(min: number = WIDE_MIN): boolean {
  const query = `(min-width: ${min}px)`;
  return useSyncExternalStore(
    (onChange) => {
      const mq = window.matchMedia(query);
      mq.addEventListener("change", onChange);
      return () => mq.removeEventListener("change", onChange);
    },
    () => window.matchMedia(query).matches,
    () => false,
  );
}
