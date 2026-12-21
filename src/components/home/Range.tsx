"use client";

import { useTranslations } from "next-intl";
import { useRef, useSyncExternalStore } from "react";
import { gsap, ScrollTrigger, useGSAP } from "@/components/transit/gsap";
import { useMotionEnabled } from "@/lib/useMotionEnabled";
import { Ride } from "./Ride";
import { RangeNeeds } from "./RangeNeeds";
import { setBandActive } from "./rideState";
import { StationList } from "./StationList";
import "./ride.css";

/** Layout query, not a motion gate: the pin needs room and a fine pointer. */
const WIDE = "(min-width: 960px) and (min-height: 560px) and (hover: hover) and (pointer: fine)";

function useWide(): boolean {
  return useSyncExternalStore(
    (cb) => {
      const mq = window.matchMedia(WIDE);
      mq.addEventListener("change", cb);
      return () => mq.removeEventListener("change", cb);
    },
    () => window.matchMedia(WIDE).matches,
    () => false,
  );
}

/**
 * Range: seven lines. Desktop with motion gets the pinned ride; everyone else (phones, touch, reduced motion, the
 * server render) gets the same stations as ordinary sections, line by line.
 */
export function Range() {
  const t = useTranslations("home.range");
  const motion = useMotionEnabled();
  const wide = useWide();
  const root = useRef<HTMLElement>(null);
  const ride = motion && wide;

  /* the header band shows the line colour only while this section is under the header */
  useGSAP(
    () => {
      if (!motion || !root.current) return;
      const trig = ScrollTrigger.create({
        trigger: root.current,
        start: "top 64px",
        end: "bottom 64px",
        onToggle: (self) => setBandActive(self.isActive),
      });
      /* the seven needs rise in as the head scrolls into view */
      const needs = gsap.utils.toArray<HTMLElement>(".tn-needs li", root.current);
      gsap.set(needs, { opacity: 0, y: 18 });
      ScrollTrigger.batch(needs, {
        start: "top 92%",
        once: true,
        onEnter: (batch) => gsap.to(batch, { opacity: 1, y: 0, duration: 0.55, stagger: 0.06, ease: "power3.out" }),
      });
      return () => {
        trig.kill();
        setBandActive(false);
      };
    },
    { scope: root, dependencies: [motion, ride] },
  );

  return (
    <section id="range" ref={root} className="tn-range" aria-labelledby="range-h">
      <div className="tn-sec-head">
        <p className="tn-mono tn-kick">01 · {t("kick")}</p>
        <h2 id="range-h" className="tn-disp tn-h2">
          {t("title")}
        </h2>
        <p className="tn-sec-sub">
          {t("sub")} {ride ? t("hintRide") : t("hintList")}
        </p>
        <RangeNeeds />
      </div>
      {ride ? <Ride /> : <StationList />}
    </section>
  );
}
