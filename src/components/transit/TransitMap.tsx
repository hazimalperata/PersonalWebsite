"use client";

import { useLocale, useTranslations } from "next-intl";
import type { MouseEvent, ReactNode } from "react";
import { INK } from "@/data/lines";
import { localHref, lineAnchor } from "./href";
import { LAYOUTS, lineHeight, place, roundedPath, wrapLabel, type LayoutId, type LayoutSpec, type Place } from "./map";
import { useNetwork } from "./NetworkProvider";

function Lines({ lines, p, fs }: { lines: string[]; p: Place; fs: number }) {
  return (
    <>
      {lines.map((t, i) => (
        <tspan key={i} x={p.x} y={p.y + i * lineHeight(fs)}>
          {t}
          {i < lines.length - 1 ? " " : ""}
        </tspan>
      ))}
    </>
  );
}

export interface TransitMapProps {
  layout: LayoutId;
  /** Stations and line tags become links (the overlay). */
  interactive?: boolean;
  className?: string;
  label: string;
  onStation?: (e: MouseEvent, slug: string) => void;
  onLine?: (e: MouseEvent, id: string) => void;
  /** Drawn inside the camera group, on top (the train). */
  children?: ReactNode;
}

/**
 * The diagram: pure SVG from the coordinate file and the network. Lines (casing + colour), stations, line tags and
 * the hub. Classes are the hooks for motion: .tn-ln > .tn-lc/.tn-lp, .tn-stn, .tn-tag, .tn-hub.
 */
export function TransitMap({ layout, interactive = false, className, label, onStation, onLine, children }: TransitMapProps) {
  const L: LayoutSpec = LAYOUTS[layout];
  const [vx, vy, w, h] = L.vb;
  const network = useNetwork();
  const t = useTranslations("transit");
  const locale = useLocale();

  // A link's accessible name must contain the text people see (WCAG 2.5.3): the line number and tag text, and the
  // short station label (the tspans of a wrapped label are separated by a space for the same reason).
  return (
    <svg
      className={`tn-map ${className ?? ""}`}
      data-layout={layout}
      viewBox={`${vx} ${vy} ${w} ${h}`}
      role={interactive ? "group" : "img"}
      aria-label={label}
      focusable="false"
    >
      <g className="tn-cam">
        {network.lines.map((line) => {
          const spec = L.lines[line.id];
          if (!spec) return null;
          const d = roundedPath(spec.pts, L.corner);
          const tag = spec.tag;
          const tagLines = t(`lines.${line.id}.${layout === "wide" ? "tag" : "tagShort"}`).split("\n");
          const tp = place(tag.x, tag.y, tag.side, L.roundelR, tagLines.length, L.tagSize, 9);
          const tagInner = (
            <>
              <circle className="tn-roundel" cx={tag.x} cy={tag.y} r={L.roundelR} fill={line.color} stroke={line.casing ? INK : "none"} strokeWidth={1.5} />
              <text className="tn-roundel-n" x={tag.x} y={tag.y + L.roundelR * 0.38} textAnchor="middle" fill={line.on} fontSize={L.roundelR * 0.95}>
                {line.n}{" "}
              </text>
              <text className="tn-tagname" textAnchor={tp.anchor} fontSize={L.tagSize} fill={INK}>
                <Lines lines={tagLines} p={tp} fs={L.tagSize} />
              </text>
            </>
          );
          return (
            <g key={line.id} className="tn-ln" data-line={line.id} style={{ ["--lc" as string]: line.color }}>
              {line.casing ? (
                <path className="tn-lc" d={d} fill="none" stroke={INK} strokeWidth={L.lineWidth + 3} strokeLinecap="round" strokeLinejoin="round" />
              ) : null}
              <path className="tn-lp" d={d} fill="none" stroke={line.color} strokeWidth={L.lineWidth} strokeLinecap="round" strokeLinejoin="round" />
              {interactive ? (
                <a
                  className="tn-tag"
                  href={localHref(locale, `/#${lineAnchor(line.id)}`)}
                  aria-label={t("map.lineLabel", { line: `${line.n} ${tagLines.join(" ")}` })}
                  onClick={(e) => onLine?.(e, line.id)}
                >
                  <circle cx={tag.x} cy={tag.y} r={L.roundelR + 10} fill="transparent" />
                  {tagInner}
                </a>
              ) : (
                <g className="tn-tag">{tagInner}</g>
              )}
              {line.stations.map((station, i) => {
                const s = spec.stations[i];
                if (!s) return null;
                const lbl = wrapLabel(station.short, s.wrap ?? L.wrap);
                const p = place(s.x, s.y, s.side, L.stationR, lbl.length, L.fontSize, 9);
                const inner = (
                  <>
                    <circle className="tn-dot" cx={s.x} cy={s.y} r={L.stationR} fill="#fff" stroke={INK} strokeWidth={layout === "wide" ? 4 : 3} />
                    <text className="tn-lbl" textAnchor={p.anchor} fontSize={L.fontSize} fill={INK}>
                      <Lines lines={lbl} p={p} fs={L.fontSize} />
                    </text>
                  </>
                );
                return interactive ? (
                  <a
                    key={station.slug}
                    className="tn-stn"
                    data-slug={station.slug}
                    data-side={s.side}
                    href={localHref(locale, station.href)}
                    aria-label={t("map.stationLabel", { line: line.name, station: station.short })}
                    onClick={(e) => onStation?.(e, station.slug)}
                  >
                    <circle cx={s.x} cy={s.y} r={L.stationR + 11} fill="transparent" />
                    {inner}
                  </a>
                ) : (
                  <g key={station.slug} className="tn-stn" data-slug={station.slug} data-side={s.side}>
                    {inner}
                  </g>
                );
              })}
            </g>
          );
        })}
        <g className="tn-hub">
          <rect
            x={L.hub.x - L.hub.w / 2}
            y={L.hub.y - L.hub.h / 2}
            width={L.hub.w}
            height={L.hub.h}
            rx={L.hub.h / 2}
            fill="#fff"
            stroke={INK}
            strokeWidth={layout === "wide" ? 5 : 4}
          />
          <text className="tn-hubname" x={L.hub.x} y={L.hub.y + L.hubFont * 0.36} textAnchor="middle" fontSize={L.hubFont} fill={INK}>
            {t("map.hub")}
          </text>
        </g>
        {children}
      </g>
    </svg>
  );
}
