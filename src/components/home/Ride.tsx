"use client";

import { useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import { INK } from "@/data/lines";
import { stationAnchor } from "@/components/transit/href";
import { gsap, ScrollTrigger, useGSAP, visibleMap } from "@/components/transit/gsap";
import { LAYOUTS } from "@/components/transit/map";
import { useNetwork, useStations } from "@/components/transit/NetworkProvider";
import { TransitMap } from "@/components/transit/TransitMap";
import { ChangeCard } from "./ChangeCard";
import { rideApi, setBand, setLastLine } from "./rideState";
import { Roundel, StationPanel } from "./StationPanel";

/* ---- timing, in vh of pinned scroll ---- */
const MOVE = 24;
const DWELL = 34;
const HUB = 12;

type SegKind = "out" | "dwell" | "back" | "hub";
interface Seg {
  kind: SegKind;
  line: number;
  /** station index on the line (out, dwell) */
  k: number;
  global: number;
  a: number;
  b: number;
  /** hub segments: from / to points */
  from?: [number, number];
  to?: [number, number];
  d: number;
  t0: number;
  t1: number;
}

type Eyebrow = "next" | "final" | "terminus" | "change";
/** "s:<global>" a station, "hub" the hub, "back" the way back to the hub. */
type Next = string;

interface Ui {
  line: number;
  /** last station the train arrived at (the first one before the ride starts) */
  station: number;
  /** line shown as a change card, or -1 */
  card: number;
  /** the stage panel that was shown before the current one */
  prev: number;
  reached: number;
  eyebrow: Eyebrow;
  next: Next;
}

const easeInOut = (u: number) => (u < 0.5 ? 2 * u * u : 1 - 2 * (1 - u) * (1 - u));
const smooth = (a: number, b: number, v: number) => {
  const x = Math.max(0, Math.min(1, (v - a) / (b - a)));
  return x * x * (3 - 2 * x);
};

export function Ride() {
  const t = useTranslations("home.ride");
  const m = useTranslations("transit.map");
  const c = useTranslations("home.change");
  const network = useNetwork();
  const stations = useStations();
  const lines = network.lines;
  const N = stations.length;
  const root = useRef<HTMLDivElement>(null);
  const stripFill = useRef<HTMLSpanElement>(null);
  const firstOf = (lineIdx: number) => stations.findIndex((s) => s.line.id === lines[lineIdx].id);
  const [ui, setUi] = useState<Ui>({ line: 0, station: 0, card: -1, prev: 0, reached: -1, eyebrow: "next", next: "s:0" });
  const lastUi = useRef(ui);

  /* ---- the ride: itinerary, camera, train, pin ---- */
  useGSAP(
    () => {
      const el = root.current;
      if (!el) return;
      const svg = visibleMap(el);
      if (!svg) return;
      const L = LAYOUTS.wide;
      const [vx, vy, vw, vh] = L.vb;
      const cam = svg.querySelector<SVGGElement>(".tn-cam")!;
      const trainG = svg.querySelector<SVGGElement>(".tn-train-g")!;
      const chev = svg.querySelector<SVGPathElement>(".tn-chev")!;
      const cx = vx + vw / 2;
      const cy = vy + vh / 2;
      const hub: [number, number] = [L.hub.x, L.hub.y];

      /* geometry measured from the real paths */
      const geo = lines.map((ln) => {
        const path = svg.querySelector<SVGPathElement>(`.tn-ln[data-line="${ln.id}"] .tn-lp`)!;
        const total = path.getTotalLength();
        const spec = L.lines[ln.id];
        const arcs = ln.stations.map((_, i) => {
          const s = spec.stations[i];
          let best = Infinity;
          let at = 0;
          for (let d = 0; d <= total; d += 1) {
            const p = path.getPointAtLength(d);
            const dist = (p.x - s.x) ** 2 + (p.y - s.y) ** 2;
            if (dist < best) {
              best = dist;
              at = d;
            }
          }
          return at;
        });
        const p0 = path.getPointAtLength(0);
        return { path, total, arcs, port: [p0.x, p0.y] as [number, number] };
      });

      /* itinerary */
      const segs: Seg[] = [];
      let tm = 0;
      const push = (s: Omit<Seg, "t0" | "t1">) => {
        const seg = { ...s, t0: tm, t1: tm + s.d };
        tm = seg.t1;
        segs.push(seg);
      };
      push({ kind: "hub", line: 0, k: -1, global: 0, a: 0, b: 0, from: hub, to: geo[0].port, d: 8 });
      lines.forEach((ln, i) => {
        const g = geo[i];
        const n = ln.stations.length;
        ln.stations.forEach((_, k) => {
          const global = firstOf(i) + k;
          push({ kind: "out", line: i, k, global, a: k === 0 ? 0 : g.arcs[k - 1], b: g.arcs[k], d: MOVE });
          push({ kind: "dwell", line: i, k, global, a: g.arcs[k], b: g.arcs[k], d: DWELL });
        });
        push({ kind: "back", line: i, k: n - 1, global: 0, a: g.arcs[n - 1], b: 0, d: 14 + 8 * n });
        if (i < lines.length - 1) push({ kind: "hub", line: i, k: -1, global: 0, a: 0, b: 0, from: g.port, to: geo[i + 1].port, d: HUB });
      });
      push({ kind: "hub", line: lines.length - 1, k: -1, global: 0, a: 0, b: 0, from: geo[lines.length - 1].port, to: hub, d: 10 });
      const total = tm;
      const arrivals = segs.filter((s) => s.kind === "out").map((s) => ({ t: s.t1, global: s.global }));

      const pointAt = (g: (typeof geo)[number], len: number): [number, number] => {
        const p = g.path.getPointAtLength(Math.max(0, Math.min(g.total, len)));
        return [p.x, p.y];
      };

      const state = { p: 0 };
      let lineNow = -1;

      const render = () => {
        const tt = state.p * total;
        let seg = segs[segs.length - 1];
        for (const s of segs) {
          if (tt <= s.t1) {
            seg = s;
            break;
          }
        }
        const u = seg.d > 0 ? Math.max(0, Math.min(1, (tt - seg.t0) / seg.d)) : 1;
        const e = easeInOut(u);
        const n = lines[seg.line].stations.length;
        const g = geo[seg.line];
        let pos: [number, number];
        let heading = 0;
        let fill = 0;
        let eyebrow: Eyebrow = "next";
        let next: Next = "hub";
        let lineIdx = seg.line;
        let card = -1;

        if (seg.kind === "hub") {
          const [a, b] = [seg.from!, seg.to!];
          pos = [a[0] + (b[0] - a[0]) * e, a[1] + (b[1] - a[1]) * e];
          heading = (Math.atan2(b[1] - a[1], b[0] - a[0]) * 180) / Math.PI;
          const start = seg.from === hub;
          const finish = seg.to === hub;
          lineIdx = start ? 0 : finish ? lines.length - 1 : e > 0.5 ? seg.line + 1 : seg.line;
          const target = start ? 0 : finish ? -1 : seg.line + 1;
          next = target < 0 ? "hub" : `s:${firstOf(target)}`;
          eyebrow = target < 0 ? "final" : start ? "next" : "change";
          if (!start && !finish) card = seg.line + 1;
          fill = 0;
        } else {
          const len = seg.a + (seg.b - seg.a) * e;
          pos = pointAt(g, len);
          const ahead = pointAt(g, len + (seg.b >= seg.a ? 2 : -2));
          const dx = ahead[0] - pos[0];
          const dy = ahead[1] - pos[1];
          if (dx || dy) heading = (Math.atan2(dy, dx) * 180) / Math.PI;
          if (seg.kind === "out") {
            fill = (seg.k + e) / n;
            next = `s:${seg.global}`;
            /* on the way to the first station of a new line the stage still shows the change card */
            if (seg.k === 0 && seg.line > 0) card = seg.line;
          } else if (seg.kind === "dwell") {
            fill = (seg.k + 1) / n;
            if (seg.k < n - 1) next = `s:${seg.global + 1}`;
            else {
              eyebrow = "terminus";
              next = "back";
            }
          } else {
            fill = 1 - e;
            eyebrow = "terminus";
            next = "back";
          }
        }

        /* camera: the train stays near the centre; closer to the hub it pulls back to show the network */
        const dist = Math.hypot(pos[0] - hub[0], pos[1] - hub[1]);
        const S = 1 + 0.74 * smooth(30, 190, dist);
        const k = smooth(15, 150, dist);
        const tx = cx + (pos[0] - cx) * k;
        const ty = cy + (pos[1] - cy) * k;
        cam.setAttribute("transform", `translate(${(cx - S * tx).toFixed(2)} ${(cy - S * ty).toFixed(2)}) scale(${S.toFixed(4)})`);
        trainG.setAttribute("transform", `translate(${pos[0].toFixed(2)} ${pos[1].toFixed(2)})`);
        chev.setAttribute("transform", `rotate(${heading.toFixed(1)})`);
        if (stripFill.current) stripFill.current.style.transform = `scaleX(${Math.max(0, Math.min(1, fill)).toFixed(4)})`;

        /* station = last one the train arrived at (the first one before the ride starts) */
        let station = arrivals[0].global;
        for (const a of arrivals) if (tt >= a.t - 1e-6) station = a.global;
        const stage = card >= 0 ? N + card : station;
        const reached = Math.floor(Math.max(0, Math.min(1, fill)) * n + 1e-6) - 1;
        const prev = lastUi.current;
        const prevStage = prev.card >= 0 ? N + prev.card : prev.station;
        if (
          prev.line !== lineIdx ||
          prev.station !== station ||
          prev.card !== card ||
          prev.reached !== reached ||
          prev.next !== next ||
          prev.eyebrow !== eyebrow
        ) {
          const nu: Ui = { line: lineIdx, station, card, prev: prevStage !== stage ? prevStage : prev.prev, reached, eyebrow, next };
          lastUi.current = nu;
          setUi(nu);
        }
        if (lineIdx !== lineNow) {
          lineNow = lineIdx;
          const ln = lines[lineIdx];
          el.style.setProperty("--line", ln.color);
          el.style.setProperty("--line-on", ln.on);
          setBand({ color: ln.color, on: ln.on });
          setLastLine(ln.id);
        }
      };

      const tl = gsap.timeline({
        scrollTrigger: {
          trigger: el,
          start: "top top",
          end: () => `+=${Math.round((total / 100) * window.innerHeight)}`,
          pin: true,
          scrub: 0.6,
          anticipatePin: 1,
          invalidateOnRefresh: true,
          refreshPriority: 1,
        },
      });
      tl.to(state, { p: 1, ease: "none", duration: 1, onUpdate: render });
      render();

      const st: ScrollTrigger = tl.scrollTrigger!;
      const jump = (tVh: number) => {
        const y = st.start + (tVh / total) * (st.end - st.start);
        window.scrollTo({ top: y, behavior: "auto" });
      };
      rideApi.goTo = (slug) => {
        const gIdx = stations.findIndex((s) => s.station.slug === slug);
        const seg = segs.find((s) => s.kind === "dwell" && s.global === gIdx);
        if (seg) jump(seg.t0 + 2);
      };
      rideApi.goToLine = (id) => {
        const i = lines.findIndex((l) => l.id === id);
        const seg = segs.find((s) => s.kind === "dwell" && s.line === i && s.k === 0);
        if (seg) jump(seg.t0 + 2);
      };
      const late = gsap.delayedCall(0.2, () => ScrollTrigger.refresh());
      return () => {
        late.kill();
        rideApi.goTo = null;
        rideApi.goToLine = null;
        setBand(null);
      };
    },
    { scope: root, dependencies: [network] },
  );

  /* ---- line emphasis: the other lines fade to 25% ---- */
  useEffect(() => {
    const svg = root.current && visibleMap(root.current);
    if (!svg) return;
    svg.querySelectorAll<SVGGElement>(".tn-ln").forEach((g) => {
      gsap.to(g, { opacity: g.dataset.line === lines[ui.line].id ? 1 : 0.25, duration: 0.45, ease: "power2.out", overwrite: true });
    });
  }, [ui.line, lines]);

  /* ---- stage: stepped cross-fade, 24px slide, 0.45s ---- */
  const stage = ui.card >= 0 ? N + ui.card : ui.station;
  const shown = useRef(stage);
  useEffect(() => {
    const el = root.current;
    if (!el || shown.current === stage) return;
    const panels = el.querySelectorAll<HTMLElement>(".tn-sp");
    const out = panels[shown.current];
    const inn = panels[stage];
    panels.forEach((p, i) => {
      if (i !== shown.current && i !== stage) gsap.set(p, { autoAlpha: 0 });
    });
    gsap.to(out, { autoAlpha: 0, y: -12, duration: 0.22, ease: "power1.in", overwrite: true });
    gsap.fromTo(inn, { autoAlpha: 0, y: 24 }, { autoAlpha: 1, y: 0, duration: 0.45, ease: "power3.out", delay: 0.12, overwrite: true });
    shown.current = stage;
  }, [stage]);

  const focus = ui.card >= 0 ? firstOf(ui.card) : ui.station;
  const mounted = (i: number) => Math.abs(i - focus) <= 2 || i === ui.prev || i === ui.station;
  const cur = stations[ui.station];
  const strip = lines[ui.line];
  const nextText = ui.next === "hub" ? t("hub") : ui.next === "back" ? t("backToHub") : stations[Number(ui.next.slice(2))].station.short;
  const live = ui.card >= 0 ? c("live", { line: lines[ui.card].name }) : m("stationLabel", { line: cur.line.name, station: cur.station.title });

  return (
    <div ref={root} className="tn-ride">
      <div className="tn-band">
        <Roundel line={strip} size={28} />
        <p className="tn-band-name tn-disp">{strip.name}</p>
        <p className="tn-band-blurb">{strip.blurb}</p>
      </div>
      <div className="tn-ride-grid">
        <div className="tn-ride-map" aria-hidden="true">
          <TransitMap layout="wide" className="tn-ride-svg" label={t("mapLabel")}>
            <g className="tn-train-g">
              <circle r="27" fill="var(--line)" opacity="0.22" />
              <circle r="17" fill="#fff" stroke={INK} strokeWidth="5" />
              <path className="tn-chev" d="M-6 -7L7 0L-6 7Z" fill="var(--line)" stroke={INK} strokeWidth="1.6" strokeLinejoin="round" />
            </g>
          </TransitMap>
        </div>
        <div className="tn-ride-stage">
          <div className="tn-strip">
            <div className="tn-strip-text">
              <span className="tn-mono">{t(`eyebrow.${ui.eyebrow}`)}</span>
              <strong aria-hidden="true">{nextText}</strong>
            </div>
            <div className="tn-strip-track" aria-hidden="true">
              <span className="tn-strip-bar" />
              <span ref={stripFill} className="tn-strip-fill" />
              <span className="tn-strip-dot tn-strip-hub" />
              {strip.stations.map((s, i) => (
                <span key={s.slug} className="tn-strip-dot" data-on={i <= ui.reached ? "1" : "0"} style={{ left: `${((i + 1) / strip.stations.length) * 100}%` }} />
              ))}
            </div>
          </div>
          <div className="tn-stage" role="group" aria-label={t("stage")}>
            {stations.map((s, i) => (
              <div
                key={s.station.slug}
                id={stationAnchor(s.station.slug)}
                className="tn-sp"
                data-on={i === stage ? "1" : "0"}
                aria-hidden={i === stage ? undefined : true}
              >
                {mounted(i) ? <StationPanel s={s} play={i === stage} heading="h3" idAttr={false} /> : null}
              </div>
            ))}
            {lines.map((ln, i) => (
              <div key={ln.id} className="tn-sp" data-on={N + i === stage ? "1" : "0"} aria-hidden={N + i === stage ? undefined : true}>
                <ChangeCard line={ln} first={ln.stations[0].short} />
              </div>
            ))}
          </div>
          <p className="tn-sr" aria-live="polite">
            {live}
          </p>
        </div>
      </div>
    </div>
  );
}
