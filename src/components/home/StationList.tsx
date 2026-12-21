"use client";

import { useRef } from "react";
import { lineAnchor } from "@/components/transit/href";
import { gsap, ScrollTrigger, useGSAP } from "@/components/transit/gsap";
import { useNetwork, useStations, type StationRef } from "@/components/transit/NetworkProvider";
import type { Line } from "@/lib/network";
import { useMotionEnabled } from "@/lib/useMotionEnabled";
import { setBand, setLastLine } from "./rideState";
import { lineVars, Roundel, StationPanel } from "./StationPanel";

/**
 * The ride without the pin: phones, touch, reduced motion and the server render. One section per line, a rail
 * down the left edge with a dot at each station and (motion only) a train that moves down with the page.
 */
export function StationList() {
  const root = useRef<HTMLDivElement>(null);
  const motion = useMotionEnabled();
  const network = useNetwork();
  const stations = useStations();

  useGSAP(
    () => {
      if (!motion || !root.current) return;
      root.current.querySelectorAll<HTMLElement>(".tn-lsec").forEach((sec) => {
        const body = sec.querySelector<HTMLElement>(".tn-lbody")!;
        const train = sec.querySelector<HTMLElement>(".tn-train");
        const color = getComputedStyle(sec).getPropertyValue("--lc").trim();
        const on = getComputedStyle(sec).getPropertyValue("--lcon").trim();
        const id = sec.dataset.line!;
        ScrollTrigger.create({
          trigger: sec,
          start: "top 55%",
          end: "bottom 55%",
          onToggle: (self) => {
            if (!self.isActive) return;
            setBand({ color, on });
            setLastLine(id);
          },
        });
        if (train) {
          gsap.fromTo(
            train,
            { y: 0 },
            {
              y: () => body.offsetHeight - 34,
              ease: "none",
              scrollTrigger: { trigger: body, start: "top 60%", end: "bottom 60%", scrub: 0.4, invalidateOnRefresh: true },
            },
          );
        }
      });
      return () => setBand(null);
    },
    { scope: root, dependencies: [motion] },
  );

  return (
    <div ref={root} className="tn-list">
      {network.lines.map((line) => (
        <LineSection key={line.id} line={line} motion={motion} stations={stations.filter((s) => s.line.id === line.id)} />
      ))}
    </div>
  );
}

function LineSection({ line, motion, stations }: { line: Line; motion: boolean; stations: StationRef[] }) {
  const anchor = lineAnchor(line.id);
  return (
    <section id={anchor} className="tn-lsec" data-line={line.id} aria-labelledby={`${anchor}-h`} style={lineVars(line)}>
      <header className="tn-lhead">
        <Roundel line={line} size={44} />
        <h3 id={`${anchor}-h`} className="tn-disp tn-lname">
          {line.name}
        </h3>
      </header>
      <p className="tn-lblurb">{line.blurb}</p>
      <div className="tn-lbody">
        <div className="tn-rail" aria-hidden="true">
          <span className="tn-rail-line" />
          {motion ? <span className="tn-train" /> : null}
        </div>
        {stations.map((s) => (
          <div key={s.station.slug} className="tn-stwrap">
            <span className="tn-rail-dot" aria-hidden="true" />
            <StationPanel s={s} heading="h4" />
          </div>
        ))}
      </div>
    </section>
  );
}
