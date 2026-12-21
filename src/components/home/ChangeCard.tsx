"use client";

import { useTranslations } from "next-intl";
import type { Line } from "@/lib/network";
import { lineVars, Roundel } from "./StationPanel";

/**
 * What the stage shows while the train is on its way from one line to the next: the next line, in its colour,
 * and the first station it will reach. The station that was on the stage belongs to the line that has just ended.
 */
export function ChangeCard({ line, first }: { line: Line; first: string }) {
  const t = useTranslations("home.change");
  return (
    <div className="tn-change" data-line={line.id} style={lineVars(line)} data-casing={line.casing ? "1" : undefined}>
      <p className="tn-change-kick tn-mono">{t("eyebrow")}</p>
      <div className="tn-change-main">
        <Roundel line={line} size={96} />
        <div>
          <p className="tn-change-need tn-mono">{t("need", { need: line.need })}</p>
          <p className="tn-change-name tn-disp">{line.name}</p>
          <p className="tn-change-blurb">{line.blurb}</p>
        </div>
      </div>
      <div className="tn-change-foot">
        <span className="tn-change-rail" aria-hidden="true">
          {line.stations.map((s) => (
            <i key={s.slug} />
          ))}
        </span>
        <p className="tn-change-first">
          <span className="tn-mono">{t("first")}</span> <strong>{first}</strong>
        </p>
      </div>
    </div>
  );
}
