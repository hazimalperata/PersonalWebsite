"use client";

import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { DrawSVGPlugin } from "gsap/DrawSVGPlugin";
import { useGSAP } from "@gsap/react";

let done = false;

/** Registers the GSAP plugins once, in the browser only. */
export function registerGsap() {
  if (done || typeof window === "undefined") return;
  gsap.registerPlugin(ScrollTrigger, DrawSVGPlugin, useGSAP);
  done = true;
}
registerGsap();

export { gsap, ScrollTrigger, useGSAP };

/** The visible one of the two map renderings (wide / tall); the other is display:none. */
export function visibleMap(root: ParentNode): SVGSVGElement | null {
  const maps = Array.from(root.querySelectorAll<SVGSVGElement>("svg.tn-map"));
  return maps.find((m) => m.getClientRects().length > 0) ?? null;
}

export function num(el: Element, name: string): number {
  return parseFloat(el.getAttribute(name) ?? "0");
}
