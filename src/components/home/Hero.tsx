"use client";

import { ArrowDown, Mail } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useRef } from "react";
import { INK } from "@/data/lines";
import { profile } from "@/data/profile";
import { fractionAlong, inverseInOut2, LAYOUTS } from "@/components/transit/map";
import { gsap, num, ScrollTrigger, useGSAP, visibleMap } from "@/components/transit/gsap";
import { useNetwork } from "@/components/transit/NetworkProvider";
import { TransitMap } from "@/components/transit/TransitMap";
import { useMotionEnabled } from "@/lib/useMotionEnabled";
import "./home.css";

/**
 * The hero: the headline, the short pitch and the map that draws itself, line by line, with one small train per line
 * shuttling between the hub and its terminus once the drawing is done.
 */
/** `appsLive` is counted from the content (`getProofFacts`), never typed in; without it that proof line is left out. */
export function Hero({ appsLive }: { appsLive?: number } = {}) {
  const t = useTranslations("home");
  const m = useTranslations("transit.map");
  const locale = useLocale() === "tr" ? "tr" : "en";
  const network = useNetwork();
  const root = useRef<HTMLElement>(null);
  const motion = useMotionEnabled();
  const title = t("hero.title");
  const words = t("hero.lead").split(" ");
  // what follows the phrase: closing punctuation stays on the phrase's line, a word (Turkish: the verb) gets its own line
  const after = t("hero.after");
  const afterInline = /^[.,!?…]*$/.test(after);
  // the proof a visitor needs before deciding to write, straight under the buttons (the same facts close the page)
  const ctoSince = profile.experience.find((e) => e.company === "1likte")?.from.slice(0, 4) ?? "";
  const proof = [
    ...(appsLive ? [t("contact.facts.apps", { count: appsLive })] : []),
    ...(ctoSince ? [t("contact.facts.cto", { year: ctoSince })] : []),
    t("contact.facts.available"),
  ];

  useGSAP(
    () => {
      if (!motion || !root.current) return;
      const svg = visibleMap(root.current);
      if (!svg) return;
      const layoutId = svg.dataset.layout as "wide" | "tall";
      const L = LAYOUTS[layoutId];
      const q = <T extends Element>(sel: string, ctx: ParentNode = svg) => Array.from(ctx.querySelectorAll<T>(sel));
      const wordEls = q<HTMLElement>(".tn-h1 .w > span", root.current);
      const copy = q<HTMLElement>("[data-in]", root.current);

      const hub = svg.querySelector<SVGGElement>(".tn-hub")!;
      gsap.set(hub, { opacity: 0 });
      gsap.set(q(".tn-lp, .tn-lc"), { drawSVG: "0%" });
      gsap.set(q(".tn-dot, .tn-lbl, .tn-tag"), { opacity: 0 });
      gsap.set(wordEls, { yPercent: 112 });
      gsap.set(copy, { opacity: 0, y: 18 });

      const lns = q<SVGGElement>(".tn-ln");
      const rot = root.current.querySelector<HTMLElement>(".tn-rot");
      const phrases = rot ? Array.from(rot.querySelectorAll<HTMLElement>(".tn-rp")) : [];
      const tl = gsap.timeline({ defaults: { ease: "power2.out" }, delay: 0.1 });
      tl.to(wordEls, { yPercent: 0, duration: 0.9, stagger: 0.06, ease: "power3.out" }, 0);
      tl.to(copy, { opacity: 1, y: 0, duration: 0.7, stagger: 0.08 }, 0.55);
      tl.fromTo(hub, { opacity: 0, scale: 0.92, svgOrigin: `${L.hub.x} ${L.hub.y}` }, { opacity: 1, scale: 1, duration: 0.55 }, 0.15);

      const DUR = 1.4;
      network.lines.forEach((line, i) => {
        const g = svg.querySelector<SVGGElement>(`.tn-ln[data-line="${line.id}"]`);
        const spec = L.lines[line.id];
        if (!g || !spec) return;
        const t0 = 0.7 + i * 0.08;
        tl.to(q(".tn-lp, .tn-lc", g), { drawSVG: "100%", duration: DUR, ease: "power2.inOut" }, t0);
        const tag = g.querySelector(".tn-tag");
        if (tag) tl.to(tag, { opacity: 1, duration: 0.4 }, t0 + DUR - 0.1);
        q<SVGGElement>(".tn-stn", g).forEach((stn, si) => {
          const s = spec.stations[si];
          if (!s) return;
          const f = fractionAlong(spec.pts, s.x, s.y);
          const at = t0 + DUR * inverseInOut2(f);
          const dot = stn.querySelector(".tn-dot")!;
          const lbl = stn.querySelector(".tn-lbl")!;
          tl.fromTo(
            dot,
            { opacity: 0, scale: 0.8, svgOrigin: `${num(dot, "cx")} ${num(dot, "cy")}` },
            { opacity: 1, scale: 1, duration: 0.35, ease: "power2.out" },
            at - 0.05,
          );
          tl.to(lbl, { opacity: 1, duration: 0.45 }, at + 0.18);
        });
      });

      /* after the draw: one small train per line shuttles hub <-> terminus; paused while the hero is off screen */
      const ns = "http://www.w3.org/2000/svg";
      const cam = svg.querySelector(".tn-cam")!;
      const dots: SVGCircleElement[] = [];
      const shuttle = gsap.timeline({ paused: true });
      network.lines.forEach((line, i) => {
        const path = svg.querySelector<SVGPathElement>(`.tn-ln[data-line="${line.id}"] .tn-lp`);
        if (!path) return;
        const total = path.getTotalLength();
        const c = document.createElementNS(ns, "circle");
        c.setAttribute("r", String(layoutId === "wide" ? 7 : 5));
        c.setAttribute("fill", "#fff");
        c.setAttribute("stroke", INK);
        c.setAttribute("stroke-width", layoutId === "wide" ? "3.2" : "2.4");
        c.setAttribute("opacity", "0");
        c.setAttribute("data-shuttle", "1");
        const p0 = path.getPointAtLength(0);
        c.setAttribute("cx", p0.x.toFixed(1));
        c.setAttribute("cy", p0.y.toFixed(1));
        c.setAttribute("class", "tn-shuttle");
        cam.appendChild(c);
        dots.push(c);
        const o = { p: 0 };
        shuttle.to(
          o,
          {
            p: 1,
            duration: 3.6 + total / 160,
            ease: "power1.inOut",
            repeat: -1,
            yoyo: true,
            repeatDelay: 0.9,
            onUpdate: () => {
              const pt = path.getPointAtLength(o.p * total);
              c.setAttribute("cx", pt.x.toFixed(1));
              c.setAttribute("cy", pt.y.toFixed(1));
              c.setAttribute("opacity", Math.min(1, o.p * 12).toFixed(2));
            },
          },
          i * 0.7,
        );
      });
      /* the emphasised phrase of the headline: one line at a time, in network order; the map lifts the same line */
      let at = 0;
      let swapTl: gsap.core.Timeline | null = null;
      const lift = (id: string) => {
        lns.forEach((g) => gsap.to(g, { opacity: g.dataset.line === id ? 1 : 0.7, duration: 0.45, ease: "power2.out", overwrite: true }));
      };
      const swap = () => {
        const prev = phrases[at];
        at = (at + 1) % phrases.length;
        const next = phrases[at];
        const ul = next.querySelector(".tn-ul")!;
        swapTl?.progress(1);
        swapTl = gsap.timeline({ defaults: { overwrite: "auto" } });
        // the outgoing phrase leaves quickly and plainly, the incoming one slides up and its underline is drawn in again
        swapTl.to(prev, { opacity: 0, yPercent: -30, duration: 0.3, ease: "power1.in" }, 0);
        swapTl.set(prev, { visibility: "hidden" }, 0.3);
        swapTl.fromTo(next, { visibility: "visible", opacity: 0, yPercent: 60 }, { opacity: 1, yPercent: 0, duration: 0.42, ease: "power3.out" }, 0.12);
        swapTl.fromTo(ul, { xPercent: -101 }, { xPercent: 0, duration: 0.45, ease: "power2.out" }, 0.2);
        prev.removeAttribute("data-on");
        next.setAttribute("data-on", "1");
        rot?.setAttribute("data-line", next.dataset.line ?? "");
        lift(next.dataset.line ?? "");
        loop.restart(true);
      };
      const loop = gsap.delayedCall(2.7, swap).pause();
      let drawn = false;
      let inView = true;
      const sync = () => {
        const go = drawn && inView && !document.hidden;
        if (go) {
          shuttle.play();
          if (phrases.length > 1) loop.resume();
        } else {
          shuttle.pause();
          loop.pause();
        }
      };
      tl.call(() => {
        drawn = true;
        root.current?.setAttribute("data-drawn", "1"); // the entrance has finished: tests and screenshots wait for it
        if (phrases.length > 1) {
          gsap.set(phrases[0], { visibility: "visible" });
          gsap.set(phrases.slice(1), { visibility: "hidden", opacity: 0 });
          lift(phrases[0].dataset.line ?? "");
        }
        sync();
      });
      const vis = ScrollTrigger.create({
        trigger: root.current,
        start: "top bottom",
        end: "bottom top",
        onToggle: (self) => {
          inView = self.isActive;
          sync();
        },
      });
      document.addEventListener("visibilitychange", sync);
      return () => {
        document.removeEventListener("visibilitychange", sync);
        vis.kill();
        shuttle.kill();
        loop.kill();
        swapTl?.kill();
        gsap.killTweensOf(lns);
        gsap.set(lns, { clearProps: "opacity" });
        dots.forEach((d) => d.remove());
      };
    },
    { scope: root, dependencies: [motion] },
  );

  return (
    <section id="top" ref={root} className="tn-hero" aria-labelledby="home-h1">
      <div className="tn-hero-copy">
        <p className="tn-eyebrow tn-mono" data-in>
          <b>{m("hub")}</b>
          <span>{profile.role[locale]}</span>
          <span>{t("hero.location")}</span>
        </p>
        <h1 id="home-h1" className="tn-disp tn-h1" aria-label={title}>
          {words.map((w, i) => (
            <span key={i} aria-hidden="true">
              <span className="w">
                <span>{w}</span>
              </span>{" "}
            </span>
          ))}
          <span className="tn-rot-line" aria-hidden="true">
            <span className="w">
              <span className="tn-rot" data-line={network.lines[0].id}>
                {network.lines.map((l, i) => (
                  <span key={l.id} className="tn-rp" data-line={l.id} data-on={i === 0 ? "1" : undefined} style={{ ["--lc" as string]: l.color }}>
                    <span className="tn-rp-t">
                      {t(`hero.phrases.${l.id}`)}
                      <span className="tn-ul-wrap">
                        <i className="tn-ul" />
                      </span>
                    </span>
                    {afterInline ? after : null}
                  </span>
                ))}
              </span>
            </span>
          </span>
          {afterInline ? null : (
            <span className="tn-rot-line" aria-hidden="true">
              <span className="w">
                <span>{after}</span>
              </span>
            </span>
          )}
        </h1>
        <p className="tn-lede" data-in>
          {t("hero.lede")}
        </p>
        <p className="tn-lede" data-in>
          {t("hero.intro")}
        </p>
        <div className="tn-cta" data-in>
          <a className="tn-btn" href={`mailto:${profile.email}`}>
            <Mail aria-hidden="true" /> {t("hero.tell")}
          </a>
          <a className="tn-btn" data-ghost="1" href="#range">
            {t("hero.ride")} <ArrowDown aria-hidden="true" />
          </a>
        </div>
        <ul className="tn-proof tn-mono" data-in>
          {proof.map((p) => (
            <li key={p}>{p}</li>
          ))}
        </ul>
      </div>
      <div className="tn-hero-map">
        <TransitMap layout="wide" label={t("hero.mapLabel")} />
        <TransitMap layout="tall" label={t("hero.mapLabel")} />
        <ul className="tn-legend-m" aria-label={t("hero.legendLabel")}>
          {network.lines.map((l) => (
            <li key={l.id}>
              <span className="tn-rdl" data-casing={l.casing ? "1" : undefined} style={{ ["--lc" as string]: l.color, ["--lcon" as string]: l.on }}>
                {l.n}
              </span>
              {l.name}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
