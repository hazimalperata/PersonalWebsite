import type { CSSProperties } from "react";
import { getTranslations } from "next-intl/server";
import { INK } from "@/data/lines";
import { Link } from "@/i18n/navigation";
import { Container } from "@/components/ui/Container";
import type { ProjectMeta } from "@/lib/content";
import type { StationRef } from "@/components/transit/NetworkProvider";
import { LineStrip } from "./LineStrip";
import { LineTone } from "./LineTone";

/**
 * The sign that opens a station page: the line colour band with the roundel and the line name, the station name as
 * the page's only h1, and the strip of the whole line. `where` is null for a project that sits on no line: the
 * sign is then ink and has no strip.
 */
export async function StationSign({ meta, where }: { meta: ProjectMeta; where: StationRef | null }) {
  const t = await getTranslations("project");
  // Only text that comes from the EN content file is marked English; the labels around it follow the page locale.
  const en = meta.fallback ? "en" : undefined;
  const color = where?.line.color ?? INK;
  const on = where?.line.on ?? "#FFFFFF";
  const style = { "--lc": color, "--lcon": on } as CSSProperties;

  return (
    <header
      className="st-sign"
      style={style}
      data-line={where?.line.id ?? "none"}
      data-casing={where?.line.casing ? "1" : undefined}
    >
      {where ? (
        <>
          <style>{`:root{--line:${color}}`}</style>
          <LineTone color={color} />
        </>
      ) : null}
      <div className="st-band">
        <Container className="st-band-in">
          <Link href="/#work" className="st-back tn-mono">
            <span aria-hidden="true">←</span> {t("back")}
          </Link>
          <div className="st-kicker tn-mono">
            {where ? (
              <>
                <span className="tn-rdl st-rdl" aria-hidden="true">
                  {where.line.n}
                </span>
                <span className="st-line-name">{where.line.name}</span>
                <span className="st-pos" aria-hidden="true">
                  {String(where.at + 1).padStart(2, "0")} / {String(where.line.stations.length).padStart(2, "0")}
                </span>
              </>
            ) : (
              <span className="st-line-name">{t("noLine")}</span>
            )}
          </div>
          <div className="st-head">
            <h1
              lang={en}
              className="st-title tn-disp"
              data-len={meta.title.length > 26 ? "long" : meta.title.length > 15 ? "mid" : undefined}
            >
              {meta.title}
            </h1>
            <p lang={en} className="st-sum">
              {meta.summary}
            </p>
          </div>
        </Container>
      </div>
      {where ? (
        <Container className="st-lede">
          <LineStrip at={where} />
        </Container>
      ) : null}
    </header>
  );
}
