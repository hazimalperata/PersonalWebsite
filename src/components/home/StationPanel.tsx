"use client";

import { ArrowUpRight } from "lucide-react";
import { useTranslations } from "next-intl";
import type { CSSProperties, ReactNode } from "react";
import { WorkMedia } from "@/components/transit/WorkMedia";
import { stationAnchor } from "@/components/transit/href";
import type { StationRef } from "@/components/transit/NetworkProvider";
import { NewTabHint } from "@/components/ui/NewTabHint";
import { Link } from "@/i18n/navigation";
import type { Line } from "@/lib/network";

type Vars = CSSProperties & Record<`--${string}`, string>;

export const lineVars = (line: Pick<Line, "color" | "on">): Vars => ({ "--lc": line.color, "--lcon": line.on });

export function ExternalLink({ href, children, className }: { href: string; children: ReactNode; className?: string }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className={className}>
      {children}
      <NewTabHint />
    </a>
  );
}

/** The line's number in its colour, as on the map. Decorative: the line name always sits next to it. */
export function Roundel({ line, size = 24 }: { line: Pick<Line, "n" | "color" | "on" | "casing">; size?: number }) {
  return (
    <span
      className="tn-rdl"
      data-casing={line.casing ? "1" : undefined}
      style={{ ...lineVars(line), width: size, height: size, fontSize: size * 0.5 }}
      aria-hidden="true"
    >
      {line.n}
    </span>
  );
}

/** One station: media, title, summary, stack and links. The same content in the pinned ride and in the list. */
export function StationPanel({
  s,
  play = true,
  heading = "h3",
  idAttr = true,
}: {
  s: StationRef;
  play?: boolean;
  heading?: "h3" | "h4";
  idAttr?: boolean;
}) {
  const { station, line } = s;
  const t = useTranslations("home.panel");
  const p = useTranslations("project");
  const m = useTranslations("transit.map");
  const H = heading;
  const lang = station.fallback ? "en" : undefined;
  return (
    <article
      className="tn-panel"
      id={idAttr ? stationAnchor(station.slug) : undefined}
      data-line={line.id}
      data-slug={station.slug}
      style={lineVars(line)}
      aria-label={m("stationLabel", { line: line.name, station: station.title })}
    >
      <WorkMedia station={station} line={line} play={play} priority={s.global === 0} />
      <div className="tn-panel-text">
        <div className="tn-panel-main">
          <p className="tn-panel-kick tn-mono">
            <Roundel line={line} size={22} />
            <span>{line.name}</span>
            <span className="tn-sep" aria-hidden="true" />
            <span>{p(`kind.${station.kind}`)}</span>
            <span className="tn-sep" aria-hidden="true" />
            <span>{p(station.status)}</span>
          </p>
          <H className="tn-disp tn-panel-title" lang={lang}>
            {station.title}
          </H>
          <p className="tn-panel-sum" lang={lang}>
            {station.summary}
          </p>
        </div>
        <div className="tn-panel-side">
          <dl className="tn-meta">
            <div>
              <dt className="tn-mono">{p("role")}</dt>
              <dd lang={lang}>{station.role}</dd>
            </div>
            <div>
              <dt className="tn-mono">{t("year")}</dt>
              <dd>{station.year}</dd>
            </div>
            <div>
              <dt className="tn-mono">{t("on")}</dt>
              <dd>{station.platforms.join(" · ")}</dd>
            </div>
          </dl>
          <ul className="tn-chips" aria-label={p("stack")}>
            {station.stack.map((x) => (
              <li key={x}>{x}</li>
            ))}
          </ul>
          <div className="tn-links">
            <Link className="tn-pill" data-solid="1" href={station.href}>
              {t("caseStudy")} <ArrowUpRight aria-hidden="true" />
            </Link>
            {station.links.map((l) => (
              <ExternalLink key={l.href} href={l.href} className="tn-pill">
                {l.kind === "visit" ? p("link") : p(`stores.${l.kind}`)} <ArrowUpRight aria-hidden="true" />
              </ExternalLink>
            ))}
          </div>
        </div>
      </div>
    </article>
  );
}
