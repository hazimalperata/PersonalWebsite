"use client";

import { ArrowUpRight } from "lucide-react";
import Image from "next/image";
import { useTranslations } from "next-intl";
import { useRef } from "react";
import { gsap, ScrollTrigger, useGSAP } from "@/components/transit/gsap";
import { useNetwork, useStations, type StationRef } from "@/components/transit/NetworkProvider";
import { Link } from "@/i18n/navigation";
import { useMotionEnabled } from "@/lib/useMotionEnabled";
import { useLastLine } from "./rideState";
import { ExternalLink, lineVars, Roundel } from "./StationPanel";
import "./sections.css";

/**
 * A small picture of the work (poster or first screen) on a tinted tile with a hairline, so a light website reads on
 * paper. Work with no picture gets a tile in the line colour.
 */
function Thumb({ s }: { s: StationRef }) {
  const src = s.station.clip?.poster ?? s.station.images[0]?.src;
  return (
    <span className="tn-thumb" aria-hidden="true">
      {src ? (
        <span className="tn-thumb-in">
          <Image src={src} alt="" fill sizes="96px" className="tn-thumb-img" data-store={s.station.storeArt ? "1" : undefined} />
        </span>
      ) : (
        <span className="tn-thumb-tile">{s.line.n}</span>
      )}
    </span>
  );
}

export function Timetable() {
  const t = useTranslations("home.table");
  const p = useTranslations("project");
  const network = useNetwork();
  const stations = useStations();
  const root = useRef<HTMLElement>(null);
  const motion = useMotionEnabled();
  const last = useLastLine();
  const lastName = network.lines.find((l) => l.id === last)?.name;

  useGSAP(
    () => {
      if (!motion || !root.current) return;
      const rows = gsap.utils.toArray<HTMLElement>(".tn-row:not(.tn-row-h)", root.current);
      gsap.set(rows, { opacity: 0, y: 18 });
      ScrollTrigger.batch(rows, {
        start: "top 92%",
        once: true,
        onEnter: (batch) => gsap.to(batch, { opacity: 1, y: 0, duration: 0.55, stagger: 0.05, ease: "power3.out" }),
      });
    },
    { scope: root, dependencies: [motion] },
  );

  return (
    <section id="work" ref={root} className="tn-sec tn-work" aria-labelledby="work-h">
      <div className="tn-sec-head">
        <p className="tn-mono tn-kick">02 · {t("kick")}</p>
        <h2 id="work-h" className="tn-disp tn-h2">
          {t("title")}
        </h2>
        <p className="tn-sec-sub">
          {t("sub")} {lastName ? t("ridden", { line: lastName }) : t("riddenNone")}
        </p>
      </div>
      <div className="tn-table" role="table" aria-label={t("title")}>
        <div className="tn-row tn-row-h tn-mono" role="row">
          <span role="columnheader">{t("col.line")}</span>
          <span role="columnheader">{t("col.station")}</span>
          <span role="columnheader">{t("col.kind")}</span>
          <span role="columnheader">{t("col.year")}</span>
          <span role="columnheader">{t("col.status")}</span>
          <span role="columnheader">{t("col.links")}</span>
        </div>
        {stations.map((s) => {
          const words = s.station.title.split(" ");
          const lang = s.station.fallback ? "en" : undefined;
          return (
            <div key={s.station.slug} className="tn-row" role="row" data-ridden={s.line.id === last ? "1" : undefined} style={lineVars(s.line)}>
              <span role="cell" className="tn-c-line">
                <Roundel line={s.line} size={24} />
                <span className="tn-mono">{s.line.name}</span>
              </span>
              <span role="cell" className="tn-c-title">
                <Thumb s={s} />
                <span className="tn-c-text">
                  <Link href={s.station.href} lang={lang}>
                    {words.slice(0, -1).join(" ")}{" "}
                    <span className="tn-nw">
                      {words[words.length - 1]}
                      <ArrowUpRight aria-hidden="true" />
                    </span>
                  </Link>
                  <span className="tn-c-role" lang={lang}>
                    {s.station.role}
                  </span>
                </span>
              </span>
              <span role="cell" className="tn-c-kind">
                <i className="tn-mono tn-mobile-l">{t("col.kind")}</i>
                {p(`kind.${s.station.kind}`)}
              </span>
              <span role="cell" className="tn-c-year">
                <i className="tn-mono tn-mobile-l">{t("col.year")}</i>
                {s.station.year}
              </span>
              <span role="cell" className="tn-c-status">
                <i className="tn-mono tn-mobile-l">{t("col.status")}</i>
                <b className="tn-status" data-live={s.station.status === "completed" ? "1" : "0"}>
                  {p(s.station.status)}
                </b>
              </span>
              <span role="cell" className="tn-c-links">
                {s.station.links.length ? (
                  s.station.links.map((l) => (
                    <ExternalLink key={l.href} href={l.href} className="tn-minilink">
                      {l.kind === "visit" ? p("link") : p(`stores.${l.kind}`)}
                    </ExternalLink>
                  ))
                ) : (
                  <span className="tn-none" aria-label={t("noLink")}>
                    —
                  </span>
                )}
              </span>
            </div>
          );
        })}
      </div>
    </section>
  );
}
