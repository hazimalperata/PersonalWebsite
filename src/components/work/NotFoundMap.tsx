"use client";

import { useTranslations } from "next-intl";
import { useRef } from "react";
import { gsap, useGSAP, visibleMap } from "@/components/transit/gsap";
import { TransitMap } from "@/components/transit/TransitMap";
import { useMotionEnabled } from "@/lib/useMotionEnabled";

/**
 * The whole network as a map on the 404 page. The markup is plain and complete on the server (every station is a
 * link); with motion the lines draw themselves and the stations arrive.
 */
export function NotFoundMap() {
  const t = useTranslations("notFound");
  const root = useRef<HTMLDivElement>(null);
  const motion = useMotionEnabled();

  useGSAP(
    () => {
      const el = root.current;
      if (!motion || !el) return;
      const svg = visibleMap(el);
      if (!svg) return;
      const q = (sel: string) => Array.from(svg.querySelectorAll<SVGElement>(sel));
      gsap.set(q(".tn-lp, .tn-lc"), { drawSVG: "0%" });
      gsap.set(q(".tn-dot, .tn-lbl, .tn-tag, .tn-hub"), { opacity: 0 });
      const tl = gsap.timeline({ delay: 0.3 });
      tl.to(q(".tn-hub"), { opacity: 1, duration: 0.5, ease: "power2.out" }, 0);
      tl.to(q(".tn-lp, .tn-lc"), { drawSVG: "100%", duration: 1.5, stagger: 0.1, ease: "power2.inOut" }, 0.1);
      tl.to(q(".tn-dot, .tn-lbl"), { opacity: 1, duration: 0.4, stagger: 0.03, ease: "power2.out" }, 0.9);
      tl.to(q(".tn-tag"), { opacity: 1, duration: 0.4, stagger: 0.1, ease: "power2.out" }, 1.2);
    },
    { scope: root, dependencies: [motion] },
  );

  return (
    <div ref={root} className="nf-map">
      <TransitMap layout="wide" interactive label={t("mapLabel")} />
      <TransitMap layout="tall" interactive label={t("mapLabel")} />
    </div>
  );
}
