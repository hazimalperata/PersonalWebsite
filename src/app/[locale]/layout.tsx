import "../globals.css";
import "@/components/transit/transit.css";
import { NextIntlClientProvider, hasLocale } from "next-intl";
import { setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import { routing } from "@/i18n/routing";
import { cn } from "@/lib/cn";
import { getNetwork } from "@/lib/network";
import { siteUrl } from "@/lib/site";
import { Analytics } from "@vercel/analytics/next";
import { SkipLink } from "@/components/layout/SkipLink";
import { Header } from "@/components/layout/Header";
import { Footer } from "@/components/layout/Footer";
import { MapOverlayProvider } from "@/components/transit/MapOverlay";
import { NetworkProvider } from "@/components/transit/NetworkProvider";
import { flexFont, martianFont } from "../fonts";
import type { Metadata } from "next";

export const metadata: Metadata = { metadataBase: new URL(siteUrl) };

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

export default async function RootLayout({ children, params }: LayoutProps<"/[locale]">) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);
  const network = await getNetwork(locale);
  return (
    <html lang={locale} className={cn(flexFont.variable, martianFont.variable)}>
      <body className="min-h-dvh bg-bg text-fg">
        <NextIntlClientProvider>
          <NetworkProvider network={network}>
            <MapOverlayProvider>
              <SkipLink />
              <Header />
              <main id="content">{children}</main>
              <Footer />
            </MapOverlayProvider>
          </NetworkProvider>
        </NextIntlClientProvider>
        <Analytics />
      </body>
    </html>
  );
}
