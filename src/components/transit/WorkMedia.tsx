"use client";

import Image from "next/image";
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { INK } from "@/data/lines";
import type { Line, Station } from "@/lib/network";
import { useMotionEnabled } from "@/lib/useMotionEnabled";

type Vars = CSSProperties & Record<`--${string}`, string | number>;
type Kind = "phones" | "phoneclip" | "cards" | "browser" | "window" | "wide" | "game" | "gameclip" | "diagram" | "type";

const BEZEL = 0.034;
/** Frames this much wider than tall get the whole stage width on the ride (see ride.css). By ratio, never by name. */
const WIDE_RATIO = 2;
const v = (o: Vars): CSSProperties => o;

/** Outer width/height of a frame around a screen of aspect `a`. Mirrors the CSS in transit.css. */
function phoneRatio(a: number): number {
  return 1 / ((1 - 2 * BEZEL) / a + 2 * BEZEL);
}
const browserRatio = (a: number) => 1 / (1 / a + 0.05);

export function kindOf(station: Station): Kind {
  // A system with no showable screens: an explainer scene if it has one, otherwise the labelled diagram.
  if (station.noScreens) return station.clip ? "gameclip" : "diagram";
  const m = station.clip ?? station.images[0];
  if (!m) return "type";
  const a = m.width / m.height;
  if (station.clip) {
    // A portrait recording belongs in a phone frame, a game recording in a plain card, a desktop one in a window.
    if (a < 1) return "phoneclip";
    if (station.surface === "game") return "gameclip";
    return station.surface === "desktop" ? "window" : "browser";
  }
  if (station.storeArt) return "cards";
  if (station.surface === "phone") return a < 1 ? "phones" : "wide";
  if (station.surface === "game") return "game";
  if (station.surface === "desktop") return "window";
  return "browser";
}

/** A silent clip: plays only while on screen, only with motion allowed and only while `play` is true. */
export function ClipVideo({ clip, play = true }: { clip: NonNullable<Station["clip"]>; play?: boolean }) {
  const ref = useRef<HTMLVideoElement>(null);
  const motion = useMotionEnabled();
  const [inView, setInView] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setInView(e.isIntersecting), { threshold: 0.25 });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (motion && inView && play) el.play().catch(() => {});
    else el.pause();
  }, [motion, inView, play]);
  return (
    <video
      ref={ref}
      className="tn-fill"
      muted
      loop
      playsInline
      preload="none"
      poster={clip.poster}
      width={clip.width}
      height={clip.height}
      aria-label={clip.label}
    >
      <source src={clip.src} type="video/mp4" />
    </video>
  );
}

function Shot({ station, index, sizes, priority }: { station: Station; index: number; sizes: string; priority?: boolean }) {
  const t = useTranslations("transit.media");
  const img = station.images[index];
  return (
    <Image
      src={img.src}
      alt={t("screenAlt", { name: station.short })}
      fill
      sizes={sizes}
      className="tn-fill"
      draggable={false}
      priority={priority && index === 0}
    />
  );
}

function BrowserBar() {
  return (
    <svg className="tn-bar" viewBox="0 0 100 5" aria-hidden="true" focusable="false">
      <circle cx="3" cy="2.5" r="0.85" fill="#E4002B" />
      <circle cx="5.7" cy="2.5" r="0.85" fill="#F2C200" />
      <circle cx="8.4" cy="2.5" r="0.85" fill="#00843D" />
      <rect x="14" y="1.1" width="46" height="2.8" rx="1.4" fill="#EDEAE2" />
    </svg>
  );
}

function WindowBar() {
  return (
    <svg className="tn-bar" viewBox="0 0 100 5" aria-hidden="true" focusable="false">
      <rect x="2.4" y="1.7" width="1.6" height="1.6" rx="0.3" fill="#111418" />
      <rect x="6" y="1.9" width="14" height="1.2" rx="0.6" fill="#D8D5CC" />
      <path d="M86.5 2.5h1.8" stroke="#111418" strokeWidth="0.35" />
      <rect x="91.2" y="1.7" width="1.6" height="1.6" fill="none" stroke="#111418" strokeWidth="0.3" />
      <path d="M95.6 1.7l1.6 1.6M97.2 1.7l-1.6 1.6" stroke="#111418" strokeWidth="0.3" />
    </svg>
  );
}

