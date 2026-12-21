import "./globals.css";
import "@/components/transit/transit.css";
import "./not-found.css";
import { NextIntlClientProvider } from "next-intl";
import { getTranslations, getLocale } from "next-intl/server";
import { cn } from "@/lib/cn";
import type { Metadata } from "next";
import { lineDefs } from "@/data/lines";
import { Container } from "@/components/ui/Container";
import { Footer } from "@/components/layout/Footer";
import { Header } from "@/components/layout/Header";
import { SkipLink } from "@/components/layout/SkipLink";
import { MapOverlayProvider } from "@/components/transit/MapOverlay";
import { NetworkProvider } from "@/components/transit/NetworkProvider";
import { NotFoundMap } from "@/components/work/NotFoundMap";
import type { AppLocale } from "@/i18n/routing";
import { getNetwork } from "@/lib/network";
import { flexFont, martianFont } from "./fonts";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("notFound");
  return { title: `${t("title")} · Hazim Alper Ata` };
}

// Server-rendered 404 for every unmatched URL. The root layout sits under a dynamic [locale] segment, so Next cannot
// compose one from layout + not-found: this page carries its own header, map and footer. The HTML is complete without
// script (the map is made of links); script only draws it.
export default async function GlobalNotFound() {
  const locale = (await getLocale()) as AppLocale;
  const t = await getTranslations("notFound");
  const network = await getNetwork(locale);
  return (
    <html lang={locale} className={cn(flexFont.variable, martianFont.variable)}>
      <body className="min-h-dvh bg-bg text-fg">
        <NextIntlClientProvider>
          <NetworkProvider network={network}>
            <MapOverlayProvider>
              <SkipLink />
              <Header />
              <main id="content" className="nf-page">
                <header className="nf-sign">
                  <Container className="nf-sign-in">
                    <h1 className="nf-title tn-disp">{t("title")}</h1>
                    <p className="nf-lead">{t("lead")}</p>
                    <a href={locale === "en" ? "/" : `/${locale}`} className="nf-home">
                      {t("home")}
                    </a>
                  </Container>
                  <div className="nf-lines" aria-hidden="true">
                    {lineDefs.map((l) => (
                      <i key={l.id} style={{ background: l.color }} />
                    ))}
                  </div>
                </header>
                <Container className="nf-body">
                  <NotFoundMap />
                </Container>
              </main>
              <Footer />
            </MapOverlayProvider>
          </NetworkProvider>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
