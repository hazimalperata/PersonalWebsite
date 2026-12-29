"use client";

import { useLocale, useTranslations } from "next-intl";
import { useRef } from "react";
import { profile, type ExperienceItem, type ExperienceWork } from "@/data/profile";
import { gsap, useGSAP } from "@/components/transit/gsap";
import { findStation, useNetwork } from "@/components/transit/NetworkProvider";
import { Link } from "@/i18n/navigation";
import { useMotionEnabled } from "@/lib/useMotionEnabled";
import { lineVars, Roundel } from "./StationPanel";

/** One piece of work: a station carries its line's roundel and links to its page, anything else is plain text. */
function Work({ w, locale }: { w: ExperienceWork; locale: "en" | "tr" }) {
  const network = useNetwork();
  const s = "slug" in w ? findStation(network, w.slug) : null;
  return (
    <li>
      {s ? <Roundel line={s.line} size={20} /> : <span className="tn-exp-w-dot" aria-hidden="true" />}
      <div>
        <h5 className="tn-exp-w-n">{s ? <Link href={s.station.href}>{s.station.title}</Link> : "name" in w ? w.name[locale] : null}</h5>
        <p className="tn-exp-l">{w.text[locale]}</p>
      </div>
    </li>
  );
}

/** "The legend": what each line is built with, and where the work was done. Experience comes from the profile data. */
export function Legend() {
  const t = useTranslations("home.legend");
  const x = useTranslations("home.experience");
  const locale = useLocale() === "tr" ? "tr" : "en";
  const network = useNetwork();
  const root = useRef<HTMLElement>(null);
  const motion = useMotionEnabled();

  useGSAP(
    () => {
      if (!motion || !root.current) return;
      const fill = root.current.querySelector<HTMLElement>(".tn-exp-fill")!;
      gsap.set(fill, { "--p": 0 });
      gsap.to(fill, {
        "--p": 1,
        ease: "none",
        scrollTrigger: { trigger: root.current.querySelector(".tn-exp-wrap"), start: "top 70%", end: "bottom 60%", scrub: 0.5 },
      });
    },
    { scope: root, dependencies: [motion] },
  );

  const years = (from: string, to: string | null) => {
    const a = from.slice(0, 4);
    const b = to ? to.slice(0, 4) : x("present");
    return a === b ? a : `${a} – ${b}`;
  };

  return (
    <section id="about" ref={root} className="tn-sec tn-legend" aria-labelledby="about-h">
      <div className="tn-sec-head">
        <p className="tn-mono tn-kick">03 · {t("kick")}</p>
        <h2 id="about-h" className="tn-disp tn-h2">
          {t("title")}
        </h2>
      </div>
      <div className="tn-legend-grid">
        <div className="tn-legend-lines">
          <h3 className="tn-mono tn-sub-h">{t("capabilities")}</h3>
          <ul className="tn-keys">
            {network.lines.map((l) => (
              <li key={l.id} style={lineVars(l)}>
                <Roundel line={l} size={28} />
                <div>
                  <p className="tn-key-n">{l.name}</p>
                  <p className="tn-key-s">{l.stack.join(" · ")}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>
        <div>
          <h3 className="tn-mono tn-sub-h">{x("tag")}</h3>
          <div className="tn-exp-wrap">
            <span className="tn-exp-bar" aria-hidden="true" />
            <span className="tn-exp-fill" aria-hidden="true" />
            <ol className="tn-exp">
              {profile.experience.map((e: ExperienceItem) => (
                <li key={`${e.company}-${e.from}`}>
                  <span className="tn-exp-dot" aria-hidden="true" />
                  <p className="tn-mono tn-exp-y">{years(e.from, e.to)}</p>
                  <h4 className="tn-disp tn-exp-c">{e.company}</h4>
                  {e.about ? <p className="tn-exp-about">{e.about[locale]}</p> : null}
                  <p className="tn-exp-r">{e.role[locale]}</p>
                  <p className="tn-exp-l">{e.points[0][locale]}</p>
                  {e.work ? (
                    <ul className="tn-exp-w">
                      {e.work.map((w) => (
                        <Work key={"slug" in w ? w.slug : w.name.en} w={w} locale={locale} />
                      ))}
                    </ul>
                  ) : null}
                </li>
              ))}
            </ol>
          </div>
        </div>
      </div>
    </section>
  );
}
