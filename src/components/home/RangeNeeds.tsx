"use client";

import { useTranslations } from "next-intl";
import { lineAnchor } from "@/components/transit/href";
import { useNetwork } from "@/components/transit/NetworkProvider";
import { rideApi } from "./rideState";
import { lineVars, Roundel } from "./StationPanel";

/**
 * The seven lines in the visitor's own words: "a mobile app", "a website", "an admin panel"... Each one is a link to
 * its line; the line name is only the small label. With the pinned ride mounted it jumps the ride, otherwise it is a
 * plain anchor to the line's section.
 */
export function RangeNeeds() {
  const t = useTranslations("home.range");
  const network = useNetwork();
  return (
    <ul className="tn-needs" aria-label={t("needs")}>
      {network.lines.map((line) => (
        <li key={line.id} style={lineVars(line)} data-casing={line.casing ? "1" : undefined}>
          <a
            href={`#${lineAnchor(line.id)}`}
            onClick={(e) => {
              if (!rideApi.goToLine) return;
              e.preventDefault();
              rideApi.goToLine(line.id);
            }}
          >
            <span className="tn-need">{line.need}</span>
            <span className="tn-need-line tn-mono">
              <Roundel line={line} size={20} />
              {line.name}
            </span>
          </a>
        </li>
      ))}
    </ul>
  );
}
