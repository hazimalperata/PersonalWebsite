import type { CSSProperties } from "react";
import { ArrowUpRight } from "lucide-react";
import { getTranslations } from "next-intl/server";
import type { ProjectMeta } from "@/lib/content";

const idx = (i: number) => ({ "--i": i }) as CSSProperties;

/** Facts panel: kind, year, platforms, role, status, stack and the store and live links. */
export async function StationFacts({ meta }: { meta: ProjectMeta }) {
  const t = await getTranslations("project");
  const a11y = await getTranslations("a11y");
  // Only text that comes from the EN content file is marked English; the labels around it follow the page locale.
  const en = meta.fallback ? "en" : undefined;
  const storeHrefs = new Set(meta.storeLinks.map((s) => s.href));
  const visit = meta.link && !storeHrefs.has(meta.link) ? meta.link : null;
  const links = [
    ...meta.storeLinks.map((s) => ({
      href: s.href,
      label: t(`stores.${s.store}`),
    })),
    ...(visit ? [{ href: visit, label: t("link") }] : []),
  ];

  return (
    <section className="st-facts" aria-label={t("facts")}>
      <dl className="st-meta">
        <div style={idx(0)}>
          <dt className="tn-mono">{t("type")}</dt>
          <dd>{t(`kind.${meta.kind}`)}</dd>
        </div>
        <div style={idx(1)}>
          <dt className="tn-mono">{t("year")}</dt>
          <dd>{meta.year}</dd>
        </div>
        {meta.platforms.length > 0 ? (
          <div style={idx(2)}>
            <dt className="tn-mono">{t("platforms")}</dt>
            <dd>{meta.platforms.join(" · ")}</dd>
          </div>
        ) : null}
        <div style={idx(3)}>
          <dt className="tn-mono">{t("status")}</dt>
          <dd>{t(meta.status)}</dd>
        </div>
        <div className="st-meta-wide" style={idx(4)}>
          <dt className="tn-mono">{t("role")}</dt>
          <dd lang={en}>{meta.role}</dd>
        </div>
      </dl>
      {meta.stack.length > 0 ? (
        <div className="st-stack" style={idx(5)}>
          <h2 className="tn-mono st-h">{t("stack")}</h2>
          <ul lang={en}>
            {meta.stack.map((s) => (
              <li key={s}>{s}</li>
            ))}
          </ul>
        </div>
      ) : null}
      {links.length > 0 ? (
        <ul className="st-links" aria-label={t("links")} style={idx(6)}>
          {links.map((l) => (
            <li key={l.href}>
              <a className="st-pill" href={l.href} target="_blank" rel="noopener noreferrer">
                {l.label}
                <ArrowUpRight aria-hidden="true" />
                <span className="sr-only"> ({a11y("externalLink")})</span>
              </a>
            </li>
          ))}
        </ul>
      ) : null}
      {meta.fallback ? <p className="st-note">{t("englishOnly")}</p> : null}
    </section>
  );
}
