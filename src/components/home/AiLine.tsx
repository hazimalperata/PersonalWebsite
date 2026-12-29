"use client";

import { ArrowUpRight } from "lucide-react";
import { useTranslations } from "next-intl";
import { useRef } from "react";
import { gsap, ScrollTrigger, useGSAP } from "@/components/transit/gsap";
import { findStation, useNetwork } from "@/components/transit/NetworkProvider";
import { Link } from "@/i18n/navigation";
import { useMotionEnabled } from "@/lib/useMotionEnabled";
import { stepLine, stopPositions } from "./stepLine";
import { lineVars } from "./StationPanel";

const STEPS = ["spec", "agents", "review", "gates"] as const;
/** The three products that use AI, and the station each one is. */
const PRODUCTS = [
  { key: "dremly", slug: "dremly" },
  { key: "posme", slug: "posme" },
  { key: "rommer", slug: "rommer-movement-analysis" },
] as const;

/**
 * "How I work with AI": the four steps of the workflow on one service line that draws as it is read, then the
 * products. Each step is plain language first; the technical terms sit on a small line under it for technical readers.
 */
export function AiLine() {
  const t = useTranslations("home.ai");
  const network = useNetwork();
  const root = useRef<HTMLElement>(null);
  const motion = useMotionEnabled();

  useGSAP(
    () => {
      if (!motion || !root.current) return;
      const fills = gsap.utils.toArray<HTMLElement>(".tn-svc-fill", root.current);
      const stops = gsap.utils.toArray<HTMLElement>(".tn-svc li", root.current);
      const dots = gsap.utils.toArray<HTMLElement>(".tn-svc-dot", root.current);
      // where each dot sits on the line, measured: the line runs across on a wide screen and down on a phone
      let at: number[] = [];
      const draw = (progress: number) => {
        const state = stepLine(progress, at);
        fills.forEach((f, i) => gsap.set(f, { "--p": state.fill[i] }));
        stops.forEach((s, i) => {
          const on = state.on[i] ? "1" : "0";
          if (s.dataset.on !== on) s.dataset.on = on;
        });
      };
      const measure = () => {
        at = stopPositions(dots.map((d) => d.getBoundingClientRect()));
      };
      measure();
      draw(0);
      ScrollTrigger.create({
        trigger: root.current.querySelector(".tn-svc-wrap"),
        start: "top 78%",
        end: "bottom 62%",
        onRefresh: (self) => {
          measure();
          draw(self.progress);
        },
        onUpdate: (self) => draw(self.progress),
      });
      const cards = gsap.utils.toArray<HTMLElement>(".tn-aicard", root.current);
      gsap.set(cards, { opacity: 0, y: 24 });
      ScrollTrigger.batch(cards, {
        start: "top 90%",
        once: true,
        onEnter: (b) => gsap.to(b, { opacity: 1, y: 0, duration: 0.6, stagger: 0.1, ease: "power3.out" }),
      });
    },
    { scope: root, dependencies: [motion] },
  );

  return (
    <section id="ai" ref={root} className="tn-sec tn-ai" aria-labelledby="ai-h">
      <div className="tn-sec-head">
        <p className="tn-mono tn-kick">04 · {t("tag")}</p>
        <h2 id="ai-h" className="tn-disp tn-h2">
          {t("heading")}
        </h2>
        <p className="tn-sec-sub">{t("intro")}</p>
        <p className="tn-lead">{t("lead")}</p>
      </div>
      <div className="tn-svc-wrap">
        <ol className="tn-svc" aria-label={t("stepsLabel")}>
          {STEPS.map((key, i) => (
            <li key={key} data-on="1">
              {/* the piece of line from this dot to the next one: centre to centre in both layouts */}
              {i < STEPS.length - 1 ? (
                <span className="tn-svc-bar" aria-hidden="true">
                  <span className="tn-svc-fill" />
                </span>
              ) : null}
              <span className="tn-svc-dot" aria-hidden="true">
                {i + 1}
              </span>
              <h3 className="tn-disp tn-svc-t">{t(`steps.${key}.title`)}</h3>
              <p>{t(`steps.${key}.line`)}</p>
              <p className="tn-svc-tech tn-mono">{t(`steps.${key}.tech`)}</p>
            </li>
          ))}
        </ol>
      </div>
      <h3 className="tn-mono tn-sub-h">{t("productsLabel")}</h3>
      <ul className="tn-aicards">
        {PRODUCTS.map((p) => {
          const st = findStation(network, p.slug);
          return (
            <li key={p.key} className="tn-aicard" style={st ? lineVars(st.line) : undefined}>
              <span className="tn-aicard-stn" aria-hidden="true" />
              <h4 className="tn-disp tn-aicard-t">{t(`products.${p.key}.name`)}</h4>
              <p>{t(`products.${p.key}.line`)}</p>
              {st ? (
                <Link className="tn-pill" href={st.station.href}>
                  {t("seeStation")} <ArrowUpRight aria-hidden="true" />
                </Link>
              ) : null}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
