"use client";

import { useEffect } from "react";

/**
 * Sets the header band to the colour of the line this page is on, and puts it back when the page goes away.
 * The server also writes the same value in a style element, so the first paint already has it.
 */
export function LineTone({ color }: { color: string }) {
  useEffect(() => {
    const root = document.documentElement;
    const before = root.style.getPropertyValue("--line");
    root.style.setProperty("--line", color);
    return () => {
      if (before) root.style.setProperty("--line", before);
      else root.style.removeProperty("--line");
    };
  }, [color]);
  return null;
}
