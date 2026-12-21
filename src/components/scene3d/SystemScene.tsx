"use client";

import { useTranslations } from "next-intl";
import { useCallback, useEffect, useRef, useState } from "react";
import { useMotionEnabled } from "@/lib/useMotionEnabled";
import { Fallback } from "./fallback";
import { whenIdle } from "./idle";
import type { SceneControl } from "./scene";
import { STORIES, type ScreenSet } from "./stories";
import type { SceneId } from "@/data/network";
import { BEATS } from "./world";
import "./scene3d.css";

export interface SystemSceneProps {
  className?: string;
  /** Which story to play. Default: the first one. */
  story?: SceneId;
  /** false pauses the loop (the last frame stays). Default true. */
  play?: boolean;
  /** Freeze the loop at this second (screenshots only). */
  at?: number | null;
  /**
   * Real screenshots for the screens (image URLs; default: the story's own). When one is given it replaces the drawn screen, in the 3D scene
   * and in the flat fallback. The overlays drawn on the screen itself (joint markers and the figure on the phone, the
   * lit row, chart and tick on the staff screen) step aside; the flag and tick then hang at the window's corner.
   */
  screens?: ScreenSet;
}

/**
 * The system as a short story in a small isometric world: a patient exercises in front of a phone, the phone sends the
 * result to the hospital's system by train, a physiotherapist decides, and the updated programme comes back. Six beats
 * with one plain caption each, and six pips that jump to a beat and hold it. Until the first frame, with reduced motion,
 * without WebGL and after a lost context it shows the same world as a flat SVG, with all six captions as a list.
 */
export function SystemScene({ className, story = "movement-analysis", play = true, at = null, screens }: SystemSceneProps) {
  const t = useTranslations("transit.media");
  const motion = useMotionEnabled();
  const stage = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const ctl = useRef<SceneControl>({ playing: true, at: null, hold: null, places: [null, null, null], loaded: { phone: false, panel: false, panel2: false } });
  const veil = useRef<HTMLDivElement>(null);
  const pipRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const [beat, setBeat] = useState(0);
  const [held, setHeld] = useState<number | null>(null);

  const titles = t.raw(`scene.stories.${story}.titles`) as string[];
  const lines = t.raw(`scene.stories.${story}.beats`) as string[];
  const places = t.raw(`scene.stories.${story}.places`) as string[];

  useEffect(() => {
    ctl.current.playing = play;
    ctl.current.at = at;
    ctl.current.hold = held;
    ctl.current.screens = screens ?? STORIES[story].screens;
  }, [play, at, held, screens, story]);

  useEffect(() => {
    ctl.current.onBeat = setBeat;
    ctl.current.veil = veil.current;
  }, [motion, failed]);

  useEffect(() => {
    if (!motion || failed) return;
    let cancelled = false;
    let engine: { dispose(): void } | null = null;
    const idle = whenIdle(() => {
      void (async () => {
        try {
          const [{ startEngine }, { createSceneFactory }] = await Promise.all([import("../logo3d/engine"), import("./scene")]);
          if (cancelled || !stage.current || !canvas.current) return;
          const e = await startEngine({
            canvas: canvas.current,
            host: stage.current,
            factory: createSceneFactory(ctl.current, STORIES[story]),
            ground: "paper",
            onFirstFrame: () => setReady(true),
            onFail: () => {
              if (!cancelled) setFailed(true);
            },
          });
          if (cancelled) e?.dispose();
          else engine = e;
        } catch {
          if (!cancelled) setFailed(true);
        }
      })();
    }, 1500);
    return () => {
      cancelled = true;
      idle.cancel();
      engine?.dispose();
      setReady(false);
    };
  }, [motion, failed, story]);

  const gl = motion && !failed;
  const live = gl && ready;
  const shown = held ?? beat;

  const focusPip = useCallback((i: number) => {
    const n = (i + BEATS) % BEATS;
    pipRefs.current[n]?.focus();
  }, []);
  const mouseLike = (e: { pointerType: string }) => e.pointerType === "mouse" || e.pointerType === "pen";

  return (
    <figure className={`s3-root${className ? ` ${className}` : ""}`} aria-label={t(`scene.stories.${story}.aria`)} data-live={live ? "1" : undefined} data-beat={shown} data-held={held ?? undefined}>
      <div className="s3-box">
        <div ref={stage} className="s3-stage" data-ready={live ? "1" : undefined} aria-hidden="true">
          <Fallback story={story} screens={screens ?? STORIES[story].screens} />
          {gl ? <canvas ref={canvas} className="s3-canvas" /> : null}
          {gl ? <div ref={veil} className="s3-veil" /> : null}
        </div>
        <div className="s3-places" aria-hidden="true">
          {places.map((p, i) => (
            <span
              key={i}
              className="s3-place"
              ref={(el) => {
                ctl.current.places[i] = el;
              }}
            >
              {p}
            </span>
          ))}
        </div>
      </div>
      <figcaption className="s3-cap">
        <ol className="s3-beats" data-mode={gl ? "stack" : "list"}>
          {lines.map((text, i) => (
            <li key={i} data-active={!gl || i === shown ? "1" : undefined}>
              <b>{titles[i]}</b>
              <span>{text}</span>
            </li>
          ))}
        </ol>
        {gl ? (
          <div className="s3-pips" role="group" aria-label={t("scene.stepsLabel")}>
            {titles.map((title, i) => (
              <button
                key={i}
                type="button"
                ref={(el) => {
                  pipRefs.current[i] = el;
                }}
                aria-label={title}
                aria-current={i === shown ? "step" : undefined}
                data-on={i === shown ? "1" : undefined}
                tabIndex={i === shown ? 0 : -1}
                onPointerEnter={(e) => {
                  if (mouseLike(e)) setHeld(i);
                }}
                onPointerLeave={(e) => {
                  if (mouseLike(e)) setHeld((h) => (h === i ? null : h));
                }}
                onFocus={() => setHeld(i)}
                onBlur={() => setHeld((h) => (h === i ? null : h))}
                onClick={(e) => {
                  const pt = (e.nativeEvent as PointerEvent).pointerType;
                  // a tap on a touch screen has no hover: tapping the held pip again lets go
                  if (pt === "touch" && held === i) setHeld(null);
                  else setHeld(i);
                }}
                onKeyDown={(e) => {
                  const k = e.key;
                  if (k === "ArrowRight" || k === "ArrowDown") focusPip(i + 1);
                  else if (k === "ArrowLeft" || k === "ArrowUp") focusPip(i - 1);
                  else if (k === "Home") focusPip(0);
                  else if (k === "End") focusPip(BEATS - 1);
                  else return;
                  e.preventDefault();
                }}
              />
            ))}
          </div>
        ) : null}
      </figcaption>
    </figure>
  );
}
