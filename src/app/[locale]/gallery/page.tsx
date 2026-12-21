import type { Metadata } from "next";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import { Gallery } from "@/components/gallery/Gallery";
import { Container } from "@/components/ui/Container";
import { lineDefs } from "@/data/lines";
import "@/components/gallery/gallery.css";
import { routing } from "@/i18n/routing";

const languages = { en: "/gallery", tr: "/tr/gallery", "x-default": "/gallery" };

export async function generateMetadata({ params }: PageProps<"/[locale]/gallery">): Promise<Metadata> {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  const t = await getTranslations({ locale, namespace: "gallery" });
  const canonical = locale === "tr" ? "/tr/gallery" : "/gallery";
  return {
    title: t("metaTitle"),
    description: t("metaDescription"),
    alternates: { canonical, languages },
    openGraph: {
      title: t("metaTitle"),
      description: t("metaDescription"),
      url: canonical,
      type: "website",
      locale: locale === "tr" ? "tr_TR" : "en_US",
      images: [{ url: "/images/og/card.png", width: 1200, height: 630 }],
    },
    twitter: { card: "summary_large_image" },
  };
}

export default async function GalleryPage({ params }: PageProps<"/[locale]/gallery">) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);
  const t = await getTranslations({ locale, namespace: "gallery" });
  return (
    <article className="gl-page">
      <header className="gl-sign">
        <Container className="gl-sign-in">
          <h1 className="gl-title tn-disp">{t("title")}</h1>
          <p className="gl-intro">{t("intro")}</p>
        </Container>
        <div className="gl-lines" aria-hidden="true">
          {lineDefs.map((l) => (
            <i key={l.id} style={{ background: l.color }} />
          ))}
        </div>
      </header>
      <Container className="gl-body">
        <Gallery />
      </Container>
    </article>
  );
}
