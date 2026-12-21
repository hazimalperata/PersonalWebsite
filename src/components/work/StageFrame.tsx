"use client";

import { Suspense, ViewTransition, lazy, useEffect, useState, type CSSProperties } from "react";
import { WorkMedia, kindOf } from "@/components/transit/WorkMedia";
import { whenIdle } from "@/components/scene3d/idle";
import type { Line, Station } from "@/lib/network";
import { useWideViewport } from "@/lib/useWideViewport";

// Mirrors the phone bezel in WorkMedia: outer width over height of a frame around a screen of aspect a.
const BEZEL_OUTER = 2 * 0.034;
const BEZEL_INNER = 1 - BEZEL_OUTER;
const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));

/** Width over height of the media frame, so the stage can take the shape of what it shows (portrait kinds: null). */
function mediaRatio(station: Station, kind: string): number | null {
  const m = station.clip ?? station.images[0];
  switch (kind) {
    case "scene":
      // narrow screens show the clip in its own frame; the wide shape is set in CSS (the scene needs room for its caption)
      return m ? m.width / m.height : 1.6;
    case "phoneclip":
      return null;
    case "phones": {
      const imgs = station.images.slice(0, 2);
      const a = imgs[0].width / imgs[0].height;
      return imgs.length / (BEZEL_INNER / a + BEZEL_OUTER);
    }
    case "cards": {
      const imgs = station.images.slice(0, 3);
      return (imgs.length * imgs[0].width) / imgs[0].height;
    }
    case "diagram":
      return 720 / 340;
    case "type":
      return 1.9;
    case "browser":
    case "window":
      return m ? 1 / (m.height / m.width + 0.05) : 1.6;
    default:
      return m ? m.width / m.height : 1.6;
  }
}

/** The stage that holds a station's lead media: tall for phones, shaped like the frame for everything else. */
// A separate chunk: nothing of the scene (nor `three`, which the scene itself loads once it runs) is in the page's own
// JavaScript. The chunk is requested only once `useLiveScene` says so.
const LiveScene = lazy(() => import("@/components/scene3d/SystemScene").then((m) => ({ default: m.SystemScene })));

export function StageFrame({ station, line }: { station: Station; line: Line }) {
  const kind = station.scene && station.clip ? "scene" : kindOf(station);
  const r = mediaRatio(station, kind);
  const style = (r === null ? {} : { "--sr": clamp(r * 0.93, 0.9, 2.4) }) as CSSProperties;
  const live = useLiveScene(kind === "scene");
  // a phone recording is the fallback of a scene: narrow screens keep the tall phone stage, wide ones the scene's own
  const portrait = kind === "scene" && !!station.clip && station.clip.height > station.clip.width;
  return (
    <div className="st-stage" data-kind={kind} data-portrait={portrait ? "1" : undefined} style={style}>
      <ViewTransition name={`project-${station.slug}`}>
        <div className="st-stage-in">
          <WorkMedia station={station} line={line} priority scene={portrait} live={
              live && station.scene ? (
                <Suspense fallback={null}>
                  <LiveScene story={station.scene} />
                </Suspense>
              ) : undefined
            }
          />
        </div>
      </ViewTransition>
    </div>
  );
}

/**
 * True once the live scene's code has loaded and the scene may replace the clip (the clip stays up until then, so the
 * frame never changes shape). It loads only on a wide viewport and only after the page is idle: the scene's code and
 * `three` are separate chunks that no narrow screen and no other page ever requests.
 */
function useLiveScene(wanted: boolean): boolean {
  const wide = useWideViewport();
  const [loaded, setLoaded] = useState(false);
  const load = wanted && wide;
  useEffect(() => {
    if (!load) return;
    let off = false;
    const idle = whenIdle(() => {
      void import("@/components/scene3d/SystemScene").then(() => {
        if (!off) setLoaded(true);
      });
    }, 2000);
    return () => {
      off = true;
      idle.cancel();
    };
  }, [load]);
  return load && loaded;
}
