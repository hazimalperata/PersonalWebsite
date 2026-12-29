import type { Metadata } from "next";
import { hasLocale } from "next-intl";
import { setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import type { CSSProperties } from "react";
import "@/components/work/station.css";
import { Container } from "@/components/ui/Container";
import { MdxContent } from "@/components/mdx/mdx-components";
import { NextStop } from "@/components/work/NextStop";
import { ProjectCta } from "@/components/work/ProjectCta";
import { StationFacts } from "@/components/work/StationFacts";
import { StationSign } from "@/components/work/StationSign";
import { CoverStage, StationStage } from "@/components/work/StationStage";
import { locate } from "@/components/work/stops";
import { INK } from "@/data/lines";
import { routing } from "@/i18n/routing";
import { getProject, getProjectSlugs } from "@/lib/content";
import { getNetwork } from "@/lib/network";

// Unknown slugs are unmatched URLs: they get the server-rendered global 404.
export const dynamicParams = false;

export async function generateStaticParams() {
  const slugs = await getProjectSlugs();
  return routing.locales.flatMap((locale) => slugs.map((slug) => ({ locale, slug })));
}

export async function generateMetadata({ params }: PageProps<"/[locale]/work/[slug]">): Promise<Metadata> {
  const { locale, slug } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  const p = await getProject(slug, locale);
  if (!p) notFound();
  const { meta } = p;
  const where = locate(await getNetwork(locale), slug);
  const title = `${meta.title} · Hazim Alper Ata`;
  // A TR URL without a TR file serves the English text: point search engines at the EN page.
  const canonical = locale === "tr" && !meta.fallback ? `/tr/work/${slug}` : `/work/${slug}`;
  const hasTr = locale === "tr" ? !meta.fallback : (await getProject(slug, "tr"))?.meta.fallback === false;
  return {
    title,
    description: meta.summary,
    openGraph: {
      type: "article",
      title,
      description: meta.summary,
      url: canonical,
      images: [`/api/og/generate?title=${encodeURIComponent(meta.title)}${where ? `&line=${where.line.id}` : ""}`],
    },
    alternates: {
      canonical,
      languages: {
        en: `/work/${slug}`,
        ...(hasTr ? { tr: `/tr/work/${slug}` } : {}),
        "x-default": `/work/${slug}`,
      },
    },
  };
}

export default async function ProjectPage({ params }: PageProps<"/[locale]/work/[slug]">) {
  const { locale, slug } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);
  const p = await getProject(slug, locale);
  if (!p) notFound();
  const where = locate(await getNetwork(locale), slug);

  return (
    <article
      className="st-page"
      style={{ "--lc": where?.line.color ?? INK, "--lcon": where?.line.on ?? "#FFFFFF" } as CSSProperties}
      data-casing={where?.line.casing ? "1" : undefined}
    >
      <StationSign meta={p.meta} where={where} />
      <section className="st-lead">
        <Container className="st-lead-grid">
          {where ? <StationStage station={where.station} line={where.line} body={p.content} /> : <CoverStage meta={p.meta} />}
          <StationFacts meta={p.meta} />
          {/* in the same grid as the facts, so they stay beside the text down to its end */}
          <div className="st-body prose prose-lg" lang={p.meta.fallback ? "en" : undefined}>
            <MdxContent source={p.content} locale={locale} />
          </div>
        </Container>
      </section>
      {where ? <ProjectCta title={p.meta.title} /> : null}
      <NextStop stop={where} />
    </article>
  );
}
