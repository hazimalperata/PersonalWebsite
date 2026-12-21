"use client";

import { X } from "lucide-react";
import { useTranslations } from "next-intl";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type MouseEvent,
  type ReactNode,
} from "react";
import { rideApi } from "@/components/home/rideState";
import { usePathname, useRouter } from "@/i18n/navigation";
import { useMotionEnabled } from "@/lib/useMotionEnabled";
import { gsap } from "./gsap";
import { lineAnchor, stationAnchor } from "./href";
import { useStations } from "./NetworkProvider";
import { TransitMap } from "./TransitMap";

interface MapOverlayApi {
  open: boolean;
  /** Opens the map; `from` is the button it grows out of and gets the focus back. */
  openMap: (from: HTMLElement | null) => void;
}

const Ctx = createContext<MapOverlayApi | null>(null);

export function useMapOverlay(): MapOverlayApi {
  const api = useContext(Ctx);
  if (!api) throw new Error("useMapOverlay must be used inside MapOverlayProvider");
  return api;
}

function MapGlyph() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path d="M3 17h5l4-6h5l4-6" fill="none" stroke="#E4002B" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="8" cy="17" r="2.6" fill="#fff" stroke="#111418" strokeWidth="2" />
      <circle cx="17" cy="11" r="2.6" fill="#fff" stroke="#111418" strokeWidth="2" />
    </svg>
  );
}

/** The header's "Map" button. `show` false hides it from sight and from the tab order (the home hero is the map). */
export function MapButton({ show = true, className }: { show?: boolean; className?: string }) {
  const t = useTranslations("transit.chrome");
  const { open, openMap } = useMapOverlay();
  const ref = useRef<HTMLButtonElement>(null);
  return (
    <button
      ref={ref}
      type="button"
      className={`tn-mapbtn tn-mono${className ? ` ${className}` : ""}`}
      data-show={show ? "1" : "0"}
      aria-haspopup="dialog"
      aria-expanded={open}
      tabIndex={show ? 0 : -1}
      onClick={() => openMap(ref.current)}
    >
      <MapGlyph /> {t("map")}
    </button>
  );
}

function radiusFrom(x: number, y: number) {
  return Math.hypot(Math.max(x, window.innerWidth - x), Math.max(y, window.innerHeight - y)) + 20;
}

/**
 * Owns the full-screen network map. Station and line links work as links (with no script they open the case page);
 * with script they close the map first and then jump: on the home page to the station on the ride or in the list,
 * elsewhere to the case page.
 */