/** Labelled illustration of a system on a mini transit line; nodes come from the station's own platforms and stack. */
function Diagram({ station, line }: { station: Station; line: Line }) {
  const t = useTranslations("transit.media");
  const pick = (re: RegExp) => station.stack.filter((s) => re.test(s));
  const nodes: Array<{ title: string; sub: string }> = [];
  if (station.platforms.some((p) => /iOS|Android/.test(p))) {
    nodes.push({ title: t("nodeApp"), sub: pick(/^(Expo|React Native|Vision Camera|Skia)$/).slice(0, 3).join(" · ") || t("subApp") });
  }
  nodes.push({ title: t("nodeBackend"), sub: pick(/NestJS|PostgreSQL/).join(" · ") || t("subBackend") });
  if (station.platforms.includes("Web")) nodes.push({ title: t("nodePanel"), sub: pick(/Next\.js/).join(" · ") || t("subPanel") });
  const xs = nodes.length === 3 ? [130, 360, 590] : [190, 530];
  return (
    <svg
      className="tn-diagram"
      viewBox="0 0 720 340"
      role="img"
      aria-label={t("systemOverview", { name: station.short, nodes: nodes.map((n) => n.title).join(", ") })}
    >
      <path className="tn-dg-line" pathLength="1" d={`M${xs[0]} 190H${xs[xs.length - 1]}`} stroke={INK} strokeWidth={line.casing ? 21 : 0} strokeLinecap="round" fill="none" />
      <path className="tn-dg-line" pathLength="1" d={`M${xs[0]} 190H${xs[xs.length - 1]}`} stroke={line.color} strokeWidth="18" strokeLinecap="round" fill="none" />
      {nodes.map((n, i) => (
        <g key={n.title} className="tn-dg-node" style={{ animationDelay: `calc(var(--dg-base, 0s) + ${0.5 + i * 0.35}s)` }}>
          <circle cx={xs[i]} cy={190} r="20" fill="#fff" stroke="#111418" strokeWidth="7" />
          <text x={xs[i]} y={128} textAnchor="middle" fontSize="30" fontWeight="700" fill="#111418" className="tn-dg-t">
            {n.title}
          </text>
          <text x={xs[i]} y={258} textAnchor="middle" fontSize="17" fill="#5A5F66" className="tn-dg-s">
            {n.sub}
          </text>
        </g>
      ))}
    </svg>
  );
}

export interface WorkMediaProps {
  station: Station;
  line: Line;
  /** First image is the largest paint of the page: load it eagerly. */
  priority?: boolean;
  className?: string;
  /** The ride pauses the clip while its station is not the current one. Default true. */
  play?: boolean;
  /**
   * A live scene for the station's own page: shown in the frame the clip has, in place of the clip. Only the station
   * page's stage passes it (wide viewports); everywhere else the clip stays.
   */
  live?: ReactNode;
  /**
   * The station's page has a scene stage and its lead clip is a phone recording: the phone frame sits in the scene's card
   * (so the scene can take the card's place without moving anything on wide screens). On narrow screens the card is
   * invisible, and the phone frame is exactly what it was.
   */
  scene?: boolean;
}

