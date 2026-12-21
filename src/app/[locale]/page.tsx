import type { Metadata } from "next";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import { AiLine } from "@/components/home/AiLine";
import { Contact } from "@/components/home/Contact";
import { Hero } from "@/components/home/Hero";
import { Legend } from "@/components/home/Legend";
import { Range } from "@/components/home/Range";
import { Timetable } from "@/components/home/Timetable";
import { profile } from "@/data/profile";
import { routing } from "@/i18n/routing";
import { getProjects } from "@/lib/content";
import { getProofFacts } from "@/lib/proof";

export async function generateMetadata({ params }: PageProps<"/[locale]">): Promise<Metadata> {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  const t = await getTranslations({ locale, namespace: "meta" });
  return {
    title: t("title"),
    description: t("description"),
    alternates: {
      canonical: locale === "tr" ? "/tr" : "/",
      languages: { en: "/", tr: "/tr", "x-default": "/" },
    },
    openGraph: {
      title: t("title"),
      description: t("description"),
      url: locale === "tr" ? "/tr" : "/",
      type: "website",
      locale: locale === "tr" ? "tr_TR" : "en_US",
      images: [{ url: "/images/og/card.png", width: 1200, height: 630 }],
    },
    twitter: { card: "summary_large_image" },
  };
}

export default async function Home({ params }: PageProps<"/[locale]">) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);

  const projects = await getProjects(locale);
  const facts = getProofFacts(
    projects,
    profile.experience.map((e) => e.from),
  );
  const appsLive = facts.find((f) => f.id === "apps")?.value ?? 0;

  return (
    <div>
      <Hero appsLive={appsLive} />
      <Range />
      <Timetable />
      <Legend />
      <AiLine />
      <Contact appsLive={appsLive} />
    </div>
  );
}