export function MapOverlayProvider({ children }: { children: ReactNode }) {
  const t = useTranslations("transit.map");
  const motion = useMotionEnabled();
  const stations = useStations();
  const pathname = usePathname();
  const router = useRouter();
  const onHome = pathname === "/";
  const [open, setOpen] = useState(false);
  const ovl = useRef<HTMLDivElement>(null);
  const closeBtn = useRef<HTMLButtonElement>(null);
  const origin = useRef<HTMLElement | null>(null);

  const openMap = useCallback(
    (from: HTMLElement | null) => {
      const o = ovl.current;
      if (!o) return;
      origin.current = from;
      const r = from?.getBoundingClientRect();
      const x = r ? r.left + r.width / 2 : window.innerWidth - 60;
      const y = r ? r.top + r.height / 2 : 32;
      o.style.setProperty("--ox", `${x}px`);
      o.style.setProperty("--oy", `${y}px`);
      setOpen(true);
      document.documentElement.style.overflow = "hidden";
      gsap.killTweensOf(o);
      if (motion) {
        gsap.fromTo(
          o,
          { clipPath: `circle(0px at ${x}px ${y}px)` },
          {
            clipPath: `circle(${radiusFrom(x, y)}px at ${x}px ${y}px)`,
            duration: 0.6,
            ease: "power3.inOut",
            onComplete: () => void (o.style.clipPath = "none"),
          },
        );
      } else {
        o.style.clipPath = "none";
      }
      gsap.delayedCall(motion ? 0.35 : 0, () => closeBtn.current?.focus());
    },
    [motion],
  );

  const closeMap = useCallback(
    (after?: () => void, returnFocus = true) => {
      const o = ovl.current;
      if (!o) return;
      const from = origin.current;
      const done = () => {
        setOpen(false);
        document.documentElement.style.overflow = "";
        o.style.clipPath = "";
        if (returnFocus) from?.focus({ preventScroll: true });
        after?.();
      };
      gsap.killTweensOf(o);
      if (motion && from) {
        const r = from.getBoundingClientRect();
        const x = r.left + r.width / 2;
        const y = r.top + r.height / 2;
        gsap.fromTo(
          o,
          { clipPath: `circle(${radiusFrom(x, y)}px at ${x}px ${y}px)` },
          { clipPath: `circle(0px at ${x}px ${y}px)`, duration: 0.45, ease: "power3.in", onComplete: done },
        );
      } else {
        done();
      }
    },
    [motion],
  );

  // A navigation that did not start from the overlay (back button, a link in the page) must not leave it open.
  useEffect(() => {
    const o = ovl.current;
    if (!o || o.dataset.open !== "1") return;
    gsap.killTweensOf(o);
    setOpen(false);
    document.documentElement.style.overflow = "";
    o.style.clipPath = "";
  }, [pathname]);

  const onKey = (e: KeyboardEvent) => {
    if (!open) return;
    if (e.key === "Escape") {
      e.preventDefault();
      closeMap();
      return;
    }
    if (e.key !== "Tab") return;
    const f = Array.from(ovl.current!.querySelectorAll<HTMLElement>("button, a[href]")).filter((n) => n.getClientRects().length > 0);
    if (!f.length) return;
    const first = f[0];
    const last = f[f.length - 1];
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  };

  const onStation = (e: MouseEvent, slug: string) => {
    e.preventDefault();
    const href = stations.find((s) => s.station.slug === slug)?.station.href ?? "/";
    closeMap(() => {
      if (!onHome) return router.push(href);
      if (rideApi.goTo) return rideApi.goTo(slug);
      const el = document.getElementById(stationAnchor(slug));
      if (el) el.scrollIntoView({ block: "start" });
      else router.push(href);
    }, onHome);
  };

  const onLine = (e: MouseEvent, id: string) => {
    e.preventDefault();
    closeMap(() => {
      if (!onHome) return router.push(`/#${lineAnchor(id)}`);
      if (rideApi.goToLine) return rideApi.goToLine(id);
      (document.getElementById(lineAnchor(id)) ?? document.getElementById("range"))?.scrollIntoView({ block: "start" });
    }, onHome);
  };

  const api = useMemo(() => ({ open, openMap }), [open, openMap]);

  return (
    <Ctx.Provider value={api}>
      {children}
      <div
        ref={ovl}
        className="tn-ovl"
        data-open={open ? "1" : "0"}
        role="dialog"
        aria-modal="true"
        aria-label={t("dialog")}
        aria-hidden={open ? undefined : true}
        onKeyDown={onKey}
      >
        <div className="tn-ovl-top">
          <div>
            <h2>{t("title")}</h2>
            <p>{t("lead")}</p>
          </div>
          <button ref={closeBtn} type="button" className="tn-x" aria-label={t("closeLabel")} onClick={() => closeMap()}>
            <X aria-hidden="true" size={18} /> {t("close")}
          </button>
        </div>
        <div className="tn-ovl-body">
          <TransitMap layout="wide" interactive label={t("dialog")} onStation={onStation} onLine={onLine} />
          <TransitMap layout="tall" interactive label={t("dialog")} onStation={onStation} onLine={onLine} />
        </div>
      </div>
    </Ctx.Provider>
  );
}
