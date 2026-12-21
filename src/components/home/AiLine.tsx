"use client";

import { ArrowUpRight } from "lucide-react";
import { useTranslations } from "next-intl";
import { useRef } from "react";
import { gsap, ScrollTrigger, useGSAP } from "@/components/transit/gsap";
import { findStation, useNetwork } from "@/components/transit/NetworkProvider";
import { Link } from "@/i18n/navigation";
import { useMotionEnabled } from "@/lib/useMotionEnabled";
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
      const fill = root.current.querySelector<HTMLElement>(".tn-svc-fill")!;
      const stops = gsap.utils.toArray<HTMLElement>(".tn-svc li", root.current);
      stops.forEach((s) => (s.dataset.on = "0"));
      gsap.set(fill, { "--p": 0 });
      ScrollTrigger.create({
        trigger: root.current.querySelector(".tn-svc-wrap"),
        start: "top 78%",
        end: "bottom 62%",
        scrub: 0.5,
        onUpdate: (self) => {
          gsap.set(fill, { "--p": self.progress });
          stops.forEach((s, i) => {
            const on = self.progress >= (i + 0.2) / stops.length - 0.02 ? "1" : "0";
            if (s.dataset.on !== on) s.dataset.on = on;
          });
        },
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
        <span className="tn-svc-bar" aria-hidden="true" />
        <span className="tn-svc-fill" aria-hidden="true" />
        <ol className="tn-svc" aria-label={t("stepsLabel")}>
          {STEPS.map((key, i) => (
            <li key={key} data-on="1">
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
