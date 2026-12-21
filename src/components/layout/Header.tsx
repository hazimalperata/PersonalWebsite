"use client";

import { useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import { Link, usePathname } from "@/i18n/navigation";
import { MapButton } from "@/components/transit/MapOverlay";
import { LogoMark } from "@/components/ui/LogoMark";
import { LocaleSwitch } from "./LocaleSwitch";

const sections = ["range", "work", "about", "ai", "contact"] as const;

/**
 * The one header of every page: name, section links, gallery, language and the "Map" button. On the home page the
 * hero is the map, so the button appears once the hero has scrolled away; elsewhere it is always there.
 */
export function Header() {
  const t = useTranslations("nav");
  const chrome = useTranslations("transit.chrome");
  const a11y = useTranslations("a11y");
  const pathname = usePathname();
  const onHome = pathname === "/";
  const [heroInView, setHeroInView] = useState(true);
  const [open, setOpen] = useState(false);
  const toggle = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!onHome) return;
    const hero = document.getElementById("top");
    if (!hero) return;
    const io = new IntersectionObserver(([e]) => setHeroInView(e.isIntersecting), { rootMargin: "-55% 0px 0px 0px" });
    io.observe(hero);
    return () => io.disconnect();
  }, [onHome]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        toggle.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  const close = () => setOpen(false);
  const label = (key: (typeof sections)[number]) => (key === "range" ? chrome("range") : t(key));
  const sectionLink = (key: (typeof sections)[number], className: string) =>
    onHome ? (
      <a key={key} href={`#${key}`} className={className} onClick={close}>
        {label(key)}
      </a>
    ) : (
      <Link key={key} href={`/#${key}`} className={className} onClick={close}>
        {label(key)}
      </Link>
    );
  const onGallery = pathname === "/gallery";

  return (
    <header className="tn-hdr">
      <Link href="/" className="tn-brand" onClick={close}>
        <LogoMark className="tn-mark" />
        <span>{t("name")}</span>
      </Link>

      <nav className="tn-nav" aria-label={a11y("mainNav")}>
        {sections.map((key) => sectionLink(key, "tn-navlink tn-mono"))}
        <Link href="/gallery" className="tn-navlink tn-mono" aria-current={onGallery ? "page" : undefined}>
          {t("gallery")}
        </Link>
      </nav>

      <div className="tn-actions">
        <LocaleSwitch />
        <MapButton show={!onHome || !heroInView} />
        <button
          ref={toggle}
          type="button"
          className="tn-burger"
          aria-expanded={open}
          aria-controls="mobile-menu"
          aria-label={open ? t("closeMenu") : t("menu")}
          onClick={() => setOpen((v) => !v)}
        >
          <span aria-hidden="true">
            <i />
            <i />
          </span>
        </button>
      </div>

      <nav id="mobile-menu" className="tn-mmenu" aria-label={a11y("mainNav")} hidden={!open}>
        {sections.map((key) => sectionLink(key, ""))}
        <Link href="/gallery" onClick={close}>
          {t("gallery")}
        </Link>
      </nav>
    </header>
  );
}
