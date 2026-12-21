"use client";

import { ArrowUpRight, Download, Mail } from "lucide-react";
import { useTranslations } from "next-intl";
import { useRef } from "react";
import { profile } from "@/data/profile";
import { gsap, useGSAP } from "@/components/transit/gsap";
import { useMotionEnabled } from "@/lib/useMotionEnabled";
import { ExternalLink } from "./StationPanel";
import { ContactMark } from "./ContactMark";

/** Contact: the line runs to its terminus. `appsLive` is counted from the content (`getProofFacts`), never typed in. */
export function Contact({ appsLive }: { appsLive: number }) {
  const t = useTranslations("home.contact");
  const root = useRef<HTMLElement>(null);
  const motion = useMotionEnabled();

  useGSAP(
    () => {
      if (!motion || !root.current) return;
      const line = root.current.querySelector<SVGPathElement>(".tn-end-line")!;
      const term = root.current.querySelector<HTMLElement>(".tn-end-term")!;
      gsap.set(line, { drawSVG: "0%" });
      gsap.set(term, { opacity: 0, y: 8 });
      const tl = gsap.timeline({ scrollTrigger: { trigger: root.current, start: "top 70%", once: true } });
      tl.to(line, { drawSVG: "100%", duration: 1.2, ease: "power2.inOut" });
      tl.to(term, { opacity: 1, y: 0, duration: 0.4, ease: "power3.out" }, "-=0.25");
    },
    { scope: root, dependencies: [motion] },
  );

  const since = (company: string) => profile.experience.find((e) => e.company === company)?.from.slice(0, 4) ?? "";
  const first = Math.min(...profile.experience.map((e) => Number(e.from.slice(0, 4))));
  const facts = [
    t("facts.available"),
    t("facts.apps", { count: appsLive }),
    t("facts.cto", { year: since("1likte") }),
    t("facts.shipping", { year: first }),
    t("facts.location"),
  ];

  return (
    <section id="contact" ref={root} className="tn-contact" aria-labelledby="contact-h">
      <ContactMark root={root} />
      <div className="tn-contact-in">
        <div className="tn-end" aria-hidden="true">
          <svg className="tn-end-svg" viewBox="0 0 100 40" preserveAspectRatio="none" focusable="false">
            <path className="tn-end-line" d="M0 20H100" fill="none" stroke="#e4002b" strokeWidth="10" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
          </svg>
          <span className="tn-end-term">
            <i />
          </span>
        </div>
        <p className="tn-mono tn-kick">05 · {t("tag")}</p>
        <h2 id="contact-h" className="tn-disp tn-h2 tn-contact-h">
          {t("heading")}
        </h2>
        <p className="tn-contact-sub">{t("sub")}</p>
        <p className="tn-contact-sub tn-contact-next">{t("next")}</p>
        <div className="tn-cta">
          <a className="tn-btn tn-btn-lg" data-inv="1" href={`mailto:${profile.email}`}>
            <Mail aria-hidden="true" /> {profile.email}
          </a>
          <a className="tn-btn tn-btn-lg" data-ghost-inv="1" href={profile.cv.en} download>
            <Download aria-hidden="true" /> {t("cv")}
          </a>
        </div>
        <ul className="tn-social" aria-label={t("elsewhere")}>
          {profile.social
            .filter((s) => s.icon !== "email")
            .map((s) => (
              <li key={s.name}>
                <ExternalLink href={s.href} className="tn-pill">
                  {s.name} <ArrowUpRight aria-hidden="true" />
                </ExternalLink>
              </li>
            ))}
        </ul>
        <ul className="tn-facts tn-facts-inv">
          {facts.map((f) => (
            <li key={f} className="tn-mono">
              {f}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