/** The media of one station in the frame that fits its surface. The parent gives the box a height. */
export function WorkMedia({ station, line, priority = false, className, play = true, live, scene = false }: WorkMediaProps) {
  const t = useTranslations("transit.media");
  const status = useTranslations("project");
  const kind = kindOf(station);
  // a scene with its own line (it carries real screens of an app) says so; the others keep the plain illustration line
  const sceneLine = station.scene && t.has(`scene.stories.${station.scene}.caption`) ? t(`scene.stories.${station.scene}.caption`) : t("sceneCaption");
  const sampleLine = station.sampleData && station.clip ? t("sampleCaption") : null;
  const caption = station.noScreens ? t(station.clip ? "sceneCaption" : "caption") : live ? sceneLine : sampleLine;
  const sizes = priority ? "(max-width: 900px) 92vw, 44vw" : "(max-width: 900px) 92vw, 36vw";
  let body: ReactNode;
  let box: Vars = {};

  if (kind === "phones") {
    const imgs = station.images.slice(0, 2);
    const a = imgs[0].width / imgs[0].height;
    box = { "--r": phoneRatio(a), "--n": imgs.length };
    body = imgs.map((_, i) => (
      <div key={i} className="tn-fr tn-phone" style={v({ "--a": a })}>
        <div className="tn-scr">
          <Shot station={station} index={i} sizes="(max-width: 900px) 44vw, 20vw" priority={priority} />
        </div>
      </div>
    ));
  } else if (kind === "phoneclip") {
    // The clip leads in the phone frame. A wide still composition, if the station has one, is a secondary picture beside it.
    const clip = station.clip!;
    const a = clip.width / clip.height;
    const aux = station.images[0];
    const auxA = aux ? aux.width / aux.height : 0;
    box = { "--r": phoneRatio(a), "--n": 1, "--ra": auxA || 1 };
    const phone = (
      <div className="tn-fr tn-phone" style={v({ "--a": a, "--r": phoneRatio(a) })}>
        <div className="tn-scr">
          <ClipVideo clip={clip} play={play} />
        </div>
      </div>
    );
    body = scene ? (
      <div className="tn-fr tn-card tn-scenebox" data-live={live ? "1" : undefined} style={v({ "--a": a })}>
        {live ?? <div className="tn-sp">{phone}</div>}
      </div>
    ) : (
      <>
        {phone}
        {aux ? (
          <div className="tn-aux tn-card" style={v({ "--a": auxA })}>
            <Shot station={station} index={0} sizes="(max-width: 900px) 92vw, 30vw" />
          </div>
        ) : null}
      </>
    );
  } else if (kind === "gameclip") {
    const clip = station.clip!;
    const a = clip.width / clip.height;
    box = { "--r": a, "--n": 1 };
    body = (
      <div className="tn-fr tn-card" style={v({ "--a": a })} data-live={live ? "1" : undefined}>
        {live ?? <ClipVideo clip={clip} play={play} />}
      </div>
    );
  } else if (kind === "cards") {
    const imgs = station.images.slice(0, 3);
    const a = imgs[0].width / imgs[0].height;
    box = { "--r": a, "--n": imgs.length };
    body = imgs.map((_, i) => (
      <div key={i} className="tn-fr tn-card tn-card-tall" style={v({ "--a": a })}>
        <Shot station={station} index={i} sizes="(max-width: 900px) 30vw, 14vw" priority={priority} />
      </div>
    ));
  } else if (kind === "browser" || kind === "window") {
    const m = station.clip ?? station.images[0];
    const a = m.width / m.height;
    box = { "--r": browserRatio(a), "--n": 1 };
    body = (
      <div className={`tn-fr tn-${kind}`} style={v({ "--a": a })}>
        {kind === "browser" ? <BrowserBar /> : <WindowBar />}
        <div className="tn-scr">
          {station.clip ? <ClipVideo clip={station.clip} play={play} /> : <Shot station={station} index={0} sizes={sizes} priority={priority} />}
        </div>
      </div>
    );
  } else if (kind === "wide") {
    const m = station.images[0];
    const a = m.width / m.height;
    box = { "--r": a, "--n": 1 };
    body = (
      <div className="tn-fr tn-card" style={v({ "--a": a })}>
        <Shot station={station} index={0} sizes={sizes} priority={priority} />
      </div>
    );
  } else if (kind === "game") {
    const m = station.images[0];
    const a = m.width / m.height;
    box = { "--r": a, "--n": 1 };
    body = (
      <div className="tn-fr tn-game" style={v({ "--a": a })}>
        <div className="tn-card tn-card-main">
          <Shot station={station} index={0} sizes={sizes} priority={priority} />
        </div>
        {station.images[1] ? (
          <div className="tn-card tn-card-inset">
            <Shot station={station} index={1} sizes="(max-width: 900px) 40vw, 18vw" />
          </div>
        ) : null}
      </div>
    );
  } else if (kind === "diagram") {
    box = { "--r": 720 / 340, "--n": 1 };
    body = (
      <div className="tn-fr tn-paper" style={v({ "--a": 720 / 340 })}>
        <Diagram station={station} line={line} />
      </div>
    );
  } else {
    box = { "--r": 1.9, "--n": 1 };
    body = (
      <div className="tn-fr tn-paper tn-type" style={v({ "--a": 1.9, "--lc": line.color, "--lcon": line.on })}>
        <span className="tn-type-bar" aria-hidden="true" />
        <span className="tn-type-line" aria-hidden="true">
          <i />
        </span>
        <span className="tn-rdl tn-type-n" data-casing={line.casing ? "1" : undefined} aria-hidden="true">
          {line.n}
        </span>
        <span className="tn-mono tn-type-st">{status(station.status)}</span>
        <strong className="tn-disp tn-type-t">{station.short}</strong>
        <span className="tn-type-s">{station.stack.slice(0, 4).join(" · ")}</span>
        <span className="tn-mono tn-type-pl">{station.platforms.join(" · ")}</span>
      </div>
    );
  }

  return (
    <figure
      className={`tn-media${className ? ` ${className}` : ""}`}
      data-kind={kind}
      data-wide={Number(box["--r"]) >= WIDE_RATIO ? "1" : undefined}
      style={box}
    >
      <div className="tn-media-row">{body}</div>
      {caption ? <figcaption className="tn-mono tn-media-cap">{caption}</figcaption> : null}
      {/* a phone recording that the scene will replace: the same line, unseen, so the swap moves nothing (only on wide screens) */}
      {!caption && scene ? (
        <figcaption className="tn-mono tn-media-cap tn-cap-ghost" aria-hidden="true">
          {sceneLine}
        </figcaption>
      ) : null}
    </figure>
  );
}
