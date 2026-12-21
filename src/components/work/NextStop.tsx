"use client";

import { useRef, type CSSProperties } from "react";
import { useTranslations } from "next-intl";
import { Container } from "@/components/ui/Container";
import { INK } from "@/data/lines";
import { Link } from "@/i18n/navigation";
import { gsap, useGSAP } from "@/components/transit/gsap";
import { useNetwork, type StationRef } from "@/components/transit/NetworkProvider";
import { useMotionEnabled } from "@/lib/useMotionEnabled";
import { neighbours } from "./stops";

function Train({ color, casing }: { color: string; casing: boolean }) {
  return (
    <svg className="st-train-svg" viewBox="0 0 96 34" aria-hidden="true" focusable="false">
      <path
        d="M4 8a6 6 0 0 1 6-6h56c10 0 20 6 26 18v6a4 4 0 0 1-4 4H10a6 6 0 0 1-6-6Z"
        fill={color}
        stroke={casing ? INK : "#fff"}
        strokeWidth="2.4"
      />
      <rect x="11" y="9" width="11" height="9" rx="2" fill="#fff" />
      <rect x="27" y="9" width="11" height="9" rx="2" fill="#fff" />
      <rect x="43" y="9" width="11" height="9" rx="2" fill="#fff" />
      <path d="M60 9h7c5 0 10 3 14 9H60Z" fill="#fff" />
      <circle cx="22" cy="30" r="3.4" fill={INK} />
      <circle cx="74" cy="30" r="3.4" fill={INK} />
    </svg>
  );
}

/**
 * The end of a station page: the next station on the line. A piece of line draws itself as the block scrolls into
 * view and a train runs along it to the next station. At the last station of a line it says "Change here" and offers
 * the first station of the next line. The previous stop is a smaller link. With no line (`stop` null) nothing shows.
 */
export function NextStop({ stop }: { stop: StationRef | null }) {
  const network = useNetwork();
  const t = useTranslations("project");
  const motion = useMotionEnabled();
  const root = useRef<HTMLElement>(null);
  const around = stop ? neighbours(network, stop) : null;

  useGSAP(
    () => {
      const el = root.current;
      if (!motion || !el) return;
      const ride = el.querySelector<HTMLElement>(".st-ride");
      const train = el.querySelector<HTMLElement>(".st-train");
      const to = el.querySelector<HTMLElement>(".st-ride-to");
      const rails = el.querySelectorAll(".st-rd");
      if (!ride || !train || !to) return;
      const travel = () => Math.max(0, ride.clientWidth - train.offsetWidth - to.offsetWidth - 4);
      const tl = gsap.timeline({
        defaults: { ease: "none" },
        scrollTrigger: {
          trigger: ride,
          start: "top 90%",
          end: "top 40%",
          scrub: 0.5,
          invalidateOnRefresh: true,
        },
      });
      tl.fromTo(rails, { drawSVG: "0%" }, { drawSVG: "100%", duration: 0.55, ease: "power1.out" }, 0);
      tl.fromTo(train, { x: () => -travel() }, { x: 0, duration: 0.85 }, 0.15);
      tl.fromTo(to, { opacity: 0.25, y: 10 }, { opacity: 1, y: 0, duration: 0.2, ease: "power2.out" }, 0.8);
      gsap.from(el.querySelectorAll(".st-next-row > *"), {
        y: 36,
        opacity: 0,
        duration: 0.7,
        stagger: 0.12,
        ease: "power3.out",
        scrollTrigger: {
          trigger: el.querySelector(".st-next-row"),
          start: "top 92%",
          once: true,
        },
      });
    },
    { scope: root, dependencies: [motion] },
  );

  if (!stop || !around) return null;
  const { next, prev, change } = around;
  const lc = next.line;
  const style = {
    "--lc": lc.color,
    "--lcon": lc.on,
    "--lc0": stop.line.color,
  } as CSSProperties;
  const nextLang = next.station.fallback ? "en" : undefined;

  return (
    <section
      ref={root}
      className="st-next"
      style={style}
      aria-labelledby="st-next-h"
      data-change={change ? "1" : undefined}
    >
      <Container>
        <h2 id="st-next-h" className="tn-mono st-next-k">
          {change ? t("changeHere") : t("nextStop")}
        </h2>
        <div className="st-ride">
          <svg
            className="st-ride-line"
            viewBox="0 0 1000 24"
            preserveAspectRatio="none"
            aria-hidden="true"
            focusable="false"
          >
            {lc.casing ? <path className="st-rd" d="M0 12H1000" stroke={INK} strokeWidth="17" fill="none" /> : null}
            <path className="st-rd" d="M0 12H1000" stroke={lc.color} strokeWidth="14" fill="none" />
          </svg>
          <span className="st-ride-dot st-ride-from" aria-hidden="true" />
          <span className="st-train" aria-hidden="true">
            <Train color={lc.color} casing={lc.casing} />
          </span>
          <span className="st-ride-dot st-ride-to" aria-hidden="true">
            {change ? <b className="tn-rdl">{lc.n}</b> : null}
          </span>
        </div>
        <div className="st-next-row">
          <p className="st-from tn-mono">{stop.station.short}</p>
          <div className="st-next-col">
            <Link className="st-next-link" href={next.station.href}>
              {change ? (
                <span className="st-next-line tn-mono">
                  <span className="tn-rdl" aria-hidden="true" data-casing={lc.casing ? "1" : undefined}>
                    {lc.n}
                  </span>
                  {lc.name}
                </span>
              ) : null}
              <span lang={nextLang} className="st-next-title tn-disp">
                {next.station.title}
              </span>
              <span className="st-next-go" aria-hidden="true">
                →
              </span>
            </Link>
            <p lang={nextLang} className="st-next-sum">
              {next.station.summary}
            </p>
          </div>
        </div>
        <p className="st-prev">
          <Link href={prev.station.href}>
            <span className="tn-mono">{t("previousStop")}</span>
            <span lang={prev.station.fallback ? "en" : undefined}>{prev.station.title}</span>
          </Link>
        </p>
      </Container>
    </section>
  );
}
