import type { CSSProperties } from "react";
import { getTranslations } from "next-intl/server";
import { INK } from "@/data/lines";
import { Link } from "@/i18n/navigation";
import type { StationRef } from "@/components/transit/NetworkProvider";

/**
 * The whole line as a strip: every station is a dot, the current one is marked, the others are links.
 * The line and the dots draw themselves with CSS on load (see station.css); with reduced motion it is simply there.
 * Horizontal on wide screens, vertical on phones: both are in the markup, CSS shows one.
 */
export async function LineStrip({ at }: { at: StationRef }) {
  const t = await getTranslations("transit.map");
  const { line, station: here } = at;
  const stops = line.stations;
  const n = stops.length;
  const casing = line.casing;
  return (
    <nav className="st-strip" aria-label={t("lineLabel", { line: line.name })} style={{ "--n": n } as CSSProperties}>
      <svg className="st-strip-h" viewBox="0 0 1000 24" preserveAspectRatio="none" aria-hidden="true" focusable="false">
        {casing ? (
          <path className="st-draw" pathLength="1" d="M0 12H1000" stroke={INK} strokeWidth="17" fill="none" />
        ) : null}
        <path className="st-draw" pathLength="1" d="M0 12H1000" stroke={line.color} strokeWidth="14" fill="none" />
      </svg>
      <svg className="st-strip-v" viewBox="0 0 24 1000" preserveAspectRatio="none" aria-hidden="true" focusable="false">
        {casing ? (
          <path className="st-draw" pathLength="1" d="M12 0V1000" stroke={INK} strokeWidth="17" fill="none" />
        ) : null}
        <path className="st-draw" pathLength="1" d="M12 0V1000" stroke={line.color} strokeWidth="14" fill="none" />
      </svg>
      <ol>
        {stops.map((s, i) => {
          const current = s.slug === here.slug;
          return (
            <li
              key={s.slug}
              className="st-stop"
              data-current={current ? "1" : undefined}
              style={{ "--p": n > 1 ? i / (n - 1) : 0 } as CSSProperties}
            >
              <span className="st-dot" aria-hidden="true" />
              {current ? (
                <span className="st-lbl" aria-current="page">
                  {s.short}
                </span>
              ) : (
                <Link className="st-lbl" href={s.href}>
                  {s.short}
                </Link>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
